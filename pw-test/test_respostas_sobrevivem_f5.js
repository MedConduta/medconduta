// Respostas não podem sumir ao recarregar (F5), mesmo se o servidor falhar ou a
// sessão tiver expirado: ficam na fila local (db.js) e são reenviadas depois.
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  const servidor = new Map(); // "store/id" -> value
  let modo = "ok"; // "ok" | "fora" | "401"
  const putsRecebidos = [];
  await page.route("https://medconduta-ai.medcondutaa.workers.dev/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const json = (b, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(b), headers: { "access-control-allow-origin": "*" } });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (url.pathname.startsWith("/auth/me")) return json({ email: "aluno@example.com", admin: false });
    if (modo === "fora") return route.abort("internetdisconnected");
    if (modo === "401") return json({ erro: "Não autenticado." }, 401);
    const m = url.pathname.match(/^\/data\/([^/]+)(?:\/(.+))?$/);
    if (!m) return json({});
    const [, store, idCod] = m;
    const id = idCod && decodeURIComponent(idCod);
    if (!id) return json([...servidor].filter(([k]) => k.startsWith(store + "/")).map(([, v]) => v));
    if (req.method() === "GET") return json(servidor.get(`${store}/${id}`) ?? null);
    if (req.method() === "PUT") { servidor.set(`${store}/${id}`, JSON.parse(req.postData())); if (store === "respostas") putsRecebidos.push(id); return json({ ok: true }); }
    if (req.method() === "DELETE") { servidor.delete(`${store}/${id}`); return json({ ok: true }); }
    return json({});
  });
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));

  await page.goto("http://localhost:8744");
  await page.evaluate(() => { localStorage.setItem("medconduta:auth_token", "tok"); localStorage.setItem("medconduta:auth_email", "aluno@example.com"); });

  const abrirQuestoes = async () => {
    await page.goto("http://localhost:8744/#/residencia/questoes?status=nao-respondidas");
    await page.reload();
    await page.waitForSelector(".card .question-option", { timeout: 30000 });
  };
  const respondidas = () => page.$$eval(".stat-tile", (els) => els.find((e) => e.textContent.includes("Respondidas") && !e.textContent.includes("Não"))?.querySelector(".stat-tile__value")?.textContent.trim());
  const responder = async (n) => {
    for (let i = 0; i < n; i++) {
      const op = await page.$(".opcoes:not(:has(.is-disabled)) .question-option");
      await op.click();
      await page.waitForTimeout(150);
    }
  };

  // 1) Servidor no ar: responde 2, F5, continuam lá.
  await abrirQuestoes();
  await responder(2);
  await page.waitForTimeout(300);
  await abrirQuestoes();
  console.log("Servidor ok: 2 respostas após F5:", (await respondidas()) === "2");

  // 2) Servidor fora: responde 3, aparece aviso, F5 (ainda fora) → 5 continuam.
  modo = "fora";
  await responder(3);
  await page.waitForTimeout(300);
  const avisoFora = await page.$eval(".aviso-sync", (el) => !el.hidden && el.textContent);
  console.log("Aviso de sem conexão aparece:", Boolean(avisoFora) && avisoFora.includes("guardado neste aparelho"));
  await abrirQuestoes();
  console.log("Servidor fora: 5 respostas após F5:", (await respondidas()) === "5");

  // 3) Servidor volta: a fila é reenviada sozinha.
  modo = "ok";
  await abrirQuestoes();
  await page.waitForTimeout(800);
  const fila = await page.evaluate(() => localStorage.getItem("medconduta:pendentes:aluno@example.com"));
  console.log("Fila esvaziou e servidor tem as 5:", fila === null && [...servidor.keys()].filter((k) => k.startsWith("respostas/")).length === 5);

  // 4) Sessão expirada (401): responde 2, aviso "Entrar de novo", F5 → 7 continuam.
  modo = "401";
  await responder(2);
  await page.waitForTimeout(300);
  const aviso401 = await page.$eval(".aviso-sync", (el) => !el.hidden && el.textContent);
  console.log("Aviso de sessão expirada aparece:", Boolean(aviso401) && aviso401.includes("Entrar de novo"));
  await abrirQuestoes();
  console.log("Sessão expirada: 7 respostas após F5:", (await respondidas()) === "7");

  // 5) Depois de entrar de novo (mesmo e-mail), as 2 pendentes sobem.
  modo = "ok";
  await abrirQuestoes();
  await page.waitForTimeout(800);
  console.log("Após voltar, servidor tem as 7:", [...servidor.keys()].filter((k) => k.startsWith("respostas/")).length === 7);

  console.log("Sem erros de página:", erros.length === 0, erros.slice(0, 3));
  await browser.close();
})();
