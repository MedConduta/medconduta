/**
 * MedConduta — camada de persistência (backend via Worker + D1).
 * Guarda: estado de repetição espaçada (SM-2) por questão errada, preferências
 * (tema), progresso de temas lidos, histórico de respostas de questões, e o
 * conteúdo (temas/fluxogramas/questões) que a IA cria.
 *
 * Os dados vivem no servidor, por conta. Mas cada gravação passa ANTES por uma
 * fila local (localStorage, separada por e-mail): a resposta fica guardada no
 * aparelho na hora do clique e só sai da fila quando o servidor confirma. Se a
 * internet cair, o Worker falhar ou a sessão tiver expirado, nada se perde: a
 * fila é reenviada sozinha (ao abrir o app, ao voltar a internet, a cada 30 s e
 * depois de entrar de novo) e as leituras já somam o que ainda está na fila,
 * então recarregar a página (F5) não apaga o progresso.
 *
 * Leituras também guardam uma cópia local da última resposta boa do servidor;
 * se o servidor não responder, o app mostra essa cópia em vez de "zerar" tudo.
 */

import { getToken, getEmail } from "./auth.js";

const ENDPOINT_PADRAO = "https://medconduta-ai.medcondutaa.workers.dev";
const PREFIXO_FILA = "medconduta:pendentes:";
const PREFIXO_CACHE = "medconduta:cache:";
const LIMITE_CACHE_BYTES = 1_000_000; // não guarda cópia local de store muito grande (ex.: conteúdo gerado)
const INTERVALO_REENVIO_MS = 30_000;

// ---------- Estado de sincronização (para o aviso na tela) ----------

let sessaoExpirada = false;
let ultimaFalhaRede = false;

function avisarMudanca() {
  try {
    window.dispatchEvent(new CustomEvent("medconduta:sync", { detail: estadoSync() }));
  } catch {
    /* ambiente sem window (testes) */
  }
}

/** { pendentes, sessaoExpirada, semConexao } — usado pelo aviso de sincronização. */
export function estadoSync() {
  return { pendentes: Object.keys(lerFila()).length, sessaoExpirada, semConexao: ultimaFalhaRede };
}

// ---------- Fila local de gravações pendentes ----------

function chaveFila() {
  const email = getEmail();
  return email ? `${PREFIXO_FILA}${email.toLowerCase()}` : null;
}

function lerFila() {
  const chave = chaveFila();
  if (!chave) return {};
  try {
    return JSON.parse(localStorage.getItem(chave) || "{}") || {};
  } catch {
    return {};
  }
}

function gravarFila(fila) {
  const chave = chaveFila();
  if (!chave) return;
  try {
    if (Object.keys(fila).length) localStorage.setItem(chave, JSON.stringify(fila));
    else localStorage.removeItem(chave);
  } catch {
    /* localStorage cheio/bloqueado: segue só com o envio direto */
  }
}

function chaveRegistro(store, id) {
  return `${store}/${id}`;
}

function enfileirar(op, store, id, value) {
  const fila = lerFila();
  fila[chaveRegistro(store, id)] = { op, store, id, value, em: Date.now() };
  gravarFila(fila);
}

/** Tira da fila só se ainda for a mesma gravação (não apaga uma mais nova do mesmo id). */
function desenfileirar(store, id, em) {
  const fila = lerFila();
  const k = chaveRegistro(store, id);
  if (fila[k] && fila[k].em === em) {
    delete fila[k];
    gravarFila(fila);
  }
}

function pendentesDoStore(store) {
  return Object.values(lerFila()).filter((p) => p.store === store);
}

// ---------- Cópia local das leituras ----------

function chaveCache(store) {
  const email = getEmail();
  return email ? `${PREFIXO_CACHE}${email.toLowerCase()}:${store}` : null;
}

function salvarCache(store, dados) {
  const chave = chaveCache(store);
  if (!chave) return;
  try {
    const json = JSON.stringify(dados);
    if (json.length > LIMITE_CACHE_BYTES) localStorage.removeItem(chave);
    else localStorage.setItem(chave, json);
  } catch {
    /* sem espaço: fica sem cópia local deste store */
  }
}

// Gravações já confirmadas pelo servidor nesta aba. Uma leitura que saiu antes
// do envio terminar pode voltar sem elas; a cópia local não pode "desaprender".
const confirmadasNaSessao = new Map(); // store -> Map(id -> value | null[apagado])

function registrarConfirmada(store, id, value) {
  if (!confirmadasNaSessao.has(store)) confirmadasNaSessao.set(store, new Map());
  confirmadasNaSessao.get(store).set(id, value);
  const atual = lerCache(store);
  if (atual) salvarCache(store, aplicarSobre(atual, [[id, value]]));
}

/** Aplica [id, value|null] sobre uma lista de registros (null = apagado). */
function aplicarSobre(lista, mudancas) {
  const porId = new Map(lista.map((r) => [r?.id, r]));
  for (const [id, value] of mudancas) {
    if (value === null) porId.delete(id);
    else porId.set(id, value);
  }
  return [...porId.values()];
}

