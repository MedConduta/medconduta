// Pausa do cronograma do Curso (pedido 2026-12-19): "pausar novas semanas"
// mantém as revisões programadas; "pausar tudo" para semanas e revisões; ao
// retomar, o aluno escolhe: "voltar da semana onde parei" (início e revisões
// andam os dias parados) ou "juntar o que faltou" (calendário e fim ficam; as
// aulas das semanas puladas vão para as semanas que faltam).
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
  const ok = (rotulo, cond, extra = "") => {
    if (!cond) falhas++;
    console.log(`${cond ? "OK " : "FALHOU"} ${rotulo}${extra ? " — " + extra : ""}`);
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

  // Curso começou há 10 dias; tema de prioridade alta estudado há 6 dias
  // (revisões 3d em -3, 5d em -1, 7d em +1...). Pausa aberta há 2 dias.
  const prep = await page.evaluate(async () => {
    const rc = await import("/app/revisaoCurso.js");
    const cur = await import("/app/curriculo.js");
    const db = await import("/app/db.js");
    await cur.recomecarCurso(rc.somarDias(rc.hojeIso(), -10));
    const temas = await (await fetch("/data/temas.json")).json();
    const tema = temas.find((t) => t.prioridadeProva === "alta");
    const estudo = rc.somarDias(rc.hojeIso(), -6);
    await rc.gerarRevisoesParaTema(tema.id, estudo);
    await db.setPref("curso_pausa", { tipo: "novas", desde: rc.somarDias(rc.hojeIso(), -2) });
    const grade = await cur.gerarGradeCurso();
    const agenda = await rc.getAgendaRevisoes();
    return {
      temaId: tema.id,
      inicioSalvo: await cur.getCursoInicio(),
      semana2: grade.semanas.find((s) => s.numero === 2)?.dataInicio,
      esperado2: rc.somarDias(rc.hojeIso(), -10 + 2 + 7),
      vencidas: agenda.vencidas.filter((r) => r.temaId === tema.id).map((r) => r.tipo),
    };
  });
  ok("pausa de novas semanas não mexe no início gravado", prep.inicioSalvo && prep.semana2 === prep.esperado2, JSON.stringify(prep));
  ok("pausa de novas semanas mantém revisões vencendo", prep.vencidas.includes("3d"), prep.vencidas.join(","));

  await page.goto("http://localhost:8744/#/residencia/curso");
  await page.waitForSelector(".curso-pausa--ativa", { timeout: 20000 });
  ok("card mostra novas semanas pausadas", (await page.textContent(".curso-pausa--ativa")).includes("Novas semanas pausadas"));
  await page.screenshot({ path: "/tmp/pausa_novas.png", clip: await (await page.$(".curso-pausa--ativa")).boundingBox() });

  // Troca para "tudo" mantendo a mesma data de início da pausa (simula pausa antiga).
  const tudo = await page.evaluate(async (temaId) => {
    const rc = await import("/app/revisaoCurso.js");
    const cur = await import("/app/curriculo.js");
    const db = await import("/app/db.js");
    await db.setPref("curso_pausa", { tipo: "tudo", desde: rc.somarDias(rc.hojeIso(), -2) });
    const agenda = await rc.getAgendaRevisoes();
    const hoje = await cur.getAgendaHoje();
    return { vencidas: agenda.vencidas.length + agenda.hoje.length, total: hoje.totalPendenteHoje, temaId };
  }, prep.temaId);
  ok("pausar tudo esvazia revisões e conteúdo de hoje", tudo.vencidas === 0 && tudo.total === 0, JSON.stringify(tudo));

  await page.goto("http://localhost:8744/#/residencia/inicio");
  await page.goto("http://localhost:8744/#/residencia/curso");
  await page.waitForSelector(".curso-pausa--ativa", { timeout: 20000 });
  ok("card mostra cronograma todo pausado", (await page.textContent(".curso-pausa--ativa")).includes("Cronograma todo pausado"));
  ok("Hoje avisa que está pausado", (await page.textContent("#app, body")).includes("Cronograma pausado"));
  await page.screenshot({ path: "/tmp/pausa_tudo.png", fullPage: false });

  ok("card oferece as duas formas de retomar", (await page.$('[data-pausa-acao="retomar:onde-parei"]')) && (await page.$('[data-pausa-acao="retomar:juntar"]')));
  // Retomar pelo botão "voltar da semana onde parei".
  await page.click('[data-pausa-acao="retomar:onde-parei"]');
  await page.waitForSelector('[data-pausa-acao="novas"]:not(.curso-pausa--ativa *)', { timeout: 20000 });
  const depois = await page.evaluate(async ({ temaId, inicioAntes }) => {
    const rc = await import("/app/revisaoCurso.js");
    const db = await import("/app/db.js");
    const revs = (await db.getAll("revisoes_curso")).filter((r) => r.temaId === temaId && r.cicloId === rc.somarDias(rc.hojeIso(), -6));
    const por = Object.fromEntries(revs.map((r) => [r.tipo, rc.diffDias(rc.hojeIso(), r.dataAgendada)]));
    return {
      pausa: await db.getPref("curso_pausa", null),
      inicio: await db.getPref("curso_inicio_real", null),
      inicioEsperado: rc.somarDias(inicioAntes, 2),
      por,
      historico: await db.getPref("curso_pausas_historico", []),
    };
  }, { temaId: prep.temaId, inicioAntes: prep.inicioSalvo });
  ok("retomar limpa a pausa e anota histórico", depois.pausa === null && depois.historico.at(-1)?.dias === 2, JSON.stringify(depois.historico.at(-1)));
  ok("retomar empurra o início pelos dias parados", depois.inicio === depois.inicioEsperado, `${depois.inicio} vs ${depois.inicioEsperado}`);
  ok("revisão atrasada antes da pausa fica onde estava", depois.por["3d"] === -3, JSON.stringify(depois.por));
  ok("revisões que venceriam na pausa andam 2 dias", depois.por["5d"] === 1 && depois.por["7d"] === 3, JSON.stringify(depois.por));

  // "Juntar": curso começou há 30 dias (semana 5 hoje), pausa aberta há 16
  // dias (semana 3). Retomando, a semana 4 fica vazia, as aulas seguintes
  // começam na semana 5 e o fim do curso não muda.
  const juntar = await page.evaluate(async () => {
    const rc = await import("/app/revisaoCurso.js");
    const cur = await import("/app/curriculo.js");
    const db = await import("/app/db.js");
    await cur.recomecarCurso(rc.somarDias(rc.hojeIso(), -30));
    const antes = await cur.gerarGradeCurso();
    const aulaSemana = (g) => Object.fromEntries(g.todosOsItens.map((i) => [i.temaId, i.semana]));
    const semanaAntes = aulaSemana(antes);
    await db.setPref("curso_pausa", { tipo: "novas", desde: rc.somarDias(rc.hojeIso(), -16) });
    const dash = await cur.getDashboardCurso();
    await cur.retomarCurso("juntar");
    const depois = await cur.gerarGradeCurso();
    const semanaDepois = aulaSemana(depois);
    const ids = Object.keys(semanaAntes);
    return {
      semanasPuladas: dash.pausa.semanasPuladas,
      inicioIgual: (await cur.getCursoInicio()) === rc.somarDias(rc.hojeIso(), -30),
      mesclas: await db.getPref("curso_mesclas", []),
      ate3Igual: ids.filter((id) => semanaAntes[id] <= 3).every((id) => semanaDepois[id] === semanaAntes[id]),
      semana4: ids.filter((id) => semanaDepois[id] === 4).length,
      primeiraDepois: Math.min(...ids.filter((id) => semanaAntes[id] > 3).map((id) => semanaDepois[id])),
      fimAntes: antes.distribuicao.semanas,
      fimDepois: depois.distribuicao.semanas,
      hojeAtrasado: (await cur.getAgendaHoje()).atrasadas.conteudo.filter((i) => i.semana >= 4).length,
    };
  });
  ok("conta as semanas que começaram na pausa", juntar.semanasPuladas === 2, String(juntar.semanasPuladas));
  ok("juntar não mexe no início e grava o corte", juntar.inicioIgual && juntar.mesclas.at(-1)?.corte === 3 && juntar.mesclas.at(-1)?.retorno === 5, JSON.stringify(juntar.mesclas));
  ok("semanas até a pausa ficam iguais", juntar.ate3Igual);
  ok("semana pulada fica vazia e o resto começa hoje", juntar.semana4 === 0 && juntar.primeiraDepois === 5, `s4=${juntar.semana4} primeira=${juntar.primeiraDepois}`);
  ok("fim do curso não anda", juntar.fimDepois <= juntar.fimAntes, `${juntar.fimAntes} → ${juntar.fimDepois}`);
  ok("nada das semanas puladas aparece como atrasado", juntar.hojeAtrasado === 0, String(juntar.hojeAtrasado));

  ok("sem erros de página", !erros.length, erros.join(" | "));
  await browser.close();
  console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo certo");
  process.exit(falhas ? 1 : 0);
})();
