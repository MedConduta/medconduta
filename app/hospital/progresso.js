/**
 * Hospital 3D — progresso de estudo guardado no aparelho (Camadas 4 e 5).
 *
 * Fica numa chave própria (medconduta:hospital:progresso) e nunca toca nas
 * respostas, favoritos ou estatísticas da plataforma. O tema volta para
 * revisão em 1, 7, 30 e 60 dias; se eu errar, volta no dia seguinte.
 */
export const CHAVE_PROGRESSO = "medconduta:hospital:progresso";
export const INTERVALOS = [1, 7, 30, 60];

let memoria = null; // se o aparelho não deixar gravar, o jogo segue na memória
export let gravacaoFalhou = false;

function vazio() {
  return { versao: 1, temas: {}, erros: {}, plano: null, ajustes: { sons: true } };
}

export function ler() {
  if (memoria) return memoria;
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE_PROGRESSO) || "null");
    memoria = p && p.versao === 1 ? { ...vazio(), ...p } : vazio();
  } catch {
    memoria = vazio();
  }
  return memoria;
}

export function gravar() {
  try {
    localStorage.setItem(CHAVE_PROGRESSO, JSON.stringify(ler()));
    gravacaoFalhou = false;
  } catch {
    gravacaoFalhou = true; // o botão "Salvar em arquivo" dos Ajustes resolve
  }
}

// ---------- datas (dia local, AAAA-MM-DD) ----------
export function hoje(base = new Date()) {
  const d = new Date(base);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function somarDias(dia, n) {
  const [a, m, d] = dia.split("-").map(Number);
  return hoje(new Date(a, m - 1, d + n));
}
export function diasEntre(a, b) {
  const [a1, m1, d1] = a.split("-").map(Number);
  const [a2, m2, d2] = b.split("-").map(Number);
  return Math.round((new Date(a2, m2 - 1, d2) - new Date(a1, m1 - 1, d1)) / 86400000);
}

// ---------- missões e questões ----------
/**
 * Registra o fim de uma missão. `errou` = errei algo na primeira tentativa.
 * Devolve {proxima, nivel} para mostrar quando o tema volta.
 */
export function registrarMissao({ temaId, sala, estrelas, errou }) {
  const p = ler();
  const dia = hoje();
  const t = p.temas[temaId] || { sala, nivel: 0, estrelas: 0, vezes: 0 };
  t.sala = sala;
  t.vezes += 1;
  t.ultima = dia;
  t.ultimasEstrelas = estrelas;
  t.estrelas = Math.max(t.estrelas || 0, estrelas);
  if (errou || estrelas <= 1) {
    t.proxima = somarDias(dia, 1);
  } else {
    t.nivel = Math.min(INTERVALOS.length, (t.nivel || 0) + 1);
    t.proxima = somarDias(dia, INTERVALOS[t.nivel - 1]);
  }
  p.temas[temaId] = t;
  if (p.plano?.data === dia) p.plano.paradas.forEach((x) => x.temaId === temaId && (x.feito = true));
  gravar();
  return { proxima: t.proxima, nivel: t.nivel };
}

/** Guarda a questão errada (para a lista de Erros) ou tira de lá quando acerto. */
export function registrarQuestao({ id, temaId, sala }, acertou) {
  const p = ler();
  if (acertou) delete p.erros[id];
  else p.erros[id] = { temaId, sala, data: hoje() };
  gravar();
}

export function temasVencidos(dia = hoje()) {
  return Object.entries(ler().temas)
    .filter(([, t]) => t.proxima && t.proxima <= dia)
    .sort((a, b) => (a[1].proxima < b[1].proxima ? -1 : 1))
    .map(([id, t]) => ({ id, ...t }));
}

export function listaErros() {
  return Object.entries(ler().erros).map(([id, e]) => ({ id, ...e }));
}

// ---------- plano do dia (6 paradas) ----------
// salas das grandes áreas, que mais pesam na SES-PE e no ENAMED, entram primeiro entre os temas novos
const GRANDES_AREAS = new Set([
  "clinica-medica", "cirurgia-geral", "pediatria", "ginecologia-obstetricia", "medicina-preventiva",
  "sala-vermelha-clinica", "sala-vermelha-trauma", "infectologia",
]);
function semente(texto) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
}

