const { chromium } = require("playwright");

// Grifo colorido nas questões: nada vem grifado; a pessoa liga o marca-texto,
// escolhe a cor e toca na palavra (ou seleciona um trecho). No modo grifo,
// tocar na alternativa não responde. Grifos voltam depois de recarregar.
// Requer convite livre no D1 local: CONVITE=ABCD-EFGH node pw-test/test_questoes_grifo.js
(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await page.route("https://medconduta-ai.medcondutaa.workers.dev/**", async (route) => {
    const req = route.request();
    const localUrl = req.url().replace("https://medconduta-ai.medcondutaa.workers.dev", "http://127.0.0.1:8787");
    const res = await page.request.fetch(localUrl, { method: req.method(), headers: req.headers(), data: req.postDataBuffer() || undefined, timeout: 60000 });
    await route.fulfill({ status: res.status(), headers: res.headers(), body: await res.body() });
  });
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));

  await page.goto("http://localhost:8744");
  await page.waitForSelector("#login-email", { timeout: 10000 });
  await page.click(".login-switch a[data-modo=criar]");
  await page.fill("#login-email", `teste.grifo.${Date.now()}@example.com`);
  await page.fill("#login-password", "senha12345");
  if (process.env.CONVITE) await page.fill("#login-convite", process.env.CONVITE);
  await page.click("#login-submit");
  await page.waitForSelector("#sidebar-nav a", { timeout: 15000, state: "attached" });
  await page.waitForTimeout(800);

  await page.evaluate(() => { location.hash = "/residencia/questoes"; });
  await page.waitForSelector("#questoes-lista .card", { timeout: 20000 });
  await page.waitForTimeout(500);

  const card = page.locator("#questoes-lista .card").first();
  console.log("Nada vem grifado:", (await page.locator("mark.grifo").count()) === 0);

  await card.locator(".grifo-btn").tap();
  console.log("Barra de cores aparece:", await card.locator(".grifo-barra").isVisible());
  console.log("Amarelo já escolhido:", await card.locator(".grifo-cor--amarelo").evaluate((el) => el.classList.contains("is-ativa")));

  // Toca na primeira palavra do enunciado
  const enun = card.locator(".enunciado-texto");
  const pontoPalavra = async (loc, n) =>
    loc.evaluate((el, n) => {
      const re = /[\p{L}\p{N}]{3,}/gu;
      const t = el.textContent;
      let m, i = 0;
      while ((m = re.exec(t))) if (i++ === n) break;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let pos = 0;
      while (walker.nextNode()) {
        const no = walker.currentNode;
        if (m.index < pos + no.data.length) {
          const r = document.createRange();
          r.setStart(no, m.index - pos);
          r.setEnd(no, Math.min(no.data.length, m.index - pos + m[0].length));
          const b = r.getClientRects()[0];
          return { x: b.left + b.width / 2, y: b.top + b.height / 2, palavra: m[0] };
        }
        pos += no.data.length;
      }
    }, n);
  await enun.scrollIntoViewIfNeeded();
  let p = await pontoPalavra(enun, 1);
  await page.touchscreen.tap(p.x, p.y);
  let marca = await enun.locator("mark.grifo--amarelo").allTextContents();
  console.log(`Tocar em "${p.palavra}" grifa a palavra inteira em amarelo:`, marca.join("") === p.palavra, marca);

  // Vermelho na alternativa B: grifa e não responde
  await card.locator(".grifo-cor--vermelho").tap();
  const textoB = card.locator(".question-option").nth(1).locator(".question-option__texto");
  await textoB.scrollIntoViewIfNeeded();
  p = await pontoPalavra(textoB, 0);
  await page.touchscreen.tap(p.x, p.y);
  console.log("Alternativa B grifada em vermelho:", (await textoB.locator("mark.grifo--vermelho").count()) === 1);
  console.log("Tocar na alternativa no modo grifo não responde:", (await card.locator(".resultado").innerHTML()).trim() === "");
  // tocar na letra também não responde
  await card.locator(".question-option").nth(1).locator(".question-option__letter").tap();
  console.log("Tocar na letra no modo grifo não responde:", (await card.locator(".resultado").innerHTML()).trim() === "");

  // Tocar de novo na mesma palavra com a mesma cor tira o grifo
  await page.touchscreen.tap(p.x, p.y);
  console.log("Segundo toque tira o grifo:", (await textoB.locator("mark.grifo").count()) === 0);
  await page.touchscreen.tap(p.x, p.y);

  // Seleção de trecho (toque longo no celular) + tocar na cor
  await card.locator(".grifo-cor--verde").tap(); // escolher a cor primeiro
  await enun.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nos = [];
    while (walker.nextNode()) nos.push(walker.currentNode);
    const ultimo = nos[nos.length - 1];
    const r = document.createRange();
    r.setStart(ultimo, Math.max(0, ultimo.data.length - 20));
    r.setEnd(ultimo, ultimo.data.length);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  });
  await page.waitForTimeout(100);
  await card.locator(".grifo-cor--azul").tap();
  const azul = await enun.locator("mark.grifo--azul").allTextContents();
  console.log("Trecho selecionado + cor azul grifa o trecho:", azul.join("").length === 20, JSON.stringify(azul.join("")));

  // Tesourinha continua funcionando no modo grifo
  await card.locator(".question-option__tesoura").nth(3).tap();
  console.log("Tesoura funciona no modo grifo:", await card.locator(".question-option").nth(3).evaluate((el) => el.classList.contains("is-eliminada")));
  await card.locator(".question-option__tesoura").nth(3).tap();

  await card.locator(".grifo-barra").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "/tmp/grifo-celular.png" });

  await card.locator(".grifo-barra__pronto").tap();
  console.log("Pronto fecha a barra:", (await card.locator(".grifo-barra").count()) === 0);
  console.log("Grifos ficam depois de fechar:", (await card.locator("mark.grifo").count()) === 3);
  const qid = await card.locator(".grifo-btn").getAttribute("data-grifo-id");

  await page.waitForTimeout(2500); // salvamento com atraso
  await page.reload();
  await page.waitForSelector("#questoes-lista .card", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const card2 = page.locator(`#questoes-lista .card:has(.grifo-btn[data-grifo-id="${qid}"])`);
  const cores = await card2.locator("mark.grifo").evaluateAll((els) => els.map((e) => e.className));
  console.log("Grifos voltam após recarregar (amarelo, vermelho, azul):", cores.length === 3, cores);

  // Fora do modo grifo, tocar na alternativa responde normalmente
  await card2.locator(".question-option").nth(0).tap();
  console.log("Fora do modo grifo a alternativa responde:", (await card2.locator(".resultado").innerHTML()).trim() !== "");
  console.log("Grifo ainda visível após responder:", (await card2.locator("mark.grifo").count()) === 3);

  // Limpar apaga tudo
  await card2.locator(".grifo-btn").tap();
  await card2.locator(".grifo-barra__limpar").tap();
  console.log("Limpar apaga todos os grifos:", (await card2.locator("mark.grifo").count()) === 0);

  console.log("Erros JS:", erros.length ? erros : "nenhum");
  await browser.close();
})();