function lerCache(store) {
  const chave = chaveCache(store);
  if (!chave) return null;
  try {
    const dados = JSON.parse(localStorage.getItem(chave) || "null");
    return Array.isArray(dados) ? dados : null;
  } catch {
    return null;
  }
}

// ---------- Chamada ao Worker ----------

/** Devolve { ok, dados } — ok=false quando não houve resposta boa do servidor. */
async function chamarApi(method, caminho, corpo) {
  const token = getToken();
  if (!token) return { ok: false, dados: null };

  let res;
  try {
    res = await fetch(`${ENDPOINT_PADRAO}${caminho}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    if (!ultimaFalhaRede) {
      ultimaFalhaRede = true;
      avisarMudanca();
    }
    return { ok: false, dados: null };
  }
  if (res.status === 401) {
    if (!sessaoExpirada) {
      sessaoExpirada = true;
      avisarMudanca();
    }
    return { ok: false, dados: null };
  }
  if (ultimaFalhaRede) {
    ultimaFalhaRede = false;
    avisarMudanca();
  }
  if (!res.ok) return { ok: false, dados: null };
  const dados = await res.json().catch(() => undefined);
  return { ok: dados !== undefined, dados: dados ?? null };
}

async function enviar(pendente) {
  const { op, store, id, value } = pendente;
  const caminho = `/data/${store}/${encodeURIComponent(id)}`;
  const { ok } = op === "delete" ? await chamarApi("DELETE", caminho) : await chamarApi("PUT", caminho, value);
  if (ok) {
    desenfileirar(store, id, pendente.em);
    registrarConfirmada(store, id, op === "delete" ? null : value);
  }
  return ok;
}

let reenvioEmAndamento = null;

/** Reenvia tudo o que está na fila, em ordem. Para no primeiro erro (tenta de novo depois). */
export function sincronizarPendentes() {
  if (reenvioEmAndamento) return reenvioEmAndamento;
  reenvioEmAndamento = (async () => {
    const pendentes = Object.values(lerFila()).sort((a, b) => a.em - b.em);
    for (const p of pendentes) {
      if (!(await enviar(p))) break;
    }
  })().finally(() => {
    reenvioEmAndamento = null;
    avisarMudanca();
  });
  return reenvioEmAndamento;
}

let sincronizacaoIniciada = false;

/** Liga o reenvio automático (chamado uma vez ao abrir o app logado). */
export function iniciarSincronizacao() {
  if (sincronizacaoIniciada) return;
  sincronizacaoIniciada = true;
  sincronizarPendentes();
  window.addEventListener("online", () => sincronizarPendentes());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") sincronizarPendentes();
  });
  setInterval(() => {
    if (Object.keys(lerFila()).length && !sessaoExpirada) sincronizarPendentes();
  }, INTERVALO_REENVIO_MS);
}

// ---------- API pública (mesma assinatura de antes) ----------

/** Lê um registro por id em um "store" lógico. */
export async function getItem(store, id) {
  const pendente = lerFila()[chaveRegistro(store, id)];
  if (pendente) return pendente.op === "delete" ? null : pendente.value;
  const { ok, dados } = await chamarApi("GET", `/data/${store}/${encodeURIComponent(id)}`);
  if (ok) {
    // guarda também leituras avulsas (ex.: prefs), para abrirem sem internet
    salvarCache(store, aplicarSobre(lerCache(store) || [], [[id, dados ?? null]]));
    return dados ?? null;
  }
  return lerCache(store)?.find((r) => r?.id === id) ?? null;
}

/** Grava um registro (precisa conter `id`). Fica salvo no aparelho na hora, mesmo sem servidor. */
export async function setItem(store, value) {
  enfileirar("put", store, value.id, value);
  const pendente = lerFila()[chaveRegistro(store, value.id)];
  const ok = pendente
    ? await enviar(pendente)
    : (await chamarApi("PUT", `/data/${store}/${encodeURIComponent(value.id)}`, value)).ok;
  if (ok && Object.keys(lerFila()).length) sincronizarPendentes();
  avisarMudanca();
}

/** Retorna todos os registros de um store (servidor + o que ainda está na fila local). */
export async function getAll(store) {
  const { ok, dados } = await chamarApi("GET", `/data/${store}`);
  let base;
  if (ok && Array.isArray(dados)) {
    const confirmadas = confirmadasNaSessao.get(store);
    base = confirmadas ? aplicarSobre(dados, [...confirmadas]) : dados;
    salvarCache(store, base);
  } else {
    base = lerCache(store) || [];
  }
  const pendentes = pendentesDoStore(store);
  if (!pendentes.length) return base;
  return aplicarSobre(base, pendentes.map((p) => [p.id, p.op === "delete" ? null : p.value]));
}

/** Remove um registro por id. */
export async function removeItem(store, id) {
  enfileirar("delete", store, id);
  const pendente = lerFila()[chaveRegistro(store, id)];
  if (pendente) await enviar(pendente);
  else await chamarApi("DELETE", `/data/${store}/${encodeURIComponent(id)}`);
  avisarMudanca();
}

export async function getPref(key, fallback = null) {
  const rec = await getItem("prefs", key);
  return rec ? rec.value : fallback;
}

export async function setPref(key, value) {
  await setItem("prefs", { id: key, value });
}
