/**
 * MedConduta — Curso: revisão espaçada por TEMA (não por questão, ver
 * sm2.js/erros.js), ancorada na data real em que o usuário marcou o tema
 * como estudado (progresso.atualizadoEm, já gravado por marcarConcluido em
 * app/views/conteudo.js) — nunca na data programada do cronograma.
 *
 * Ao marcar um tema como estudado, gera de uma vez as revisões do ciclo
 * (3/5/7/15/30 dias nos temas de prioridade alta; menos nos demais, ver
 * intervalosDoTema). `cicloId` é a própria data do estudo: uma nova data de
 * estudo (re-estudar o tema depois) abre um novo ciclo automaticamente, sem
 * precisar de contador à parte — o ciclo anterior fica registrado no
 * histórico, nunca é apagado. O id de cada revisão é determinístico
 * (temaId+cicloId+tipo), então gravar de novo (ex.: usuário clica em
 * "Marcar como estudado" duas vezes no mesmo dia) apenas sobrescreve o mesmo
 * registro — idempotente por construção, sem precisar checar duplicata.
 */

import { getAll, setItem, getPref } from "./db.js";
import { fetchJsonCached } from "./utils.js";
import { metasDoTema, QUESTOES_POR_REVISAO } from "./cargaCurso.js";
import { carregarIndiceBanco } from "./bancoQuestoes.js";
import { getPausaCurso } from "./pausaCurso.js";

const STORE_REVISOES = "revisoes_curso";

export const REVIEW_INTERVALS = [
  { tipo: "3d", dias: 3 },
  { tipo: "5d", dias: 5 },
  { tipo: "7d", dias: 7 },
  { tipo: "15d", dias: 15 },
  { tipo: "30d", dias: 30 },
];

