const axios = require("axios");
const cepService = require("./cepService");
const { criarConsultaLimitada } = require("../utils/consultaLimitada");
const { distanciaLinhaRetaKm } = require("../utils/distanciaLinhaReta");
const { normalizarTexto } = require("../utils/texto");

/*
 * Nominatim (OpenStreetMap), seguindo a política de uso do serviço público:
 * - User-Agent que identifica a aplicação;
 * - no máximo 1 consulta por segundo (fila única para todo o backend);
 * - resultados recentes guardados em memória, para não repetir consultas.
 * https://operations.osmfoundation.org/policies/nominatim/
 */
const NOMINATIM = "https://nominatim.openstreetmap.org";
const USER_AGENT = "PetCare Connect/1.0 (+https://www.petcareconnectapp.com.br)";
const TEMPO_LIMITE_MS = 8000;

const consultas = criarConsultaLimitada();

/** Consulta o Nominatim respeitando a fila e a memória. Erros de rede sobem para quem chamou. */
async function consultarNominatim(caminho, params) {
    return consultas.consultar(`${caminho}?${JSON.stringify(params)}`, async () => {
        const response = await axios.get(`${NOMINATIM}${caminho}`, {
            params,
            headers: { "User-Agent": USER_AGENT },
            timeout: TEMPO_LIMITE_MS
        });
        return response.data;
    });
}

async function buscarNoNominatim(enderecoCompleto) {
    const resultados = await consultarNominatim("/search", {
        q: enderecoCompleto,
        format: "json",
        limit: 1,
        countrycodes: "br"
    });
    return resultados?.length ? resultados[0] : null;
}

function cidadeDoEndereco(address = {}) {
    return address.city || address.town || address.village || address.municipality || address.hamlet || null;
}

function ufDoEndereco(address = {}) {
    const iso = address["ISO3166-2-lvl4"] || "";
    return /^BR-[A-Z]{2}$/.test(iso) ? iso.slice(3) : null;
}

exports.buscarCoordenadas = async ({
    endereco,
    cidade,
    uf
}) => {
    try {
        /*
         * 1ª tentativa: endereço completo, sem CEP.
         * Exemplo: Rua X, 100, Centro, Carapicuíba, SP, Brasil
         */
        const enderecoComNumero = [endereco, cidade, uf, "Brasil"].filter(Boolean).join(", ");
        let resultado = await buscarNoNominatim(enderecoComNumero);

        /*
         * 2ª tentativa: sem o número, para achar ao menos a rua, o bairro ou a cidade
         * (localização aproximada).
         */
        if (!resultado) {
            const enderecoSemNumero = [
                endereco ? endereco.replace(/,\s*\d+.*$/, "") : "",
                cidade,
                uf,
                "Brasil"
            ].filter(Boolean).join(", ");
            resultado = await buscarNoNominatim(enderecoSemNumero);
        }

        if (!resultado) return null;

        return {
            latitude: Number(resultado.lat),
            longitude: Number(resultado.lon)
        };
    } catch (err) {
        console.error("Erro ao buscar coordenadas:", err.message);
        return null;
    }
};

// Candidatas mais afastadas que isso são ruas diferentes com o mesmo nome.
const MESMA_RUA_KM = 2;
const BAIRROS = ["suburb", "neighbourhood", "quarter", "city_district", "residential"];

const pontoDe = (resultado, precisao) => ({ latitude: Number(resultado.lat), longitude: Number(resultado.lon), precisao });

/** Quanto a rua achada combina com o endereço: CEP igual (3), bairro igual (2), começo do CEP igual (1). */
function notaDaRua({ address }, { cep, bairro }) {
    const cepAchado = String(address.postcode ?? "").replace(/\D/g, "");
    if (cepAchado === cep) return 3;
    if (BAIRROS.some((campo) => normalizarTexto(address[campo]) === normalizarTexto(bairro))) return 2;
    return cepAchado.slice(0, 5) === cep.slice(0, 5) ? 1 : 0;
}