/**
 * O mentor monta 6 paradas misturando o que venceu, o que errei, meus pontos
 * fracos e temas novos de maior prioridade de prova. O plano vale pelo dia.
 */
export function planoDoDia(indice, dia = hoje()) {
  const p = ler();
  if (p.plano?.data === dia && p.plano.paradas?.length) return p.plano;
  const porId = new Map(indice.map((t) => [t.id, t]));
  const usados = new Set();
  const fila = (lista, motivo) => lista.filter((t) => porId.has(t.id)).map((t) => ({ temaId: t.id, sala: porId.get(t.id).sala, motivo }));

  const vencidos = fila(temasVencidos(dia), "Revisão do dia");
  const contagemErros = {};
  listaErros().forEach((e) => (contagemErros[e.temaId] = (contagemErros[e.temaId] || 0) + 1));
  const errados = fila(
    Object.keys(contagemErros)
      .sort((a, b) => contagemErros[b] - contagemErros[a])
      .map((id) => ({ id })),
    "Você errou aqui"
  );
  const fracos = fila(
    Object.entries(p.temas)
      .filter(([, t]) => (t.ultimasEstrelas ?? t.estrelas) <= 2)
      .sort((a, b) => (a[1].ultimasEstrelas ?? 0) - (b[1].ultimasEstrelas ?? 0))
      .map(([id]) => ({ id })),
    "Ponto fraco"
  );
  // temas novos: maior prioridade primeiro, variando a sala (ordem estável no dia)
  const aleatorio = semente(dia);
  const novosPorSala = {};
  indice
    .filter((t) => !p.temas[t.id])
    .map((t) => ({ t, r: t.prioridade + aleatorio() * 0.9 + (GRANDES_AREAS.has(t.sala) ? 0 : 0.6) }))
    .sort((a, b) => a.r - b.r)
    .forEach(({ t }) => (novosPorSala[t.sala] ||= []).push(t));
  const salasNovas = Object.keys(novosPorSala).sort(() => aleatorio() - 0.5);
  const novos = [];
  for (let k = 0; novos.length < 12 && k < 12; k++)
    for (const s of salasNovas) if (novosPorSala[s][k]) novos.push({ temaId: novosPorSala[s][k].id, sala: s, motivo: "Tema novo" });

  const fontes = [vencidos, errados, fracos, novos];
  const paradas = [];
  for (let rodada = 0; paradas.length < 6 && rodada < 12; rodada++)
    for (const f of fontes) {
      const item = f.find((x) => !usados.has(x.temaId));
      if (item && paradas.length < 6) {
        usados.add(item.temaId);
        paradas.push({ ...item, titulo: porId.get(item.temaId).titulo, feito: false });
      }
    }
  // completa com novos se ainda faltar
  for (const n of novos) if (paradas.length < 6 && !usados.has(n.temaId)) paradas.push({ ...n, titulo: porId.get(n.temaId).titulo, feito: false });
  p.plano = { data: dia, paradas };
  gravar();
  return p.plano;
}

export function resumoProgresso() {
  const p = ler();
  const temas = Object.values(p.temas);
  return {
    estudados: temas.length,
    estrelas: temas.reduce((s, t) => s + (t.estrelas || 0), 0),
    vencidos: temasVencidos().length,
    erros: Object.keys(p.erros).length,
  };
}

export function ajustes() {
  return ler().ajustes;
}
export function mudarAjuste(chave, valor) {
  ler().ajustes[chave] = valor;
  gravar();
}

// ---------- arquivo (para quando o aparelho não guarda) ----------
export function exportar(extra = {}) {
  return JSON.stringify({ tipo: "medconduta-hospital", progresso: ler(), ...extra }, null, 1);
}
export function importar(texto) {
  const dados = JSON.parse(texto);
  if (dados?.tipo !== "medconduta-hospital" || dados.progresso?.versao !== 1) throw new Error("Arquivo não é um progresso do Hospital.");
  memoria = { ...vazio(), ...dados.progresso };
  gravar();
  return dados;
}