/** Hoje no formato YYYY-MM-DD, em horário local (evita o drift de UTC — ver cronograma.js:calcularDiasRestantes). */
export function hojeIso(referencia = new Date()) {
  const d = new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function somarDias(dataIso, dias) {
  const [ano, mes, dia] = dataIso.split("-").map(Number);
  const d = new Date(ano, mes - 1, dia + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Diferença em dias entre duas datas YYYY-MM-DD (b - a). */
export function diffDias(dataIsoA, dataIsoB) {
  const [anoA, mesA, diaA] = dataIsoA.split("-").map(Number);
  const [anoB, mesB, diaB] = dataIsoB.split("-").map(Number);
  const a = new Date(anoA, mesA - 1, diaA);
  const b = new Date(anoB, mesB - 1, diaB);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Intervalos do ciclo de um tema conforme a prioridade dele na prova (ver
 * METAS_PRIORIDADE em cargaCurso.js): alta = 3/5/7/15/30 dias; média =
 * 7/15/30; baixa = 7/30. Tema que não está em temas.json usa o ciclo completo.
 */
export async function intervalosDoTema(temaId) {
  const temas = await fetchJsonCached("data/temas.json").catch(() => []);
  const tema = temas.find((t) => t.id === temaId);
  if (!tema) return REVIEW_INTERVALS;
  const dias = new Set(metasDoTema(tema.prioridadeProva).revisoesDias);
  return REVIEW_INTERVALS.filter((i) => dias.has(i.dias));
}

/** Grava as revisões do ciclo aberto por um estudo em `dataEstudoIso` (YYYY-MM-DD). Idempotente. */
export async function gerarRevisoesParaTema(temaId, dataEstudoIso) {
  const intervalos = await intervalosDoTema(temaId);
  await Promise.all(
    intervalos.map(({ tipo, dias }) =>
      setItem(STORE_REVISOES, {
        id: `${temaId}__${dataEstudoIso}__${tipo}`,
        temaId,
        cicloId: dataEstudoIso,
        tipo,
        dataEstudo: dataEstudoIso,
        dataAgendada: somarDias(dataEstudoIso, dias),
        status: "pendente",
        concluidaEm: null,
      })
    )
  );
  await substituirCiclosAntigos();
}

// ---------- Ciclo aberto pelas questões iniciais (pedido 2026-12-30) ----------
// As revisões contam do dia em que o aluno completa as questões iniciais do
// tema (meta de estudo do plano: 30 ou 20 por prioridade, ou todas se o banco
// tiver menos), não do clique em "Estudado". Ao completar, o tema também é
// marcado como estudado sozinho.

const PREF_CURSO_INICIO = "curso_inicio_real"; // mesma chave de curriculo.js

/** Meta de questões da etapa de estudo de cada tema e as respostas da conta. */
async function carregarMetasEstudo() {
  const [temas, banco, respostas] = await Promise.all([
    fetchJsonCached("data/temas.json").catch(() => []),
    carregarIndiceBanco().catch(() => ({ registros: [] })),
    getAll("respostas"),
  ]);
  const disponiveis = new Map();
  for (const q of banco.registros || []) {
    if (q.anulada || q.repetida) continue;
    disponiveis.set(q.temaId, (disponiveis.get(q.temaId) || 0) + 1);
  }
  const temaPorId = new Map(temas.map((t) => [t.id, t]));
  const metaEstudo = (temaId) => {
    const tema = temaPorId.get(temaId);
    if (!tema) return 0;
    return Math.min(metasDoTema(tema.prioridadeProva).questoesEstudo, disponiveis.get(temaId) || 0);
  };
  return { temaPorId, metaEstudo, respostas };
}

/**
 * Quando cada tema completou as questões iniciais: hora (ISO) da resposta que
 * fechou a meta de questões DIFERENTES. Map temaId → ISO.
 */
export function conclusaoQuestoesIniciais(respostas, metaEstudo) {
  const porTema = new Map();
  for (const x of [...respostas].filter((r) => r.temaId && r.respondidoEm).sort((a, b) => a.respondidoEm.localeCompare(b.respondidoEm))) {
    if (!porTema.has(x.temaId)) porTema.set(x.temaId, { vistas: new Set(), em: null });
    const t = porTema.get(x.temaId);
    if (t.em) continue;
    t.vistas.add(x.questaoId || x.id);
    const meta = metaEstudo(x.temaId);
    if (meta > 0 && t.vistas.size >= meta) t.em = x.respondidoEm;
  }
  return new Map([...porTema].filter(([, t]) => t.em).map(([temaId, t]) => [temaId, t.em]));
}

/**
 * Abre o ciclo dos temas que completaram as questões iniciais e ainda não têm
 * ciclo, com a data em que completaram, e marca o tema como estudado se ele
 * nunca foi marcado (quem desmarcou de propósito não é remarcado). Só conta o
 * que foi feito a partir do início do Curso, para não criar revisões de
 * questões antigas. Temas que já têm revisões ficam como estão.
 */
export async function iniciarCiclosPorQuestoes() {
  const inicio = await getPref(PREF_CURSO_INICIO, null);
  if (!inicio) return 0;
  const [{ temaPorId, metaEstudo, respostas }, revisoes, progresso] = await Promise.all([
    carregarMetasEstudo(),
    getAll(STORE_REVISOES),
    getAll("progresso"),
  ]);
  const comCiclo = new Set(revisoes.map((r) => r.temaId));
  const progressoPorId = new Map(progresso.map((p) => [p.id, p]));
  let abertos = 0;
  for (const [temaId, em] of conclusaoQuestoesIniciais(respostas, metaEstudo)) {
    const dia = hojeIso(new Date(em));
    if (dia < inicio || !temaPorId.has(temaId)) continue;
    if (!progressoPorId.has(temaId)) {
      await setItem("progresso", { id: temaId, concluido: true, categoria: temaPorId.get(temaId).categoria, atualizadoEm: em, automatico: true });
    }
    if (!comCiclo.has(temaId)) {
      await gerarRevisoesParaTema(temaId, dia);
      abertos++;
    }
  }
  return abertos;
}

/**
 * Clique em "Estudado". Tema com questões: o ciclo só abre quando as questões
 * iniciais estiverem completas (na data em que completaram); se o tema já tem
 * ciclo, nada muda. Tema sem questões no banco: abre o ciclo hoje, como antes.
 */
export async function abrirCicloAoMarcarEstudado(temaId, referencia = new Date()) {
  const [{ metaEstudo, respostas }, revisoes] = await Promise.all([carregarMetasEstudo(), getAll(STORE_REVISOES)]);
  if (metaEstudo(temaId) === 0) return gerarRevisoesParaTema(temaId, hojeIso(referencia));
  if (revisoes.some((r) => r.temaId === temaId)) return;
  const em = conclusaoQuestoesIniciais(respostas.filter((r) => r.temaId === temaId), metaEstudo).get(temaId);
  if (em) await gerarRevisoesParaTema(temaId, hojeIso(new Date(em)));
}

/**
 * Um tema tem um ciclo de revisões ativo de cada vez: ao marcar de novo como
 * estudado (novo ciclo), as revisões pendentes dos ciclos anteriores saem da
 * agenda como "substituida" — nada é apagado (pedido 2026-12-30). Sem isso,
 * desmarcar e marcar "Estudado" abria um segundo ciclo e cada revisão do
 * tema aparecia duas vezes. Também corrige contas que já têm ciclos dobrados.
 */
export async function substituirCiclosAntigos(todas = null) {
  const lista = todas || (await getAll(STORE_REVISOES));
  const cicloAtual = new Map();
  for (const r of lista) {
    if (!r.cicloId) continue;
    if (!cicloAtual.has(r.temaId) || r.cicloId > cicloAtual.get(r.temaId)) cicloAtual.set(r.temaId, r.cicloId);
  }
  const antigas = lista.filter((r) => r.status === "pendente" && r.cicloId && r.cicloId < cicloAtual.get(r.temaId));
  const agora = new Date().toISOString();
  await Promise.all(
    antigas.map((r) => setItem(STORE_REVISOES, { ...r, status: "substituida", substituidaEm: agora, substituidaPorCiclo: cicloAtual.get(r.temaId) }))
  );
  return antigas.length;
}

export async function marcarRevisaoConcluida(revisaoId) {
  const todas = await getAll(STORE_REVISOES);
  const revisao = todas.find((r) => r.id === revisaoId);
  if (!revisao) return;
  const concluidaEm = new Date().toISOString();
  await setItem(STORE_REVISOES, { ...revisao, status: "concluida", concluidaEm });
  await Promise.all(empurrarSeguintes(revisao, concluidaEm, todas).map((r) => setItem(STORE_REVISOES, r)));
}

/**
 * Revisão feita com atraso empurra as seguintes do mesmo ciclo pelos mesmos
 * dias, mantendo o intervalo entre elas (pedido 2026-12-30: "não faz sentido
 * fazer tudo uma atrás da outra"). Ex.: a de 15d feita 5 dias depois → a de
 * 30d anda 5 dias. Feita no dia ou adiantada, nada muda. Altera `todas` em
 * memória (para conclusões em sequência na mesma passada) e devolve as
 * revisões a gravar. `dataAgendadaOriginal` guarda a data do primeiro plano.
 */
export function empurrarSeguintes(revisao, concluidaEmIso, todas) {
  const atraso = diffDias(revisao.dataAgendada, diaLocal(concluidaEmIso));
  if (!(atraso > 0)) return [];
  const mudadas = [];
  for (let i = 0; i < todas.length; i++) {
    const r = todas[i];
    if (r.temaId !== revisao.temaId || r.cicloId !== revisao.cicloId || r.status !== "pendente" || r.dataAgendada <= revisao.dataAgendada) continue;
    const nova = { ...r, dataAgendada: somarDias(r.dataAgendada, atraso), dataAgendadaOriginal: r.dataAgendadaOriginal || r.dataAgendada };
    todas[i] = nova;
    mudadas.push(nova);
  }
  return mudadas;
}

/** Data local (YYYY-MM-DD) de um instante ISO — `respondidoEm` é gravado em UTC. */
function diaLocal(iso) {
  return iso ? hojeIso(new Date(iso)) : "";
}

/**
 * Quantas questões contam para cada revisão pendente que já venceu. Cada
 * revisão pede 10 questões DIFERENTES do tema, respondidas a partir do dia em
 * que ela venceu. Uma resposta só vale para uma revisão: o que foi respondido
 * antes de uma revisão do tema ser concluída fica com ela, e quando várias do
 * mesmo tema estão atrasadas as respostas preenchem a mais antiga primeiro.
 * `metaPorTema(temaId)` diz a meta de cada tema (10, ou menos se o banco
 * tiver menos). Devolve Map id → { feitas, meta, ultimaEm } (ultimaEm = hora da
 * última resposta que contou).
 */
export function contarQuestoesRevisoes(revisoes, respostas, metaPorTema, referencia = new Date()) {
  const hoje = hojeIso(referencia);
  const resultado = new Map();
  const porTema = new Map();
  for (const r of revisoes) {
    if (!porTema.has(r.temaId)) porTema.set(r.temaId, []);
    porTema.get(r.temaId).push(r);
  }
  const respostasPorTema = new Map();
  for (const x of respostas) {
    if (!x.temaId || !x.respondidoEm || !porTema.has(x.temaId)) continue;
    if (!respostasPorTema.has(x.temaId)) respostasPorTema.set(x.temaId, []);
    respostasPorTema.get(x.temaId).push(x);
  }

  for (const [temaId, lista] of porTema) {
    const meta = metaPorTema(temaId);
    const ultimaConclusao = lista
      .filter((r) => r.status === "concluida" && r.concluidaEm)
      .reduce((max, r) => (r.concluidaEm > max ? r.concluidaEm : max), "");
    const candidatas = (respostasPorTema.get(temaId) || [])
      .filter((x) => x.respondidoEm > ultimaConclusao)
      .sort((a, b) => a.respondidoEm.localeCompare(b.respondidoEm));
    const usadas = new Set();
    const pendentes = lista.filter((r) => r.status === "pendente" && r.dataAgendada <= hoje).sort((a, b) => a.dataAgendada.localeCompare(b.dataAgendada));
    for (const r of pendentes) {
      const desta = new Set();
      let ultimaEm = null;
      for (const x of candidatas) {
        if (desta.size >= meta) break;
        const qid = x.questaoId || x.id;
        if (usadas.has(qid) || desta.has(qid) || diaLocal(x.respondidoEm) < r.dataAgendada) continue;
        desta.add(qid);
        ultimaEm = x.respondidoEm;
      }
      resultado.set(r.id, { feitas: desta.size, meta, ultimaEm });
      // Só "gasta" as respostas quando a revisão fecha; senão a seguinte
      // (mais nova) não teria como fechar antes desta, então para aqui.
      if (meta > 0 && desta.size >= meta) desta.forEach((q) => usadas.add(q));
      else {
        pendentes.slice(pendentes.indexOf(r) + 1).forEach((seguinte) => resultado.set(seguinte.id, { feitas: 0, meta, ultimaEm: null }));
        break;
      }
    }
  }
  return resultado;
}

/**
 * Conclui sozinhas as revisões vencidas cujo tema já teve as questões da meta
 * respondidas (ver contarQuestoesRevisoes) — o aluno não precisa clicar em
 * "Concluir". Tema sem questões no banco continua manual. Devolve a contagem
 * de questões de cada revisão vencida (ver contarQuestoesRevisoes).
 */
export async function concluirRevisoesCumpridas(referencia = new Date()) {
  const hoje = hojeIso(referencia);
  const todas = await getAll(STORE_REVISOES);
  if (!todas.some((r) => r.status === "pendente" && r.dataAgendada <= hoje)) return new Map();

  const [respostas, banco] = await Promise.all([getAll("respostas"), carregarIndiceBanco().catch(() => ({ registros: [] }))]);
  const disponiveis = new Map();
  for (const q of banco.registros || []) {
    if (q.anulada || q.repetida) continue;
    disponiveis.set(q.temaId, (disponiveis.get(q.temaId) || 0) + 1);
  }
  const metaPorTema = (temaId) => Math.min(QUESTOES_POR_REVISAO, disponiveis.get(temaId) || 0);

  const contagem = contarQuestoesRevisoes(todas, respostas, metaPorTema, referencia);
  const cumpridas = todas.filter((r) => {
    const c = contagem.get(r.id);
    return c && c.meta > 0 && c.feitas >= c.meta;
  });
  // concluidaEm = hora da 10ª questão (não a hora em que o app percebeu):
  // assim o que foi respondido depois fica para a próxima revisão do tema, e
  // gravar de novo dá o mesmo registro.
  const aGravar = new Map();
  for (const r of cumpridas.sort((a, b) => a.dataAgendada.localeCompare(b.dataAgendada))) {
    const atual = todas.find((x) => x.id === r.id) || r;
    const concluidaEm = contagem.get(r.id).ultimaEm;
    const fechada = { ...atual, status: "concluida", concluidaEm, concluidaAutomatica: true, detectadaEm: new Date().toISOString() };
    todas[todas.findIndex((x) => x.id === r.id)] = fechada;
    aGravar.set(r.id, fechada);
    for (const seguinte of empurrarSeguintes(atual, concluidaEm, todas)) aGravar.set(seguinte.id, seguinte);
  }
  await Promise.all([...aGravar.values()].map((r) => setItem(STORE_REVISOES, r)));
  return contagem;
}

/**
 * Agenda de revisões pendentes, já separada por status. `vencidas`/`hoje`
 * comparam `dataAgendada` com a data local de hoje — nunca UTC puro.
 */
export async function getAgendaRevisoes(referencia = new Date()) {
  const hoje = hojeIso(referencia);
  await iniciarCiclosPorQuestoes().catch((e) => console.warn("[revisaoCurso] início do ciclo pelas questões falhou", e));
  await substituirCiclosAntigos().catch((e) => console.warn("[revisaoCurso] substituição de ciclos falhou", e));
  // "Pausar tudo" (ver pausaCurso.js): nada vence nem conclui sozinho até
  // retomar; ao retomar, as datas são empurradas pelos dias parados.
  const pausa = await getPausaCurso().catch(() => null);
  if (pausa?.tipo === "tudo") {
    const pendentes = (await getAll(STORE_REVISOES))
      .filter((r) => r.status === "pendente")
      .sort((a, b) => a.dataAgendada.localeCompare(b.dataAgendada));
    return { vencidas: [], hoje: [], futuras: pendentes, aguardando: [], total: pendentes.length, pausada: true };
  }
  const contagem = await concluirRevisoesCumpridas(referencia).catch((e) => {
    console.warn("[revisaoCurso] conclusão automática falhou", e);
    return new Map();
  });
  const todas = await getAll(STORE_REVISOES);
  const pendentes = todas
    .filter((r) => r.status === "pendente")
    .map((r) => (contagem.has(r.id) ? { ...r, questoesFeitas: contagem.get(r.id).feitas, questoesMeta: contagem.get(r.id).meta } : r));

  // Uma revisão por tema de cada vez: a seguinte só aparece depois que a
  // anterior for concluída, mesmo que a data dela já tenha chegado (pedido
  // 2026-12-14). Se a anterior foi feita com atraso, a seguinte espera.
  const maisAntigaPorTema = new Map();
  for (const r of pendentes) {
    const atual = maisAntigaPorTema.get(r.temaId);
    if (!atual || r.dataAgendada < atual.dataAgendada) maisAntigaPorTema.set(r.temaId, r);
  }
  const liberada = (r) => maisAntigaPorTema.get(r.temaId)?.id === r.id;

  const vencidas = pendentes.filter((r) => r.dataAgendada < hoje && liberada(r)).sort((a, b) => a.dataAgendada.localeCompare(b.dataAgendada));
  const hojeLista = pendentes.filter((r) => r.dataAgendada === hoje && liberada(r));
  const futuras = pendentes.filter((r) => r.dataAgendada > hoje).sort((a, b) => a.dataAgendada.localeCompare(b.dataAgendada));
  const aguardando = pendentes.filter((r) => r.dataAgendada <= hoje && !liberada(r));

  // Onde cada revisão está no ciclo do tema ("4 de 5", com as anteriores já
  // feitas) e quais o app fechou sozinho hoje: quando uma fecha, a seguinte
  // aparece em 0/10 no lugar dela, e sem esse aviso parecia que nada contou.
  const porCiclo = new Map();
  for (const r of todas) {
    const chave = `${r.temaId}__${r.cicloId}`;
    if (!porCiclo.has(chave)) porCiclo.set(chave, []);
    porCiclo.get(chave).push(r);
  }
  for (const lista of porCiclo.values()) lista.sort((a, b) => a.dataAgendada.localeCompare(b.dataAgendada));
  const comCiclo = (r) => {
    const ciclo = porCiclo.get(`${r.temaId}__${r.cicloId}`) || [r];
    return {
      ...r,
      etapa: ciclo.findIndex((x) => x.id === r.id) + 1,
      etapas: ciclo.length,
      anteriores: ciclo.filter((x) => x.status === "concluida" && x.dataAgendada < r.dataAgendada).map((x) => x.tipo),
    };
  };
  const concluidasHoje = todas
    .filter((r) => r.status === "concluida" && r.concluidaAutomatica && diaLocal(r.detectadaEm || r.concluidaEm) === hoje)
    .sort((a, b) => (a.detectadaEm || a.concluidaEm).localeCompare(b.detectadaEm || b.concluidaEm));

  return {
    vencidas: vencidas.map(comCiclo),
    hoje: hojeLista.map(comCiclo),
    futuras,
    aguardando,
    concluidasHoje,
    total: pendentes.length,
  };
}
