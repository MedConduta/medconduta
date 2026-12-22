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
 * Só a pausa em andamento fica gravada ({ tipo, desde }); ao retomar,
 * curriculo.js:retomarCurso empurra a data de início pelos dias parados
 * (e as revisões, se era "tudo") e anota a pausa no histórico.
 */

import { getPref } from "./db.js";

export const PREF_CURSO_PAUSA = "curso_pausa";
export const PREF_CURSO_PAUSAS_HISTORICO = "curso_pausas_historico";
export const TIPOS_PAUSA = ["novas", "tudo"];

/** Pausa em andamento ({ tipo, desde: YYYY-MM-DD }) ou null. */
export async function getPausaCurso() {
  const pausa = await getPref(PREF_CURSO_PAUSA, null);
  return pausa && TIPOS_PAUSA.includes(pausa.tipo) && pausa.desde ? pausa : null;
}
