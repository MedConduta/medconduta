const { chromium } = require("playwright");

// Grifo colorido nas questões: nada vem grifado e não há botão. Ao selecionar
// um trecho aparecem bolinhas flutuantes (4 cores + borracha). Selecionar texto
// da alternativa não responde. Grifos voltam depois de recarregar.
// Requer dois convites livres no D1 local: CONVITE=ABCD-EFGH CONVITE2=ABCD-EFGJ node pw-test/test_questoes_grifo.js
async function entrar(browser, opcoes, convite) {
  const page = await browser.newPage(opcoes);
  await page.route("https://medconduta-ai.medcondutaa.workers.dev/**", async (route) => {
    const req = route.request();
    const localUrl = req.url().replace("https://medconduta-ai.medcondutaa.workers.dev", "http://127.0.0.1:8787");
    try {
      const res = await page.request.fetch(localUrl, { method: req.method(), headers: req.headers(), data: req.postDataBuffer() || undefined, timeout: 60000 });
      await route.fulfill({ status: res.status(), headers: res.headers(), body: await res.body() });
    } catch {
      /* página fechada no meio da requisição */
    }
  });
  page.erros = [];
  page.on("pageerror", (e) => page.erros.push(e.message));
  await page.goto("http://localhost:8744");
  await page.waitForSelector("#login-email", { timeout: 10000 });
  await page.click(".login-switch a[data-modo=criar]");
  await page.fill("#login-email", `teste.grifo.${Date.now()}@example.com`);
  await page.fill("#login-password", "senha12345");
  if (convite) await page.fill("#login-convite", convite);
  await page.click("#login-submit");
  await page.waitForSelector("#sidebar-nav a", { timeout: 15000, state: "attached" });
  await page.waitForTimeout(800);
  await page.evaluate(() => { location.hash = "/residencia/questoes"; });
  await page.waitForSelector("#questoes-lista .card", { timeout: 20000 });
  await page.waitForTimeout(500);
  return page;
}

// Seleciona do caractere `ini` ao `fim` do texto do elemento (simula o toque longo).
async function selecionar(loc, ini, fim) {
  await loc.evaluate((el, [ini, fim]) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const ponto = (pos) => {
      walker.currentNode = el;
      let resto = pos;
      while (walker.nextNode()) {
        const no = walker.currentNode;
        if (resto <= no.data.length) return [no, resto];
        resto -= no.data.length;
      }
    };
    const r = document.createRange();
    r.setStart(...ponto(ini));
    r.setEnd(...ponto(fim));
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }, [ini, fim]);
  await loc.page().waitForTimeout(350);
}

