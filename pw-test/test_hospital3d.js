// Hospital Universitário Dr. Luís Silva (aba Hospital): abre a aba no computador e
// no celular, entra no hospital, confere os 6 andares e os 47 setores com os temas da
// plataforma, abre uma aula, responde questões (o relógio do plantão de 12 horas anda),
// confere que os pontos fracos da plataforma chegam à mentora e que o jogo não grava
// nada nas respostas da plataforma.
// Uso: servir a pasta do site em http://localhost:8744 e rodar
//   SHOTS_DIR=/tmp node pw-test/test_hospital3d.js
// GPU: por padrão usa SwiftShader; GPU=1 usa a placa de vídeo (bem mais rápido).
const { chromium, devices } = require("playwright");
const SHOTS = process.env.SHOTS_DIR || "/tmp";
const BASE = process.env.BASE_URL || "http://localhost:8744";
const ARGS = process.env.GPU
  ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]
  : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

const ok = (cond, msg) => {
  console.log(`${cond ? "✓" : "✗ FALHOU:"} ${msg}`);
  if (!cond) process.exitCode = 1;
};

const RESPOSTAS = [
  { id: "r1", questaoId: "q1", temaId: "pre-eclampsia", categoria: "Obstetrícia", acertou: false, respondidoEm: "2026-12-20T10:00:00Z" },
  { id: "r2", questaoId: "q2", temaId: "pre-eclampsia", categoria: "Obstetrícia", acertou: false, respondidoEm: "2026-12-20T10:01:00Z" },
  { id: "r3", questaoId: "q3", temaId: "pre-eclampsia", categoria: "Obstetrícia", acertou: true, respondidoEm: "2026-12-20T10:02:00Z" },
  { id: "r4", questaoId: "q4", temaId: "has", categoria: "Cardiologia", acertou: true, respondidoEm: "2026-12-20T10:03:00Z" },
];

async function abrir(browser, contexto) {
  const ctx = await browser.newContext({ ...contexto, serviceWorkers: "block" });
  const gravacoes = [];
  const salvos = [];
  await ctx.route("https://medconduta-ai.medcondutaa.workers.dev/**", (r) => {
    const req = r.request();
    // o backup diário é da própria plataforma (acontece em qualquer aba), não do jogo
    // o progresso do hospital vai para um store próprio da conta ("hospital"), nunca para as respostas
    if (req.method() === "PUT" && /\/data\/hospital\/estado$/.test(req.url())) {
      salvos.push(req.postDataJSON());
      return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    }
    if (req.method() !== "GET" && !/\/data\/backups\//.test(req.url())) gravacoes.push(req.url());
    if (/respostas/.test(req.url()) && req.method() === "GET")
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(RESPOSTAS) });
    return r.abort();
  });
  await ctx.addInitScript(() => {
    localStorage.setItem("medconduta:auth_token", "token-de-teste");
    localStorage.setItem("medconduta:auth_email", "teste@example.com");
  });
  const page = await ctx.newPage();
  page.erros = [];
  page.gravacoes = gravacoes;
  page.salvos = salvos;
  page.on("pageerror", (e) => page.erros.push(e.message));
  return page;
}