/** A rua do endereço entre as candidatas; null se houver homônimas sem como saber qual é. */
function escolherRua(candidatas, endereco) {
    const temNumero = ({ address }) => address.house_number === endereco.numero;
    const [melhor] = candidatas
        .map((rua) => ({ rua, nota: notaDaRua(rua, endereco), numero: temNumero(rua) ? 1 : 0 }))
        .sort((a, b) => b.nota - a.nota || b.numero - a.numero);
    if (!melhor) return null;

    const ponto = pontoDe(melhor.rua, melhor.numero ? "numero" : "rua");
    const umaRuaSo = candidatas.every((outra) => distanciaLinhaRetaKm(ponto, pontoDe(outra)) <= MESMA_RUA_KM);
    return melhor.nota > 0 || umaRuaSo ? ponto : null;
}

/**
 * Endereço completo → { latitude, longitude, precisao: "numero" | "rua" | "bairro" }, só com
 * resultados da mesma cidade. Null quando nem o bairro é achado ou o mapa está fora do ar.
 */
exports.localizarEndereco = async (endereco) => {
    const { logradouro, numero, bairro, cidade, uf } = endereco;
    const naCidade = ({ address }) => ufDoEndereco(address) === uf && normalizarTexto(cidadeDoEndereco(address)) === normalizarTexto(cidade);
    const opcoes = { format: "jsonv2", addressdetails: 1, limit: 10, countrycodes: "br", "accept-language": "pt-BR" };

    try {
        const ruas = await consultarNominatim("/search", { street: `${numero} ${logradouro}`, city: cidade, ...opcoes });
        const rua = escolherRua(ruas.filter((r) => r.address?.road && naCidade(r)), endereco);
        if (rua) return rua;

        const locais = await consultarNominatim("/search", { q: `${bairro}, ${cidade}, ${uf}`, ...opcoes });
        const local = locais.find((l) => BAIRROS.includes(l.addresstype) && naCidade(l));
        return local ? pontoDe(local, "bairro") : null;
    } catch (err) {
        console.error("Erro ao localizar endereço de entrega:", err.code ?? err.message);
        return null;
    }
};

/** Coordenadas → { cidade, uf } (ou null se o ponto não estiver numa cidade brasileira). */
exports.buscarCidadePorCoordenadas = async (latitude, longitude) => {
    const dados = await consultarNominatim("/reverse", {
        lat: Number(latitude).toFixed(4),
        lon: Number(longitude).toFixed(4),
        format: "jsonv2",
        zoom: 10,
        addressdetails: 1,
        "accept-language": "pt-BR"
    });
    const cidade = cidadeDoEndereco(dados?.address);
    const uf = ufDoEndereco(dados?.address);
    return cidade && uf ? { cidade, uf } : null;
};

/**
 * CEP ou nome de cidade → { cidade, uf, latitude, longitude, cep? } (ou null se não achar).
 * CEP: cidade pelo ViaCEP e coordenadas pelo Nominatim. Cidade: Nominatim.
 */
exports.buscarCidade = async (texto) => {
    const digitos = texto.replace(/\D/g, "");
    const ehCep = /^\d{5}-?\d{3}$/.test(texto.trim()) && digitos.length === 8;

    if (ehCep) {
        const endereco = await cepService.buscarPorCep(digitos);
        if (!endereco?.cidade) return null;
        const coordenadas = await exports.buscarCoordenadas({
            endereco: endereco.logradouro,
            cidade: endereco.cidade,
            uf: endereco.uf
        });
        if (!coordenadas) return null;
        return { cidade: endereco.cidade, uf: endereco.uf, cep: endereco.cep, ...coordenadas };
    }

    const resultados = await consultarNominatim("/search", {
        q: `${texto.trim()}, Brasil`,
        format: "jsonv2",
        addressdetails: 1,
        limit: 1,
        countrycodes: "br",
        featureType: "settlement",
        "accept-language": "pt-BR"
    });
    const local = resultados?.[0];
    const cidade = cidadeDoEndereco(local?.address);
    const uf = ufDoEndereco(local?.address);
    if (!local || !cidade || !uf) return null;
    return { cidade, uf, latitude: Number(local.lat), longitude: Number(local.lon) };
};

/** Esvazia a memória e a fila (usado nos testes). */
exports.limparMemoria = consultas.limpar;
