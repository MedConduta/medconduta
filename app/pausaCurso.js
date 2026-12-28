/**
 * MedConduta — pausa do cronograma do Curso (pedido 2026-12-19).
 *
 * Dois tipos:
 *  - "novas": congela o avanço das semanas. Nenhuma semana nova chega
 *    enquanto durar a pausa (a grade anda junto com o calendário), mas as
 *    revisões já programadas continuam vencendo nas datas delas.
 *  - "tudo": congela semanas E revisões. A agenda de Hoje do Curso fica
 *    vazia; ao retomar, as revisões são empurradas pelos dias parados.
 *
 * Só a pausa em andamento fica gravada ({ tipo, desde }). Ao retomar
 * (curriculo.js:retomarCurso) o aluno escolhe (pedido 2026-12-28):
 *  - "onde-parei": a data de início anda os dias parados e o curso volta da
 *    semana em que parou (o fim anda junto);
 *  - "juntar": o calendário fica como estava e as aulas das semanas que
 *    passaram na pausa se juntam às semanas que faltam, sem mudar o fim
 *    (grava um corte em PREF_CURSO_MESCLAS, aplicado em distribuirCurriculo).
 * Nos dois casos as revisões andam os dias parados se a pausa era "tudo".
 */

import { getPref } from "./db.js";

export const PREF_CURSO_PAUSA = "curso_pausa";
export const PREF_CURSO_PAUSAS_HISTORICO = "curso_pausas_historico";
export const PREF_CURSO_MESCLAS = "curso_mesclas";
export const TIPOS_PAUSA = ["novas", "tudo"];
/** Como retomar: "onde-parei" empurra o curso; "juntar" mantém o calendário e redistribui o que faltou. */
export const MODOS_RETOMAR = ["onde-parei", "juntar"];

/**
 * Pausa em andamento ({ tipo, desde: YYYY-MM-DD, desdeRevisoes? }) ou null.
 * `desde` é quando as semanas pararam; `desdeRevisoes`, quando as revisões
 * pararam (pausa trocada de "novas" para "tudo" no meio).
 */
export async function getPausaCurso() {
  const pausa = await getPref(PREF_CURSO_PAUSA, null);
  return pausa && TIPOS_PAUSA.includes(pausa.tipo) && pausa.desde ? pausa : null;
}
