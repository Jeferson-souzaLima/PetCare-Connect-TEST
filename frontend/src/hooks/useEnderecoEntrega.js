import { useEffect, useRef, useState } from "react";

import { useAuth } from "./useAuth";
import api from "../services/api";
import { enderecoEstaCompleto, extrairEndereco, normalizarEndereco, validarEnderecoNormalizado } from "../utils/endereco";

/** O endereço do perfil pronto para a entrega, ou null se estiver incompleto. */
function enderecoDoPerfil(perfil) {
  const endereco = normalizarEndereco(extrairEndereco(perfil));
  return enderecoEstaCompleto(endereco) && !validarEnderecoNormalizado(endereco) ? endereco : null;
}

/**
 * Endereço da entrega (carrinho) ou da busca e entrega (agendamento): começa com o do perfil e
 * pode ser trocado, salvando ou não no perfil. "escolhido" é o endereço em uso; enquanto a pessoa
 * edita, é null (o frete só vale para um endereço confirmado). aoCarregarPerfil(perfil): opcional.
 */
export function useEnderecoEntrega({ aoCarregarPerfil } = {}) {
  const { usuario, token, atualizarUsuario } = useAuth();
  const aoCarregarRef = useRef(aoCarregarPerfil);
  aoCarregarRef.current = aoCarregarPerfil;

  const [aplicado, setAplicado] = useState(() => enderecoDoPerfil(usuario));
  const [formulario, setFormulario] = useState(() => extrairEndereco(usuario));
  const [editando, setEditando] = useState(false);
  const [salvarNoPerfil, setSalvarNoPerfil] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  // Dados mais recentes do perfil. Se falhar, segue com os que já estavam no aparelho.
  useEffect(() => {
    if (!token) return undefined;
    let ativo = true;
    api
      .get("/usuarios/me")
      .then(({ data }) => {
        if (!ativo) return;
        const perfil = data.usuario || data;
        atualizarUsuario(perfil);
        setFormulario(extrairEndereco(perfil));
        // Endereço igual ao que já estava em uso: mantém o mesmo objeto, para não calcular o frete de novo.
        const doPerfil = enderecoDoPerfil(perfil);
        setAplicado((atual) => (JSON.stringify(atual) === JSON.stringify(doPerfil) ? atual : doPerfil));
        aoCarregarRef.current?.(perfil);
      })
      .catch((falha) => console.error("Erro ao carregar o endereço do perfil:", falha?.response?.status ?? falha?.message));
    return () => {
      ativo = false;
    };
  }, [token, atualizarUsuario]);

  function alterar() {
    setFormulario(extrairEndereco(aplicado));
    setSalvarNoPerfil(true);
    setErro("");
    setAviso("");
    setEditando(true);
  }

  function cancelar() {
    setErro("");
    setEditando(false);
  }

  async function buscarCep() {
    const cep = formulario.cep.replace(/\D/g, "");
    if (!/^\d{8}$/.test(cep)) {
      setErro("Informe um CEP válido para realizar a busca.");
      return;
    }
    setBuscandoCep(true);
    setErro("");
    try {
      const { data } = await api.get(`/cep/${cep}`);
      setFormulario((atual) => ({
        ...atual,
        cep: data.cep || atual.cep,
        logradouro: data.logradouro || "",
        bairro: data.bairro || "",
        cidade: data.cidade || "",
        uf: data.uf || "",
      }));
    } catch {
      setErro("Não foi possível localizar esse CEP. Confira o número e tente novamente.");
    } finally {
      setBuscandoCep(false);
    }
  }

  /** Passa a usar o endereço digitado. Se ele não puder ser salvo no perfil, vale só para esta compra. */
  async function aplicar() {
    const endereco = normalizarEndereco(formulario);
    const problema = validarEnderecoNormalizado(endereco);
    setErro(problema);
    setAviso("");
    if (problema) return;

    if (salvarNoPerfil) {
      setSalvando(true);
      try {
        const { data } = await api.put("/usuarios/me", endereco);
        atualizarUsuario(data.usuario || endereco);
      } catch (falha) {
        console.error("Erro ao salvar o endereço no perfil:", falha?.response?.status ?? falha?.message);
        setAviso("Vamos usar este endereço agora, mas não foi possível salvá-lo no seu perfil.");
      } finally {
        setSalvando(false);
      }
    }
    setAplicado(endereco);
    setEditando(false);
  }

  return {
    escolhido: editando ? null : aplicado,
    podeCancelar: Boolean(aplicado),
    formulario,
    setFormulario,
    salvarNoPerfil,
    setSalvarNoPerfil,
    buscandoCep,
    salvando,
    erro,
    aviso,
    alterar,
    cancelar,
    buscarCep,
    aplicar,
  };
}
