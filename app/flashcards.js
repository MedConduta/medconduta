/**
 * MedConduta — Flashcards (frente/verso), com repetição espaçada no estilo
 * SM-2/Anki: quatro respostas (Errei, Difícil, Bom, Fácil), cada botão mostra
 * o intervalo que vai dar, e os cards vencem por dia (ver proximoEstado).
 * O formato do registro (`srs_flashcards`) é o mesmo do SM-2 de sm2.js.
 *
 * Formatos de card (data/flashcards.json):
 * - comum: { id, temaId, frente, verso, banca? }
 * - lacuna (`tipo: "lacuna"`): a frente traz o número/termo entre {{chaves}},
 *   que fica oculto até mostrar a resposta; o verso é opcional.
 * - imagem: `imagem: { url, legenda?, fonte? }` aparece na frente.
 * `provas` (ex.: ["ENAMED", "SES-PE"]) e `fonteQuestao` ("SES-PE 2024") dizem
 * de onde o card saiu, quando ele foi escrito a partir de uma questão.
 */

import { getAll, getItem, setItem, removeItem } from "./db.js";
import { fetchJsonCached } from "./utils.js";
import { carregarIndiceBanco } from "./bancoQuestoes.js";

const STORE_SRS_FLASHCARDS = "srs_flashcards";

/**
 * As quatro respostas da revisão, como nos apps de flashcards dos cursinhos.
 * `lastQuality` guarda a nota equivalente do SM-2 (0-5) para manter os
 * registros compatíveis com os que já existem (sm2.js / erros.js).
 */
export const RESPOSTAS = ["errei", "dificil", "bom", "facil"];
export const QUALIDADE = { errei: 1, dificil: 3, bom: 4, facil: 5 };

/** Intervalo (dias) a partir do qual um card conta como dominado. */
export const INTERVALO_DOMINADO = 21;
/** Teto do intervalo: até a prova, nenhum card fica mais de 90 dias sem voltar. */
export const INTERVALO_MAXIMO = 90;
const EASE_INICIAL = 2.5;
const EASE_MIN = 1.3;
const EASE_MAX = 3.0;
const DIA_MS = 24 * 60 * 60 * 1000;

