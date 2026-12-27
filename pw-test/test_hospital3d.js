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
  await page.waitForSelector('.hup [data-acao="entrar"]', { timeout: 60000 });
  page.painel = await page.evaluate(() => document.querySelector(".hup").innerText);
  await page.screenshot({ path: `${SHOTS}/painel_${page.viewportSize().width}.png`, fullPage: true });
  await page.click('.hup [data-acao="entrar"]');
  await page.waitForSelector(".hu iframe", { timeout: 30000 });
  const handle = await page.$(".hu iframe");
  const f = await handle.contentFrame();
  await f.waitForSelector("#capa #ent", { timeout: 180000, state: "attached" });
  // o painel abre na fachada: o hospital só entra quando a pessoa toca em Entrar, e o botão espera a página chegar inteira
  await f.waitForFunction(() => document.readyState !== "loading" && !document.querySelector("#capa #ent").disabled, null, { timeout: 180000 });
  page.fachada = await f.evaluate(() => getComputedStyle(document.querySelector("#capa")).display !== "none");
  await f.click("#capa #ent");
  await f.waitForFunction(() => window.__app && document.querySelector("#capa").style.display === "none", null, { timeout: 180000 });
  return f;
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  // ---------- Computador ----------
  const p = await abrir(browser, { viewport: { width: 1280, height: 860 } });
  await p.goto(`${BASE}/#/residencia/hospital`);
  const f = await quadroDoHospital(p);
  const capa = await f.evaluate(() => document.querySelector("#capa").textContent);
  ok(p.fachada, "o painel abre na fachada do hospital, antes de entrar");
  ok(/Dr\. Luís Silva/.test(capa), "capa com o nome do hospital universitário");
  ok(/6 andares, 47 setores, 343 temas/.test(capa), "capa conta 6 andares, 47 setores e os 343 temas");
  ok(!/Cofen|Coren|Ishtar|Semíramis|Babilônia|enfermagem/i.test(capa), "nada de enfermagem nem do nome antigo na capa");
  await p.screenshot({ path: `${SHOTS}/hu_capa.png` });

  ok(/Hospital Universitário Dr\. Luís Silva/.test(p.painel) && /assuntos estudados/.test(p.painel) && /questões hoje/.test(p.painel) && /Cardiologia/.test(p.painel),
    "painel antes do 3D: nome, números e barras por área");
  await f.waitForTimeout(5000);
  ok(await f.evaluate(() => document.querySelector("#capa").style.display === "none"), "Entrar no hospital vai direto para o 3D, sem a capa");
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

  // escolha do personagem entre os prontos (galeria com retratos)
  await f.evaluate(() => [...document.querySelectorAll("button,span")].find((x) => /Meu crachá/.test(x.textContent))?.click());
  await f.waitForSelector("button[data-rb]", { timeout: 8000 }).catch(() => {});
  const nGal = await f.evaluate(() => document.querySelectorAll("button[data-rb]").length);
  await f.evaluate(() => document.querySelector('button[data-rb="Medical_Male_03|n"]')?.click());
  await f.waitForTimeout(1500); // o jogo grava o salvo com um pequeno atraso
  const esc = await f.evaluate(() => JSON.parse(localStorage.getItem("medconduta.hu.v1") || "{}").av);
  ok(nGal >= 21 && esc && esc.rb === "Medical_Male_03|n", `dá para escolher o personagem na galeria do crachá (${nGal} opções)`);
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
  // posturas dos pacientes conforme a queixa (posturas.py): ninguém mais na mesma pose sentada
  const po = await f.evaluate(() => {
    const c = {};
    for (const t of window.__app.T) if (t.po) c[t.po] = (c[t.po] || 0) + 1;
    const T = (n) => (window.__app.T.find((t) => t.n === n) || {}).po;
    return { c, hda: T("hda"), iam: T("iam"), nefro: T("nefrolitiase"), rn: T("reanimacao-neonatal") };
  });
  const emPe = Object.entries(po.c).filter(([k]) => k.startsWith("p_")).reduce((s, [, n]) => s + n, 0);
  ok(Object.keys(po.c).length >= 18 && (po.c.maca || 0) >= 40 && po.c.berco === 5 && emPe >= 10 && (po.c.colo || 0) < 120,
    `pacientes com postura conforme a queixa (${Object.keys(po.c).length} posturas, ${po.c.maca} na maca, ${emPe} em pé, ${po.c.colo} com as mãos no colo)`);
  ok(po.hda === "maca" && po.iam === "maca" && po.nefro === "p_costas" && po.rn === "berco", "HDA e IAM deitados, cólica renal em pé com a mão nas costas, recém-nascido grave no berço aquecido");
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
  const sons = await f.evaluate(() => !!(window.__huSons && window.__huSons.cont));
  ok(sons, "sons do ambiente (passos e monitores) carregados");
  const aus = await f.evaluate(async () => {
    const D = window.__huAusc && window.__huAusc.dados;
    if (!D) return null;
    const falta = [];
    for (const s of D.sons) { const r = await fetch("ausculta/" + s.arq, { method: "HEAD" }); if (!r.ok) falta.push(s.arq); }
    const semCredito = D.sons.filter(s => !s.sim && !(s.cred && s.lic && s.fonte)).map(s => s.id);
    return { n: D.sons.length, reais: D.sons.filter(s => !s.sim).length, temas: Object.keys(D.porTema).length, falta, semCredito,
      audioCarregado: performance.getEntriesByType("resource").some(e => /\/ausculta\//.test(e.name) && e.initiatorType !== "fetch") };
  });
  ok(aus && aus.n >= 20 && aus.reais >= 10 && aus.temas >= 20, `ausculta: ${aus && aus.n} sons, ${aus && aus.reais} reais, em ${aus && aus.temas} temas`);
  ok(aus && aus.falta.length === 0, `ausculta: todos os arquivos existem${aus && aus.falta.length ? " (faltam " + aus.falta.join(", ") + ")" : ""}`);
  ok(aus && aus.semCredito.length === 0, "ausculta: toda gravação real tem crédito, licença e fonte");
  ok(aus && !aus.audioCarregado, "ausculta: nenhum som é baixado antes de a pessoa tocar");
  const imgs = await f.evaluate(() => window.__app.T.reduce((n, t) => n + t.q.filter((q) => q.im).length, 0));
  ok(imgs > 150, `questões com imagem incluídas (${imgs})`);
  const extras = await f.evaluate(() => window.__huExtras || 0);
  ok(extras > 2400, `todas as questões da SES-PE e do ENAMED chegaram (${extras} a mais)`);

  // Inspeção escrita à mão: 4 ou 5 afirmações, uma errada, e a correção aparece depois
  const insp = await f.evaluate(() => {
    const A = window.__app, ids = ["medicina-familia-comunidade", "imunizacoes", "pre-pos-operatorio", "estudos-epidemiologicos", "aps-esf"];
    return ids.map((n) => { const a = window.__huInsp.a(A.T.find((t) => t.n === n)); return a && a.esc && a.it.length >= 4 && a.it.length <= 5 && a.it.filter((x) => x.ruim).length === 1; });
  });
  ok(insp.every(Boolean), `Inspeção escrita: 4–5 itens e um só errado (${insp.join(", ")})`);
  await f.evaluate(() => { document.querySelector("#aula .x, #aula [data-fecha]")?.click(); });
  await f.evaluate(() => window.__huInsp.abre(window.__app.T.find((t) => t.n === "imunizacoes")));
  await f.waitForTimeout(800);
  const enunInsp = await f.evaluate(() => [...document.querySelectorAll(".enun")].map((e) => e.innerText).join(" "));
  ok(/está errado, do jeito que a banca costuma trocar/.test(enunInsp), "Inspeção escrita explica que um item está errado");
  await p.screenshot({ path: `${SHOTS}/hu_inspecao.png` });
  await f.evaluate(() => [...document.querySelectorAll(".ops [data-k]")].find((b) => !b.disabled)?.click());
  await f.waitForTimeout(600);
  const resInsp = await f.evaluate(() => [...document.querySelectorAll(".res")].map((e) => e.parentElement.innerText).join(" "));
  ok(/O certo é: .{20,}/.test(resInsp), "Inspeção mostra o certo e o porquê");
  await p.screenshot({ path: `${SHOTS}/hu_inspecao_resposta.png` });
  ok(p.erros.length === 0, `sem erros na página${p.erros.length ? ": " + p.erros.slice(0, 3).join(" | ") : ""}`);

  // sair da aba
  await p.click('.hu [data-acao="voltar"]');
  await p.waitForTimeout(800);
  ok(!(await p.$(".hu")), "Voltar sai do hospital");
  await p.context().close();

  // ---------- Aparelho antigo (progresso sem sincronizar) + conta com progresso de outro aparelho: junta ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, serviceWorkers: "block" });
    const enviados = [];
    const conta = {
      id: "estado",
      ts: Date.now() - 60000,
      dados: {
        "medconduta.hu.v1": JSON.stringify({ nome: "Do celular", t: { 7: { v: [1], q: { 0: 1 } } }, erro: { "7.2": 1 }, rev: { 7: { d: 1, n: 1 } }, xp: 30 }),
        "medconduta.hu.plantao": JSON.stringify({ dia: "2026-12-9", n: 5, ok: 4, l: [] }),
      },
    };
    await ctx.route("https://medconduta-ai.medcondutaa.workers.dev/**", (r) => {
      const req = r.request();
      if (/\/data\/hospital\/estado$/.test(req.url())) {
        if (req.method() === "PUT") enviados.push(req.postDataJSON());
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(req.method() === "PUT" ? { ok: true } : conta) });
      }
      if (/respostas/.test(req.url())) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      return r.abort();
    });
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem("ja")) return;
      sessionStorage.setItem("ja", "1");
      localStorage.setItem("medconduta:auth_token", "token-de-teste");
      localStorage.setItem("medconduta:auth_email", "teste@example.com");
      localStorage.setItem("medconduta.hu.plantao", JSON.stringify({ dia: "2026-12-25", n: 1, ok: 1, l: [] }));
      localStorage.setItem("medconduta.hu.v1", JSON.stringify({ nome: "Do computador", t: { 5: { v: [1, 2], q: { 1: 0 } } }, erro: { "5.1": 1 }, rev: { 5: { d: 3, n: 2 } }, xp: 10 }));
    });
    const pj = await ctx.newPage();
    await pj.goto(`${BASE}/#/residencia/hospital`);
    await quadroDoHospital(pj);
    ok(/\b2 de 343\b/.test(pj.painel) && /\b2\s*questões feitas/.test(pj.painel), `painel conta o progresso juntado (${(pj.painel.match(/\d+ de \d+/) || [""])[0]})`);
    const local = await pj.evaluate(() => JSON.parse(localStorage.getItem("medconduta.hu.v1")));
    ok(local.t[5] && local.t[7] && local.erro["5.1"] && local.erro["7.2"] && local.rev[5] && local.rev[7],
      "aparelho antigo: temas, erros e revisões dos dois aparelhos ficam juntos");
    ok(local.xp === 30 && local.nome === "Do celular", "aparelho antigo: pontos ficam com o maior e o nome vem da conta");
    const pl = await pj.evaluate(() => JSON.parse(localStorage.getItem("medconduta.hu.plantao")));
    ok(pl && pl.dia === "2026-12-25", `aparelho antigo: fica o plantão do dia mais recente (${pl && pl.dia})`);
    const env = enviados[enviados.length - 1];
    const envSalvo = env && JSON.parse(env.dados["medconduta.hu.v1"]);
    ok(envSalvo && envSalvo.t[5] && envSalvo.t[7], "aparelho antigo: a junção é enviada para a conta");
    await ctx.close();
  }

  // ---------- Celular ----------
  const m = await abrir(browser, { ...devices["Pixel 7"] });
  await m.goto(`${BASE}/#/residencia/hospital`);
  const fm = await quadroDoHospital(m);
  await m.screenshot({ path: `${SHOTS}/hu_capa_celular.png` });
  // no Chromium emulado o iframe só passa a se ver como tela de toque depois do primeiro toque dentro dele
  await fm.tap("#c", { position: { x: 200, y: 600 }, force: true });
  await fm.waitForTimeout(6000);
  const joy = await fm.evaluate(() => {
    const j = document.querySelector("#joy");
    return !!j && getComputedStyle(j).display !== "none";
  });
  ok(joy, "joystick de toque aparece no celular");
  await m.screenshot({ path: `${SHOTS}/hu_celular.png` });

  // celular em pé: nenhum painel por cima de outro, e Próxima aula/Elevador no canto inferior direito
  const cruzados = () =>
    fm.evaluate(() => {
      const ids = ["menu", "onde", "placar", "vdn-miss", "hu-plantao", "hu-lim", "chama", "prox", "mini", "joy", "acao", "vdn-acao"];
      const v = ids
        .map((id) => [id, document.getElementById(id)])
        .filter(([, e]) => e && e.getClientRects().length && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden")
        .map(([id, e]) => [id, e.getBoundingClientRect()])
        .filter(([, r]) => r.width > 0 && r.height > 0);
      const x = [];
      for (let a = 0; a < v.length; a++)
        for (let b = a + 1; b < v.length; b++) {
          const r = v[a][1], q = v[b][1];
          if (r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1) x.push(v[a][0] + " × " + v[b][0]);
        }
      const pr = document.getElementById("prox").getBoundingClientRect();
      const esq = v.filter(([id]) => ["onde", "placar", "vdn-miss", "hu-plantao"].includes(id)).map(([, r]) => r);
      const alinhados = esq.length >= 3 && esq.every((r) => Math.abs(r.width - esq[0].width) < 1.5 && Math.abs(r.left - esq[0].left) < 1.5);
      return { x, n: v.length, alinhados, canto: pr.right > innerWidth - 24 && pr.bottom > innerHeight - 28 };
    });
  await fm.evaluate(() => window.__app.S.cfg.lim && document.getElementById("hu-lim").click());
  for (const [w, h] of [[412, 915], [393, 852], [360, 740]]) {
    await m.setViewportSize({ width: w, height: h });
    await fm.waitForTimeout(1500);
    const c = await cruzados();
    ok(c.x.length === 0 && c.n >= 8, `celular ${w}×${h} com os painéis: nada se sobrepõe (${c.n} painéis${c.x.length ? "; " + c.x.join(", ") : ""})`);
    ok(c.canto, `celular ${w}×${h}: Próxima aula e Elevador no canto inferior direito`);
    ok(c.alinhados, `celular ${w}×${h}: cartões da esquerda com a mesma largura e alinhados`);
  }
  // perto de um tema, com o cartão do tema aberto
  await fm.evaluate(() => {
    const A = window.__app, e = A.W.est[0];
    A.P.x = A.C.x = e.ax;
    A.P.z = A.C.z = e.az;
  });
  await fm.waitForTimeout(1800);
  const ct = await cruzados();
  ok(ct.x.length === 0, `celular perto de um tema: nada se sobrepõe${ct.x.length ? " (" + ct.x.join(", ") + ")" : ""}`);
  await m.screenshot({ path: `${SHOTS}/hu_celular_paineis.png` });

  // chamado aberto, com texto longo de ala e de chamado, em pé e deitado: a caixa vermelha não cobre nem é coberta por nada
  const temChamado = await fm
    .waitForFunction(() => getComputedStyle(document.getElementById("chama")).display !== "none", null, { timeout: 60000 })
    .then(() => true, () => false);
  ok(temChamado, "celular: um chamado de emergência aparece");
  if (temChamado) {
    await fm.evaluate(() => {
      const c = document.getElementById("chama");
      if (!c.classList.contains("ab")) c.click();
      const sp = c.querySelector("span");
      if (sp) sp.textContent = "Paciente aguardando atendimento em Pronto-Socorro Clínico: Infecção do Trato Urinário e Pielonefrite Aguda com Sepse";
      const o = document.querySelector("#onde small");
      if (o) o.textContent = "Clínica médica, cardiologia, pneumologia, nefrologia e endocrinologia";
    });
    for (const [w, h] of [[360, 740], [393, 852], [844, 390], [740, 360]]) {
      await m.setViewportSize({ width: w, height: h });
      await fm.waitForTimeout(1500);
      const c = await cruzados();
      const aberto = await fm.evaluate(() => document.getElementById("chama").classList.contains("ab") && getComputedStyle(document.getElementById("chama")).display !== "none");
      ok(aberto && c.x.length === 0, `celular ${w}×${h} com o chamado aberto e textos longos: nada se sobrepõe${c.x.length ? " (" + c.x.join(", ") + ")" : ""}`);
      if (w === 844) await m.screenshot({ path: `${SHOTS}/hu_celular_chamado_deitado.png` });
      if (w === 360) await m.screenshot({ path: `${SHOTS}/hu_celular_chamado_em_pe.png` });
    }
    await m.setViewportSize({ width: 412, height: 915 });
    await fm.waitForTimeout(800);
  }
  ok(m.erros.length === 0, `celular sem erros${m.erros.length ? ": " + m.erros.slice(0, 3).join(" | ") : ""}`);

  await browser.close();
})();
