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
    const jaRespondidos = new Set((await db.getAll("respostas")).map((x) => x.temaId));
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
    const status = async () => {
      const agenda = await rc.getAgendaRevisoes();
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
    await responder(10, 20);
    const s4 = await status();
    return { tema: tema.id, s0, s1, s2, s3, s4 };
  });
  console.log(JSON.stringify(r, null, 1));
  ok("antes de responder: só a 3d aparece (5d espera), 0/10", r.s0.pendentes.join() === "3d 0/10" && !r.s0.concluidas.length);
  ok("9 questões: 3d em 9/10", r.s1.pendentes.join() === "3d 9/10");
  ok("repetir a mesma questão não soma", r.s2.pendentes.join() === "3d 9/10");
  ok("10ª questão: 3d conclui sozinha e a 5d aparece em 0/10", r.s3.concluidas.join() === "3d" && r.s3.auto === 1 && r.s3.pendentes.join() === "5d 0/10");
  ok("3d aparece como revisão 1 de 5", r.s0.etapa === "1/5 []");
  ok("depois que a 3d fecha: 5d é 2 de 5, com 3d feita, e o aviso lista a 3d", r.s3.etapa === "2/5 [3d]" && r.s3.hojeAuto === "3d");
  ok("mais 10 questões novas fecham a 5d", r.s4.concluidas.join() === "3d,5d" && !r.s4.pendentes.length);

  // A agenda do Curso não mostra mais as revisões concluídas.
  await page.goto("http://localhost:8744/#/residencia/curso");
  await page.waitForSelector("#form-curso-inicio", { timeout: 30000 });
  await page.waitForTimeout(1000);
  const aviso = await page.$eval(".curso-revisoes-feitas", (e) => e.textContent).catch(() => "");
  ok("Curso mostra o aviso de revisões concluídas sozinhas hoje", /concluídas sozinhas hoje/.test(aviso) && /revisão de 5d/.test(aviso));
  const botoes = await page.$$eval("[data-concluir-revisao]", (els, tema) => els.filter((e) => e.dataset.concluirRevisao.startsWith(tema + "__")).length, r.tema);
  ok("Curso não lista mais as revisões do tema", botoes === 0);

  // Marcar o tema de novo como estudado (novo ciclo) substitui as pendentes do
  // ciclo antigo: cada revisão aparece uma vez só (pedido 2026-12-30).
  const ciclos = await page.evaluate(async () => {
    const rc = await import("/app/revisaoCurso.js");
    const db = await import("/app/db.js");
    const temas = await (await fetch("/data/temas.json")).json();
    const jaUsados = new Set((await db.getAll("revisoes_curso")).map((x) => x.temaId));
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
  ok("ciclo antigo: pendentes viram 'substituida', nada apagado", ciclos.pendentesA === 0 && ciclos.substituidasA === 5 && ciclos.totalA === 5);

  ok("sem erros JS", !erros.length);
  if (erros.length) console.log(erros);
  await browser.close();
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.error("ERRO:", e);
  process.exit(1);
});