(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });

  // ---------- Celular ----------
  const page = await entrar(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, process.env.CONVITE);
  const card = page.locator("#questoes-lista .card").first();
  const popup = page.locator(".grifo-flutuante");
  console.log("Nada vem grifado:", (await page.locator("mark.grifo").count()) === 0);
  console.log("Sem botão de grifo no card:", (await card.locator(".grifo-btn").count()) === 0);
  console.log("Bolinhas escondidas sem seleção:", !(await popup.isVisible().catch(() => false)));

  const enun = card.locator(".enunciado-texto");
  await enun.scrollIntoViewIfNeeded();
  await selecionar(enun, 0, 9); // "Sobre as " — pega palavras inteiras
  console.log("Selecionar trecho mostra as bolinhas:", await popup.isVisible());
  const boxPop = await popup.boundingBox();
  const boxSel = await enun.evaluate(() => getSelection().getRangeAt(0).getBoundingClientRect().toJSON());
  console.log("No celular as bolinhas ficam logo abaixo da seleção:", boxPop.y >= boxSel.bottom && boxPop.y - boxSel.bottom < 40);
  await page.screenshot({ path: "/tmp/grifo-flutuante-celular.png" });
  await popup.locator(".grifo-cor--amarelo").tap();
  const amarelo = await enun.locator("mark.grifo--amarelo").allTextContents();
  console.log("Amarelo aplicado ao trecho, sem espaço sobrando:", amarelo.length === 1 && amarelo[0] === "Sobre as", JSON.stringify(amarelo[0]));
  console.log("Bolinhas somem depois de escolher:", !(await popup.isVisible()));

  // Alternativas: selecionar texto não mostra as bolinhas
  const textoB = card.locator(".question-option").nth(1).locator(".question-option__texto");
  await textoB.scrollIntoViewIfNeeded();
  await selecionar(textoB, 2, 6);
  console.log("Selecionar na alternativa não mostra as bolinhas:", !(await popup.isVisible()));
  await page.evaluate(() => getSelection().removeAllRanges());

  // Borracha apaga só o trecho selecionado do enunciado
  await enun.scrollIntoViewIfNeeded();
  await selecionar(enun, 0, 4);
  await popup.locator(".grifo-cor--borracha").tap();
  const restou = await enun.locator("mark.grifo").allTextContents();
  console.log("Borracha apaga o trecho selecionado:", restou.length === 1 && restou[0].trim() === "as", restou);
  await selecionar(enun, 10, 16);
  await popup.locator(".grifo-cor--vermelho").tap();
  console.log("Vermelho no enunciado:", (await enun.locator("mark.grifo--vermelho").count()) === 1);

  // Tesourinha continua
  await card.locator(".question-option__tesoura").nth(3).tap();
  console.log("Tesoura continua funcionando:", await card.locator(".question-option").nth(3).evaluate((el) => el.classList.contains("is-eliminada")));
  await card.locator(".question-option__tesoura").nth(3).tap();

  const qid = await card.locator(".opcoes").getAttribute("data-qid");
  await page.waitForTimeout(2500);
  await page.reload();
  await page.waitForSelector("#questoes-lista .card", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const card2 = page.locator(`#questoes-lista .card:has(.opcoes[data-qid="${qid}"])`);
  const cores = await card2.locator("mark.grifo").evaluateAll((els) => els.map((e) => e.className.replace("grifo grifo--", "")));
  console.log("Grifos voltam após recarregar:", JSON.stringify(cores) === '["amarelo","vermelho"]', cores);
  await card2.locator(".question-option").nth(0).tap();
  console.log("Toque normal na alternativa responde:", (await card2.locator(".resultado").innerHTML()).trim() !== "");
  console.log("Grifo continua após responder:", (await card2.locator("mark.grifo").count()) === 2);
  const errosCel = page.erros;
  await page.close();

  // ---------- Computador (mouse) ----------
  const desk = await entrar(browser, { viewport: { width: 1366, height: 800 } }, process.env.CONVITE2);
  const dcard = desk.locator("#questoes-lista .card").first();
  const dpop = desk.locator(".grifo-flutuante");
  const de = dcard.locator(".enunciado-texto");
  await de.scrollIntoViewIfNeeded();
  await desk.waitForTimeout(200);
  const b = await de.boundingBox();
  await desk.mouse.move(b.x + 2, b.y + 8);
  await desk.mouse.down();
  await desk.mouse.move(b.x + b.width * 0.3, b.y + 8, { steps: 8 });
  await desk.mouse.up();
  await desk.waitForTimeout(400);
  console.log("PC: bolinhas aparecem acima da seleção no enunciado:", await dpop.isVisible(), (await dpop.boundingBox()).y < b.y);
  await desk.screenshot({ path: "/tmp/grifo-flutuante-pc-tela.png" });
  await dpop.locator(".grifo-cor--azul").click();
  const azul = await de.locator("mark.grifo--azul").allTextContents();
  console.log("PC: trecho grifado em azul, palavras inteiras:", azul.length === 1, azul);
  await dcard.locator(".question-option").nth(2).click();
  console.log("PC: clique na alternativa responde:", (await dcard.locator(".resultado").innerHTML()).trim() !== "");

  const errosTodos = [...errosCel, ...desk.erros];
  console.log("Erros JS:", errosTodos.length ? errosTodos : "nenhum");
  await browser.close();
})();
