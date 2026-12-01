/*
 * Fuso único do sistema: as lojas atendem no horário de Brasília, e a API e o
 * banco (sessão MySQL, ver db.js) trabalham nesse horário. Datas sem fuso
 * vindas do banco ou do site ("2026-11-30 09:30") são lidas como Brasília.
 * Carregado antes dos demais módulos (app.js e db.js).
 */
const FUSO = 'America/Sao_Paulo';

process.env.TZ = FUSO;

module.exports = { FUSO };