function inicioDoDia(data) {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Vencido = vence até o fim de hoje (hora local). Antes a comparação era com a
 * hora exata: um card revisado às 22h só voltava às 22h do dia seguinte e não
 * aparecia na revisão da manhã.
 */
export function cardVencido(estado, referencia = new Date()) {
  if (!estado) return true;
  return inicioDoDia(estado.dueDate).getTime() <= inicioDoDia(referencia).getTime();
}

/** Dias (de calendário) até o card vencer: 0 = hoje ou atrasado, 1 = amanhã... */
export function diasAteVencerCard(estado, referencia = new Date()) {
  if (!estado) return 0;
  return Math.max(0, Math.round((inicioDoDia(estado.dueDate) - inicioDoDia(referencia)) / DIA_MS));
}

/** Pequena variação (±5%) nos intervalos longos, fixa por card, para os cards não vencerem todos no mesmo dia. */
function variacao(cardId, repeticoes, intervalo) {
  if (intervalo < 7 || !cardId) return intervalo;
  let h = 2166136261;
  for (const ch of `${cardId}:${repeticoes}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const fracao = ((h >>> 0) % 1001) / 1000; // 0..1
  return Math.round(intervalo * (0.95 + fracao * 0.1));
}

/**
 * Próximo estado do card para cada resposta (repetição espaçada no estilo
 * SM-2/Anki, com 4 botões):
 * - card novo: Difícil 1 dia, Bom 2 dias, Fácil 4 dias;
 * - depois: Difícil ×1,2, Bom ×facilidade (2,5 no início), Fácil ×facilidade×1,3;
 * - Errei: volta amanhã (e ainda nesta sessão), a facilidade cai 0,2.
 * O vencimento é sempre à meia-noite local do dia marcado.
 */
export function proximoEstado(estado, resposta, cardId, agora = new Date()) {
  const ease0 = estado?.ease ?? EASE_INICIAL;
  const base = Math.max(1, estado?.interval || 0);
  let ease = ease0;
  let repetitions;
  let interval;
  if (resposta === "errei") {
    repetitions = 0;
    interval = 1;
    ease -= 0.2;
  } else {
    repetitions = (estado?.repetitions || 0) + 1;
    if (!estado) {
      interval = { dificil: 1, bom: 2, facil: 4 }[resposta];
    } else {
      const bom = Math.max(base + 1, Math.round(base * ease0));
      if (resposta === "dificil") {
        interval = Math.max(base + 1, Math.round(base * 1.2));
        ease -= 0.15;
      } else if (resposta === "bom") {
        interval = bom;
      } else {
        interval = Math.max(bom + 1, Math.round(base * ease0 * 1.3));
        ease += 0.15;
      }
      interval = variacao(cardId, repetitions, interval);
    }
  }
  interval = Math.min(INTERVALO_MAXIMO, interval);
  ease = Math.round(Math.min(EASE_MAX, Math.max(EASE_MIN, ease)) * 100) / 100;
  const due = inicioDoDia(agora);
  due.setDate(due.getDate() + interval);
  return { ease, interval, repetitions, dueDate: due.toISOString(), lastQuality: QUALIDADE[resposta], ultimaRevisao: agora.toISOString() };
}

/** Texto curto do intervalo que cada botão vai dar ("1 dia", "2 sem", "3 meses"). */
export function rotuloIntervalo(dias) {
  if (dias <= 1) return "1 dia";
  if (dias < 14) return `${dias} dias`;
  if (dias < 60) return `${Math.round(dias / 7)} sem`;
  return `${Math.round(dias / 30)} meses`;
}

/**
 * Cards antigos gerados a partir das questões (enunciado inteiro na frente).
 * O gerador saiu porque os cards ficavam ruins; os já criados continuam
 * revisáveis no baralho "Das minhas questões".
 */
const STORE_CARDS_QUESTOES = "flashcards_questoes";

/** Baralho fixo (data/flashcards.json) + cards antigos gerados a partir das questões. */
export async function todosOsFlashcards() {
  const [fixos, gerados] = await Promise.all([fetchJsonCached("data/flashcards.json"), getAll(STORE_CARDS_QUESTOES)]);
  return [...fixos, ...gerados];
}

/**
 * Registra a resposta e devolve { novo, anterior } — `anterior` permite
 * desfazer. Guarda também quantas vezes o card já foi esquecido (`erros`).
 */
export async function registrarRevisaoFlashcard(cardId, resposta) {
  const anterior = (await getItem(STORE_SRS_FLASHCARDS, cardId)) || null;
  const erros = (anterior?.erros || 0) + (resposta === "errei" ? 1 : 0);
  const novo = { id: cardId, ...proximoEstado(anterior, resposta, cardId), erros };
  await setItem(STORE_SRS_FLASHCARDS, novo);
  return { novo, anterior };
}

/** Desfaz a última resposta: volta o estado anterior (ou apaga, se o card era novo). */
export async function desfazerRevisaoFlashcard(cardId, anterior) {
  if (anterior) await setItem(STORE_SRS_FLASHCARDS, anterior);
  else await removeItem(STORE_SRS_FLASHCARDS, cardId);
}

/** Baralho do Curso: temas da semana atual + temas do Curso já estudados (ver focoCurso.js). */
export const BARALHO_CURSO = "curso";
/** Cards escritos a partir das questões IAUPE/SES-PE (campo `banca` ou `provas`) e os dos temas que a banca mais cobra. */
export const BARALHO_SESPE = "sespe";
/** Cards dos temas mais cobrados no ENAMED e no ENARE (mesma matriz). */
export const BARALHO_ENAMED = "enamed";
/** Cards dos temas das questões que a pessoa errou, do tema com mais erros para o menos. */
export const BARALHO_ERROS = "erros";
/** Cards que a pessoa já esqueceu duas vezes ou mais. */
export const BARALHO_DIFICEIS = "dificeis";
/** Cards antigos gerados a partir das questões. */
export const BARALHO_QUESTOES = "questoes";

const PROVAS_ENAMED = new Set(["ENAMED", "ENARE"]);
const PROVAS_SESPE = new Set(["SES-PE"]);
/** Mínimo de questões ENAMED/ENARE no tema para os cards dele entrarem no baralho ENAMED. */
const MIN_QUESTOES_ENAMED = 10;
/** Mínimo de questões SES-PE no tema para os cards sem banca entrarem no baralho SES-PE. */
const MIN_QUESTOES_SESPE = 5;

function ehCardSesPe(card) {
  return card.banca === "IAUPE/SES-PE" || card.provas?.includes("SES-PE");
}

/** Quantas questões (sem repetidas nem anuladas) cada tema tem nas provas dadas. */
async function incidenciaPorTema(provas) {
  const { registros } = await carregarIndiceBanco();
  const contagem = new Map();
  for (const r of registros) if (!r.anulada && provas.has(r.instituicao)) contagem.set(r.temaId, (contagem.get(r.temaId) || 0) + 1);
  return contagem;
}

/** Temas das questões erradas (respostas), com o número de erros, do mais errado para o menos. */
export async function temasDosMeusErros() {
  const respostas = await getAll("respostas");
  const contagem = new Map();
  for (const r of respostas) if (!r.acertou && r.temaId) contagem.set(r.temaId, (contagem.get(r.temaId) || 0) + 1);
  return contagem;
}

/** Ranking a partir de uma contagem por tema (maior primeiro). */
function rankingPorContagem(contagem) {
  return new Map([...contagem.entries()].sort((a, b) => b[1] - a[1]).map(([temaId], i) => [temaId, i]));
}

/**
 * Prioridade de cada tema para apresentar cards novos: os cards SES-PE foram
 * gravados em ordem decrescente de incidência do tema na banca, então a
 * primeira aparição de cada tema nesse bloco já é o ranking. Temas sem cards
 * SES-PE ficam depois, na ordem do arquivo.
 */
function rankingDeTemas(cards) {
  const ranking = new Map();
  for (const c of cards) if (ehCardSesPe(c) && !ranking.has(c.temaId)) ranking.set(c.temaId, ranking.size);
  for (const c of cards) if (!ranking.has(c.temaId)) ranking.set(c.temaId, ranking.size);
  return ranking;
}

/**
 * Filtra os cards do baralho escolhido. Devolve { cards, ranking }: o ranking
 * ordena os temas na hora de apresentar cards novos (o tema mais cobrado na
 * prova do baralho, ou o mais errado, vem primeiro).
 */
async function cardsDoBaralho(cards, srsMap, { baralho, temaIdsCurso }) {
  const padrao = rankingDeTemas(cards);
  if (baralho === BARALHO_CURSO && temaIdsCurso) return { cards: cards.filter((c) => temaIdsCurso.has(c.temaId)), ranking: padrao };
  if (baralho === BARALHO_QUESTOES) return { cards: cards.filter((c) => c.origem === "questao"), ranking: padrao };
  if (baralho === BARALHO_DIFICEIS) return { cards: cards.filter((c) => (srsMap.get(c.id)?.erros || 0) >= 2), ranking: padrao };
  if (baralho === BARALHO_ERROS) {
    const contagem = await temasDosMeusErros();
    return { cards: cards.filter((c) => contagem.has(c.temaId) && c.origem !== "questao"), ranking: rankingPorContagem(contagem) };
  }
  if (baralho === BARALHO_SESPE || baralho === BARALHO_ENAMED) {
    const sespe = baralho === BARALHO_SESPE;
    const contagem = await incidenciaPorTema(sespe ? PROVAS_SESPE : PROVAS_ENAMED);
    const doBaralho = sespe
      ? (c) => ehCardSesPe(c) || (c.origem !== "questao" && (contagem.get(c.temaId) || 0) >= MIN_QUESTOES_SESPE)
      : (c) => c.origem !== "questao" && (c.provas?.some((p) => PROVAS_ENAMED.has(p)) || (contagem.get(c.temaId) || 0) >= MIN_QUESTOES_ENAMED);
    return { cards: cards.filter(doBaralho), ranking: rankingPorContagem(contagem) };
  }
  return { cards, ranking: padrao };
}

/**
 * Fila de revisão: `vencidos` primeiro (nunca vistos ou com dueDate no
 * passado), `futuros` ordenados pelo mais próximo de vencer. `temaId` restringe
 * a um tema, `categorias` (Set) a uma ou mais especialidades e `baralho` a um
 * dos baralhos acima. `novos` traz só os nunca vistos, do tema mais
 * importante para o baralho ao menos importante, em rodízio entre temas.
 */
async function carregarBase() {
  const [cards, srsRecords, temas] = await Promise.all([todosOsFlashcards(), getAll(STORE_SRS_FLASHCARDS), fetchJsonCached("data/temas.json")]);
  return { cards, srsMap: new Map(srsRecords.map((r) => [r.id, r])), temas };
}

async function montarFila(base, { temaId, baralho, categorias, temaIdsCurso, temaIdsPrioritarios } = {}) {
  const { cards, srsMap, temas } = base;
  const { cards: doBaralho, ranking } = await cardsDoBaralho(cards, srsMap, { baralho, temaIdsCurso });
  let filtrados = temaId ? doBaralho.filter((c) => c.temaId === temaId) : doBaralho;
  if (categorias?.size) {
    const categoriaPorTema = new Map(temas.map((t) => [t.id, t.categoria]));
    filtrados = filtrados.filter((c) => categorias.has(categoriaPorTema.get(c.temaId)));
  }

  const itens = filtrados.map((card) => ({ card, estado: srsMap.get(card.id) ?? null }));
  const vencidos = itens.filter((i) => cardVencido(i.estado));
  const futuros = itens.filter((i) => !cardVencido(i.estado)).sort((a, b) => new Date(a.estado.dueDate) - new Date(b.estado.dueDate));

  // Rodízio entre temas: 1º card de cada tema (do mais importante ao menos),
  // depois o 2º de cada um... — uma sessão de novos não vira um tema só.
  const posTema = (t) => (ranking.has(t) ? ranking.get(t) : ranking.size);
  const posicaoNoTema = new Map();
  const novos = vencidos
    .filter((i) => !i.estado)
    .map((i) => {
      const k = posicaoNoTema.get(i.card.temaId) || 0;
      posicaoNoTema.set(i.card.temaId, k + 1);
      return { ...i, k };
    })
    // Temas prioritários (semana atual do Curso) entram antes de qualquer outro.
    .sort((a, b) => {
      const pa = temaIdsPrioritarios?.has(a.card.temaId) ? 0 : 1;
      const pb = temaIdsPrioritarios?.has(b.card.temaId) ? 0 : 1;
      return pa - pb || a.k - b.k || posTema(a.card.temaId) - posTema(b.card.temaId);
    })
    .map(({ k, ...i }) => i);
  // Os que a pessoa mais esquece vêm primeiro entre as revisões.
  const revisoes = vencidos.filter((i) => i.estado).sort((a, b) => (b.estado.erros || 0) - (a.estado.erros || 0));
  // "Reaprender": cards que a pessoa errou na última vez que viu.
  const reaprender = revisoes.filter((i) => i.estado.lastQuality != null && i.estado.lastQuality < 3);

  return { vencidos, revisoes, reaprender, novos, futuros, total: itens.length, itens };
}

/**
 * Fila de revisão: `vencidos` (nunca vistos ou vencendo até hoje), `futuros`
 * do mais próximo de vencer ao mais distante. `temaId` restringe a um tema,
 * `categorias` (Set) a uma ou mais especialidades e `baralho` a um dos
 * baralhos acima. `novos` traz só os nunca vistos, do tema mais importante
 * para o baralho ao menos importante, em rodízio entre temas.
 */
export async function getFilaRevisao(opcoes = {}) {
  return montarFila(await carregarBase(), opcoes);
}

/** Contagem de revisões e novos de cada baralho, com uma leitura só do progresso. */
export async function resumoDosBaralhos(baralhos, opcoes = {}) {
  const base = await carregarBase();
  const resumo = {};
  for (const b of baralhos) {
    const f = await montarFila(base, { ...opcoes, baralho: b });
    resumo[b] = { revisoes: f.revisoes.length, novos: f.novos.length, total: f.total };
  }
  return resumo;
}

/** Quantos cards vencem em cada um dos próximos `dias` dias (índice 0 = amanhã). */
export function previsaoProximosDias(itens, dias = 7) {
  const contagem = Array(dias).fill(0);
  for (const { estado } of itens) {
    if (!estado || cardVencido(estado)) continue;
    const d = diasAteVencerCard(estado);
    if (d >= 1 && d <= dias) contagem[d - 1] += 1;
  }
  return contagem;
}

/**
 * Ordem da sessão: revisões e novos intercalados (os novos espalhados entre as
 * revisões), começando pelos cards a reaprender.
 */
export function ordemDaSessao(revisoes, novos) {
  if (!novos.length || !revisoes.length) return [...revisoes, ...novos];
  const saida = [];
  const passo = (revisoes.length + novos.length) / novos.length;
  let r = 0;
  let n = 0;
  for (let pos = 0; r < revisoes.length || n < novos.length; pos++) {
    const vezDoNovo = n < novos.length && (r >= revisoes.length || pos + 1 >= Math.round((n + 1) * passo));
    saida.push(vezDoNovo ? novos[n++] : revisoes[r++]);
  }
  return saida;
}

/**
 * Domínio por tema dos itens de uma fila: quantos cards, quantos já vistos e
 * quantos dominados (intervalo ≥ 21 dias). Ordem: o tema menos dominado primeiro.
 */
export function dominioPorTema(itens) {
  const porTema = new Map();
  for (const { card, estado } of itens) {
    const t = porTema.get(card.temaId) || { temaId: card.temaId, total: 0, vistos: 0, dominados: 0, erros: 0 };
    t.total += 1;
    if (estado) t.vistos += 1;
    if (estado && estado.interval >= INTERVALO_DOMINADO) t.dominados += 1;
    t.erros += estado?.erros || 0;
    porTema.set(card.temaId, t);
  }
  return [...porTema.values()].sort((a, b) => a.dominados / a.total - b.dominados / b.total || b.erros - a.erros);
}

/** Cards que a pessoa mais esquece (2 vezes ou mais), do mais esquecido para o menos. */
export function cardsDificeis(itens, limite = 10) {
  return itens
    .filter((i) => (i.estado?.erros || 0) >= 2)
    .sort((a, b) => b.estado.erros - a.estado.erros)
    .slice(0, limite);
}

/** Quantos cards de um tema específico existem — usado pra decidir se mostra o link em Conteúdo. */
export async function contarFlashcardsDoTema(temaId) {
  const cards = await todosOsFlashcards();
  return cards.filter((c) => c.temaId === temaId).length;
}