async function quadroDoHospital(page) {
  await page.waitForSelector(".hu iframe", { timeout: 30000 });
  const handle = await page.$(".hu iframe");
  const f = await handle.contentFrame();
  await f.waitForSelector("#capa #ent", { timeout: 180000 });
  return f;
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  // ---------- Computador ----------
  const p = await abrir(browser, { viewport: { width: 1280, height: 860 } });
  await p.goto(`${BASE}/#/residencia/hospital`);
  const f = await quadroDoHospital(p);
  const capa = await f.evaluate(() => document.querySelector("#capa").innerText);
  ok(/Dr\. Luís Silva/.test(capa), "capa com o nome do hospital universitário");
  ok(/6 andares, 47 setores, 343 temas/.test(capa), "capa conta 6 andares, 47 setores e os 343 temas");
  ok(!/Cofen|Coren|Ishtar|Semíramis|Babilônia|enfermagem/i.test(capa), "nada de enfermagem nem do nome antigo na capa");
  await p.screenshot({ path: `${SHOTS}/hu_capa.png` });

  await f.click("#capa #ent");
  await f.waitForTimeout(5000);
  const info = await f.evaluate(() => {
    const A = window.__app;
    const setores = {};
    for (const t of A.T) setores[t.sec] = (setores[t.sec] || 0) + 1;
    return {
      andar: A.W.andar,
      temas: A.T.length,
      setores: Object.keys(setores).length,
      semTema: A.X ? null : null,
      reais: A.T.reduce((n, t) => n + t.q.filter((q) => /\d{4}/.test(q.f) && !/não é de prova/.test(q.f)).length, 0),
      questoes: A.T.reduce((n, t) => n + t.q.length, 0),
      enfermagem: A.T.filter((t) => /Cofen|Coren|enfermagem/i.test(t.t)).length,
      mentora: document.body.innerText.includes("Dr. Osvaldinho"),
    };
  });
  ok(info.andar === 0, "entra no 1º andar");
  ok(info.temas === 343, `os 343 temas da plataforma estão no hospital (${info.temas})`);
  ok(info.setores === 47, `47 setores com tema (${info.setores})`);
  ok(info.questoes > 3000 && info.reais / info.questoes > 0.95, `questões de prova real (${info.reais} de ${info.questoes})`);
  ok(info.enfermagem === 0, "nenhum tema de enfermagem sobrou");
  ok(info.mentora, "o mentor aparece no andar");

  // personagem masculino
  await f.evaluate(() => [...document.querySelectorAll("button,span")].find((x) => /Meu crachá/.test(x.textContent))?.click());
  await f.waitForSelector('button[data-k="fem"][data-v="0"]', { timeout: 8000 }).catch(() => {});
  await f.evaluate(() => document.querySelector('button[data-k="fem"][data-v="0"]')?.click());
  await f.waitForTimeout(1500); // o jogo grava o salvo com um pequeno atraso
  const masc = await f.evaluate(() => JSON.parse(localStorage.getItem("medconduta.hu.v1") || "{}").av);
  ok(masc && masc.fem === 0 && masc.cabelo === "social", "dá para trocar o personagem para masculino no crachá");
  await f.evaluate(() => document.querySelector('[data-fecha="1"]')?.click());

  // pontos fracos da plataforma chegaram à mentora
  await f.waitForTimeout(1500);
  const fracos = await f.evaluate(() => window.__vdnFracos);
  ok(Array.isArray(fracos) && fracos.some((x) => /Pré-eclâmpsia/.test(x.assunto)), "o tema em que mais erra na plataforma chegou à mentora");
  ok(Array.isArray(fracos) && !fracos.some((x) => /Hipertensão/.test(x.assunto)), "tema que acerta não vira ponto fraco");

  // andares
  for (const a of [1, 2, 3, 4, 5]) {
    await f.evaluate((a) => window.__app.W.vai(a), a);
    await f.waitForTimeout(2500);
    const n = await f.evaluate(() => window.__app.W.salas.length);
    ok(n >= 7, `${a + 1}º andar montado com ${n} setores`);
  }
  await p.screenshot({ path: `${SHOTS}/hu_6andar.png` });
  await f.evaluate(() => window.__app.W.vai(1));
  await f.waitForTimeout(2500);

  // aula e questões
  await f.evaluate(() => {
    const A = window.__app;
    const t = A.T.find((t) => t.n === "pre-eclampsia");
    A.aula(t, A.W.est.find((e) => e.tm === t) || null, "q");
  });
  await f.waitForTimeout(1200);
  const enun = await f.evaluate(() => document.querySelector("#aula").innerText);
  ok(/SES-PE|ENAMED|\d{4}/.test(enun), "questão mostra a prova de origem");
  for (let i = 0; i < 2; i++) {
    const b = await f.$("#aula .op:not([disabled])");
    if (!b) break;
    await b.click();
    await f.waitForTimeout(800);
    const nx = await f.$('#aula button:has-text("Próxima")');
    if (nx) {
      await nx.click();
      await f.waitForTimeout(600);
    }
  }
  const pl = await f.evaluate(() => window.__huPlantao.estado());
  ok(pl.n === 2, `cada paciente atendido conta no plantão (${pl.n} de 12)`);
  const relogio = await f.evaluate(() => document.getElementById("hu-plantao").innerText);
  ok(/09:00/.test(relogio), "o relógio do plantão anda uma hora por paciente");
  await p.screenshot({ path: `${SHOTS}/hu_questao.png` });

  ok(p.gravacoes.length === 0, `o jogo não gravou nada nas respostas da plataforma (${p.gravacoes.join(", ")})`);
  await p.waitForTimeout(3500);
  const ultimo = p.salvos[p.salvos.length - 1];
  ok(
    ultimo && ultimo.dados && /"erro"/.test(ultimo.dados["medconduta.hu.v1"] || "") && ultimo.dados["medconduta.hu.plantao"],
    `o progresso do hospital foi salvo sozinho na conta (${p.salvos.length} envios)`
  );
  const extras = await f.evaluate(() => window.__huExtras || 0);
  ok(extras > 2000, `todas as questões da SES-PE e do ENAMED chegaram (${extras} a mais)`);
  ok(p.erros.length === 0, `sem erros na página${p.erros.length ? ": " + p.erros.slice(0, 3).join(" | ") : ""}`);

  // sair da aba
  await p.click('.hu [data-acao="voltar"]');
  await p.waitForTimeout(800);
  ok(!(await p.$(".hu")), "Voltar sai do hospital");
  await p.context().close();

  // ---------- Celular ----------
  const m = await abrir(browser, { ...devices["Pixel 7"] });
  await m.goto(`${BASE}/#/residencia/hospital`);
  const fm = await quadroDoHospital(m);
  await m.screenshot({ path: `${SHOTS}/hu_capa_celular.png` });
  await fm.tap("#capa #ent");
  await fm.waitForTimeout(6000);
  const joy = await fm.evaluate(() => {
    const j = document.querySelector("#joy");
    return !!j && getComputedStyle(j).display !== "none";
  });
  ok(joy, "joystick de toque aparece no celular");
  await m.screenshot({ path: `${SHOTS}/hu_celular.png` });
  ok(m.erros.length === 0, `celular sem erros${m.erros.length ? ": " + m.erros.slice(0, 3).join(" | ") : ""}`);

  await browser.close();
})();
