// Revisão do Curso conclui sozinha quando o aluno responde as questões da meta
// (10 questões diferentes do tema desde que a revisão venceu), sem clicar em "Concluir".
// Uma revisão por tema de cada vez: a seguinte só aparece quando a anterior fecha,
// e 10 questões nunca contam para duas revisões.
// Requer o Worker local (wrangler dev --local --var ADMIN_EMAILS:<email>) e o site em :8744.
const { chromium } = require("playwright");
const EMAIL = process.env.EMAIL_ADMIN || "teste.plano@example.com";

(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route("https://medconduta-ai.medcondutaa.workers.dev/**", async (route) => {
    const req = route.request();
    const localUrl = req.url().replace("https://medconduta-ai.medcondutaa.workers.dev", "http://127.0.0.1:8787");
    const res = await page.request.fetch(localUrl, { method: req.method(), headers: req.headers(), data: req.postDataBuffer() || undefined, timeout: 60000 });
    await route.fulfill({ status: res.status(), headers: res.headers(), body: await res.body() });
  });
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  let falhas = 0;
  const ok = (rotulo, cond) => {
    if (!cond) falhas++;
    console.log(`${cond ? "OK " : "FALHOU"} ${rotulo}`);
  };

  await page.goto("http://localhost:8744");
  await page.waitForSelector("#login-email", { timeout: 10000 });
  await page.fill("#login-email", EMAIL);
  await page.fill("#login-password", "senha12345");
  await page.click("#login-submit");
  try {
    await page.waitForSelector("#sidebar-nav a", { timeout: 6000 });
  } catch {
    await page.click(".login-switch a[data-modo=criar]");
    await page.fill("#login-email", EMAIL);
    await page.fill("#login-password", "senha12345");
    await page.click("#login-submit");
    await page.waitForSelector("#sidebar-nav a", { timeout: 15000 });
  }

  // Tema com prioridade alta (revisões 3/5/7/15/30) e ≥ 25 questões no banco,
  // estudado há 6 dias: as revisões de 3d e 5d estão vencidas.
  const r = await page.evaluate(async () => {
    const rc = await import("/app/revisaoCurso.js");
    const db = await import("/app/db.js");
    const { carregarIndiceBanco } = await import("/app/bancoQuestoes.js");
    const temas = await (await fetch("/data/temas.json")).json();
    const banco = await carregarIndiceBanco();
    const porTema = new Map();
    for (const q of banco.registros) if (!q.anulada && !q.repetida) (porTema.get(q.temaId) || porTema.set(q.temaId, []).get(q.temaId)).push(q.id);
    // Tema ainda sem respostas nesta conta (o teste pode rodar mais de uma vez).
    const jaRespondidos = new Set([...(await db.getAll("respostas")).map((x) => x.temaId), ...(await db.getAll("revisoes_curso")).map((x) => x.temaId), ...(await db.getAll("progresso")).map((x) => x.id)]);
    const tema = temas.find((t) => t.prioridadeProva === "alta" && !jaRespondidos.has(t.id) && (porTema.get(t.id) || []).length >= 25);
    const estudo = rc.somarDias(rc.hojeIso(), -6);
    await rc.gerarRevisoesParaTema(tema.id, estudo);
    const ids = porTema.get(tema.id);
    const responder = async (de, ate) => {
      for (const qid of ids.slice(de, ate)) {
        await db.setItem("respostas", { id: `${qid}-teste-${Date.now()}`, questaoId: qid, temaId: tema.id, acertou: true, respondidoEm: new Date().toISOString() });
        await new Promise((res) => setTimeout(res, 5));
      }
    };
    const status = async (ref = new Date()) => {
      const agenda = await rc.getAgendaRevisoes(ref);
      const todas = await db.getAll("revisoes_curso");
      const doTema = todas.filter((x) => x.temaId === tema.id && x.cicloId === estudo);
      const pend = [...agenda.vencidas, ...agenda.hoje].filter((x) => x.temaId === tema.id);
      return {
        concluidas: doTema.filter((x) => x.status === "concluida").map((x) => x.tipo).sort(),
        auto: doTema.filter((x) => x.concluidaAutomatica).length,
        pendentes: pend.map((x) => `${x.tipo} ${x.questoesFeitas}/${x.questoesMeta}`),
        etapa: pend.map((x) => `${x.etapa}/${x.etapas} [${(x.anteriores || []).join(",")}]`).join(),
        hojeAuto: (agenda.concluidasHoje || []).filter((x) => x.temaId === tema.id).map((x) => x.tipo).join(),
      };
    };
    const s0 = await status();
    await responder(0, 9);
    const s1 = await status();
    for (let i = 0; i < 5; i++) await responder(0, 1); // repetir a mesma questão não soma
    const s2 = await status();
    await responder(9, 10);
    const s3 = await status();
    // A 3d foi feita 3 dias atrasada: a 5d (vencia ontem) anda 3 dias e vence daqui a 2.
    const daqui2 = new Date(Date.now() + 2 * 86400000);
    const s3b = await status(daqui2);
    await responder(10, 20);
    const s4 = await status(daqui2);
    return { tema: tema.id, s0, s1, s2, s3, s3b, s4 };
  });
  console.log(JSON.stringify(r, null, 1));
  ok("antes de responder: só a 3d aparece (5d espera), 0/10", r.s0.pendentes.join() === "3d 0/10" && !r.s0.concluidas.length);
  ok("9 questões: 3d em 9/10", r.s1.pendentes.join() === "3d 9/10");
  ok("repetir a mesma questão não soma", r.s2.pendentes.join() === "3d 9/10");
  ok("10ª questão: 3d conclui sozinha; a 5d não aparece hoje (andou 3 dias)", r.s3.concluidas.join() === "3d" && r.s3.auto === 1 && !r.s3.pendentes.length);
  ok("daqui a 2 dias a 5d aparece em 0/10", r.s3b.pendentes.join() === "5d 0/10");
  ok("3d aparece como revisão 1 de 5", r.s0.etapa === "1/5 []");
  ok("depois que a 3d fecha: 5d é 2 de 5, com 3d feita, e o aviso lista a 3d", r.s3b.etapa === "2/5 [3d]" && r.s3.hojeAuto === "3d");
  ok("questões feitas antes do dia da 5d não contam para ela (10 não viram 20)", r.s4.pendentes.join() === "5d 0/10");

  // A agenda do Curso não mostra mais as revisões concluídas.
  await page.goto("http://localhost:8744/#/residencia/curso");
  await page.waitForSelector("#form-curso-inicio", { timeout: 30000 });
  await page.waitForTimeout(1000);
  const aviso = await page.$eval(".curso-revisoes-feitas", (e) => e.textContent).catch(() => "");
  ok("Curso mostra o aviso de revisões concluídas sozinhas hoje", /concluídas sozinhas hoje/.test(aviso) && /revisão de 3d/.test(aviso));
  const botoes = await page.$$eval("[data-concluir-revisao]", (els, tema) => els.filter((e) => e.dataset.concluirRevisao.startsWith(tema + "__")).length, r.tema);
  ok("Curso não lista mais as revisões do tema", botoes === 0);

  // Marcar o tema de novo como estudado (novo ciclo) substitui as pendentes do
  // ciclo antigo: cada revisão aparece uma vez só (pedido 2026-12-30).
  const ciclos = await page.evaluate(async () => {
    const rc = await import("/app/revisaoCurso.js");
    const db = await import("/app/db.js");
    const temas = await (await fetch("/data/temas.json")).json();
    const jaUsados = new Set([...(await db.getAll("revisoes_curso")).map((x) => x.temaId), ...(await db.getAll("respostas")).map((x) => x.temaId)]);
    const tema = temas.find((t) => t.prioridadeProva === "alta" && !jaUsados.has(t.id));
    const cicloA = rc.somarDias(rc.hojeIso(), -19);
    const cicloB = rc.somarDias(rc.hojeIso(), -16);
    await rc.gerarRevisoesParaTema(tema.id, cicloA);
    await rc.gerarRevisoesParaTema(tema.id, cicloB);
    const agenda = await rc.getAgendaRevisoes();
    const todas = (await db.getAll("revisoes_curso")).filter((x) => x.temaId === tema.id);
    return {
      visiveis: [...agenda.vencidas, ...agenda.hoje].filter((x) => x.temaId === tema.id).map((x) => `${x.cicloId === cicloB ? "B" : "A"} ${x.tipo}`),
      substituidasA: todas.filter((x) => x.cicloId === cicloA && x.status === "substituida").length,
      pendentesA: todas.filter((x) => x.cicloId === cicloA && x.status === "pendente").length,
      totalA: todas.filter((x) => x.cicloId === cicloA).length,
    };
  });
  console.log(JSON.stringify(ciclos));
  ok("novo ciclo: só a revisão do ciclo novo aparece", ciclos.visiveis.join() === "B 3d");
  // Revisão feita com atraso empurra as seguintes pelo mesmo atraso (pedido 2026-12-30).
  const atraso = await page.evaluate(async () => {
    const rc = await import("/app/revisaoCurso.js");
    const db = await import("/app/db.js");
    const { carregarIndiceBanco } = await import("/app/bancoQuestoes.js");
    const temas = await (await fetch("/data/temas.json")).json();
    const banco = await carregarIndiceBanco();
    const porTema = new Map();
    for (const q of banco.registros) if (!q.anulada && !q.repetida) (porTema.get(q.temaId) || porTema.set(q.temaId, []).get(q.temaId)).push(q.id);
    const usados = new Set([...(await db.getAll("revisoes_curso")).map((x) => x.temaId), ...(await db.getAll("respostas")).map((x) => x.temaId)]);
    const livres = temas.filter((t) => t.prioridadeProva === "alta" && !usados.has(t.id) && (porTema.get(t.id) || []).length >= 15);
    const hoje = rc.hojeIso();
    const datas = async (temaId) => Object.fromEntries((await db.getAll("revisoes_curso")).filter((x) => x.temaId === temaId).map((x) => [x.tipo, `${rc.diffDias(hoje, x.dataAgendada)}${x.status === "pendente" ? "" : x.status[0]}`]));

    // Automática: estudado há 12 dias, a de 3d (venceu há 9) feita hoje com 10 questões.
    const a = livres[0];
    await rc.gerarRevisoesParaTema(a.id, rc.somarDias(hoje, -12));
    for (const qid of porTema.get(a.id).slice(0, 10)) {
      await db.setItem("respostas", { id: `${qid}-atraso-${Date.now()}`, questaoId: qid, temaId: a.id, acertou: true, respondidoEm: new Date().toISOString() });
    }
    const agendaA = await rc.getAgendaRevisoes();
    const visA = [...agendaA.vencidas, ...agendaA.hoje].filter((x) => x.temaId === a.id).length;

    // Manual: estudado há 10 dias, a de 3d (venceu há 7) concluída no botão hoje.
    const b = livres[1];
    const cicloB = rc.somarDias(hoje, -10);
    await rc.gerarRevisoesParaTema(b.id, cicloB);
    await rc.marcarRevisaoConcluida(`${b.id}__${cicloB}__3d`);

    // No dia: estudado há 3 dias, a de 3d concluída hoje (sem atraso) não mexe nas outras.
    const c = livres[2];
    const cicloC = rc.somarDias(hoje, -3);
    await rc.gerarRevisoesParaTema(c.id, cicloC);
    await rc.marcarRevisaoConcluida(`${c.id}__${cicloC}__3d`);
    return { a: await datas(a.id), visA, b: await datas(b.id), c: await datas(c.id) };
  });
  console.log(JSON.stringify(atraso));
  // Datas em dias a partir de hoje (c = concluída).
  const igual = (x, y) => Object.keys(y).every((k) => x[k] === y[k]) && Object.keys(x).length === Object.keys(y).length;
  ok("automática 9 dias atrasada: 5d/7d/15d/30d andam 9 dias", igual(atraso.a, { "3d": "-9c", "5d": "2", "7d": "4", "15d": "12", "30d": "27" }));
  ok("a seguinte não aparece junto (vence daqui a 2 dias)", atraso.visA === 0);
  ok("manual 7 dias atrasada: as seguintes andam 7 dias", igual(atraso.b, { "3d": "-7c", "5d": "2", "7d": "4", "15d": "12", "30d": "27" }));
  ok("feita no dia: nada muda", igual(atraso.c, { "3d": "0c", "5d": "2", "7d": "4", "15d": "12", "30d": "27" }));
  // O ciclo abre quando as questões iniciais do tema ficam completas, não no
  // clique em "Estudado"; ao completar, o tema é marcado como estudado (pedido 2026-12-30).
  const inicial = await page.evaluate(async () => {
    const rc = await import("/app/revisaoCurso.js");
    const db = await import("/app/db.js");
    const { carregarIndiceBanco } = await import("/app/bancoQuestoes.js");
    const { metasDoTema } = await import("/app/cargaCurso.js");
    const temas = await (await fetch("/data/temas.json")).json();
    const banco = await carregarIndiceBanco();
    const porTema = new Map();
    for (const q of banco.registros) if (!q.anulada && !q.repetida) (porTema.get(q.temaId) || porTema.set(q.temaId, []).get(q.temaId)).push(q.id);
    const usados = new Set([...(await db.getAll("revisoes_curso")).map((x) => x.temaId), ...(await db.getAll("respostas")).map((x) => x.temaId), ...(await db.getAll("progresso")).map((x) => x.id)]);
    const livres = temas.filter((t) => !usados.has(t.id) && (porTema.get(t.id) || []).length >= 40);
    if (!(await db.getPref("curso_inicio_real", null))) await db.setPref("curso_inicio_real", rc.somarDias(rc.hojeIso(), -30));
    const responder = async (temaId, n, quando = () => new Date().toISOString()) => {
      for (const qid of porTema.get(temaId).slice(0, n)) {
        await db.setItem("respostas", { id: `${qid}-ini-${Date.now()}-${Math.random()}`, questaoId: qid, temaId, acertou: true, respondidoEm: quando() });
      }
    };
    const ciclosDe = async (temaId) => [...new Set((await db.getAll("revisoes_curso")).filter((x) => x.temaId === temaId).map((x) => x.cicloId))];
    const progressoDe = async (temaId) => (await db.getAll("progresso")).find((p) => p.id === temaId) || null;

    // A: clica "Estudado" com 5 questões → sem revisões; completa a meta → ciclo de hoje.
    const a = livres[0];
    const metaA = metasDoTema(a.prioridadeProva).questoesEstudo;
    await responder(a.id, 5);
    await db.setItem("progresso", { id: a.id, concluido: true, categoria: a.categoria, atualizadoEm: new Date().toISOString() });
    await rc.abrirCicloAoMarcarEstudado(a.id);
    await rc.getAgendaRevisoes();
    const aAntes = await ciclosDe(a.id);
    await responder(a.id, metaA); // as 5 primeiras repetem; completam a meta
    await rc.getAgendaRevisoes();
    const aDepois = await ciclosDe(a.id);

    // B: nunca clicou; faz as questões da meta → estudado sozinho e ciclo de hoje.
    const b = livres[1];
    await responder(b.id, metasDoTema(b.prioridadeProva).questoesEstudo);
    await rc.getAgendaRevisoes();
    const bProg = await progressoDe(b.id);

    // C: questões de antes do início do Curso não abrem ciclo.
    const c = livres[2];
    const antigo = new Date(Date.now() - 60 * 86400000).toISOString();
    await responder(c.id, metasDoTema(c.prioridadeProva).questoesEstudo, () => antigo);
    await rc.getAgendaRevisoes();
    return {
      hoje: rc.hojeIso(), metaA,
      aAntes, aDepois,
      bCiclos: await ciclosDe(b.id), bEstudado: !!(bProg && bProg.concluido && bProg.automatico),
      cCiclos: await ciclosDe(c.id), cProg: await progressoDe(c.id),
    };
  });
  console.log(JSON.stringify(inicial));
  ok("clicar 'Estudado' antes das questões iniciais não abre revisões", inicial.aAntes.length === 0);
  ok("completar as questões iniciais abre o ciclo nesse dia", inicial.aDepois.join() === inicial.hoje);
  ok("tema marcado como estudado sozinho ao completar as questões", inicial.bEstudado && inicial.bCiclos.join() === inicial.hoje);
  ok("questões de antes do início do Curso não abrem ciclo", inicial.cCiclos.length === 0 && inicial.cProg === null);
  ok("ciclo antigo: pendentes viram 'substituida', nada apagado", ciclos.pendentesA === 0 && ciclos.substituidasA === 5 && ciclos.totalA === 5);

  ok("sem erros JS", !erros.length);
  if (erros.length) console.log(erros);
  await browser.close();
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.error("ERRO:", e);
  process.exit(1);
});
