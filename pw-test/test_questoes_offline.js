// Baixa Nefrologia para offline, fica sem internet, recarrega, responde
// questões e confere que as respostas sobem quando a internet volta.
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const context = await browser.newContext();
  const page = await context.newPage();
  const servidor = new Map();
  let online = true;
  await context.route("https://medconduta-ai.medcondutaa.workers.dev/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    const json = (b, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(b), headers: cors });
    if (!online) return route.abort("internetdisconnected");
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.startsWith("/auth/me")) return json({ email: "aluno@example.com", admin: false });
    const m = url.pathname.match(/^\/data\/([^/]+)(?:\/(.+))?$/);
    if (!m) return json({});
    const [, store, idCod] = m;
    const id = idCod && decodeURIComponent(idCod);
    if (!id) return json([...servidor].filter(([k]) => k.startsWith(store + "/")).map(([, v]) => v));
    if (req.method() === "GET") return json(servidor.get(`${store}/${id}`) ?? null);
    if (req.method() === "PUT") { servidor.set(`${store}/${id}`, JSON.parse(req.postData())); return json({ ok: true }); }
    if (req.method() === "DELETE") { servidor.delete(`${store}/${id}`); return json({ ok: true }); }
    return json({});
  });
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));

  await page.goto("http://localhost:8744");
  await page.evaluate(() => { localStorage.setItem("medconduta:auth_token", "tok"); localStorage.setItem("medconduta:auth_email", "aluno@example.com"); });
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) await page.reload();
  console.log("Service worker no controle:", await page.evaluate(() => Boolean(navigator.serviceWorker.controller)));

  const URLQ = "http://localhost:8744/#/residencia/questoes?categoria=Nefrologia&status=nao-respondidas";
  await page.goto(URLQ);
  await page.waitForSelector("[data-offline-uma]", { timeout: 30000 });
  await page.selectOption("[data-offline-select]", "Nefrologia");
  await page.click("[data-offline-uma]");
  await page.waitForFunction(() => /Pronto/.test(document.querySelector(".offline-painel__status")?.textContent || ""), null, { timeout: 180000 });
  const painel = await page.$eval(".offline-painel", (el) => el.textContent.replace(/\s+/g, " "));
  console.log("Painel mostra Nefrologia baixada:", painel.includes("Já no aparelho: Nefrologia"));
  const imgUrl = await page.evaluate(async () => {
    const c = await caches.open("medconduta-offline");
    const ks = await c.keys();
    return ks.map((r) => r.url).find((u) => u.includes("/imagens/"));
  });

  // Sem internet: recarrega a página e usa o banco.
  online = false;
  await context.setOffline(true);
  await page.goto(URLQ);
  await page.reload();
  await page.waitForSelector(".card .question-option", { timeout: 30000 });
  const temas = await page.$$eval(".card .badge--accent", (els) => els.map((e) => e.textContent));
  console.log("Offline: questões de Nefrologia abrem após F5:", temas.length > 0);
  const soOffline = await page.evaluate(async () => {
    for (const k of await caches.keys()) if (k !== "medconduta-offline") await (await caches.open(k)).delete(new URL("data/questoes/nefrologia.json", location.href).href);
    const r = await fetch("data/questoes/nefrologia.json");
    return r.ok && (await r.json()).length > 0;
  });
  console.log("Offline: arquivo vem do cache de downloads (mesmo após atualização do app):", soOffline);
  const imgOk = await page.evaluate(async (u) => (await fetch(u)).ok, imgUrl);
  console.log("Offline: imagem de questão vem do aparelho:", Boolean(imgUrl) && imgOk);
  for (let i = 0; i < 3; i++) {
    await (await page.$(".opcoes:not(:has(.is-disabled)) .question-option")).click();
    await page.waitForTimeout(200);
  }
  const aviso = await page.$eval(".aviso-sync", (el) => !el.hidden && el.textContent);
  console.log("Offline: aviso de sem conexão aparece:", Boolean(aviso));
  await page.reload();
  await page.waitForSelector(".card .question-option", { timeout: 30000 });
  const resp = await page.$$eval(".stat-tile", (els) => els.find((e) => e.textContent.includes("Respondidas") && !e.textContent.includes("Não"))?.querySelector(".stat-tile__value")?.textContent.trim());
  console.log("Offline: 3 respostas continuam após F5:", resp === "3");

  // Internet volta: respostas sobem sozinhas.
  online = true;
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForTimeout(1500);
  console.log("Online de novo: servidor recebeu as 3:", [...servidor.keys()].filter((k) => k.startsWith("respostas/")).length === 3);
  console.log("Sem erros de página:", erros.length === 0, erros.slice(0, 3));
  await browser.close();
})();
