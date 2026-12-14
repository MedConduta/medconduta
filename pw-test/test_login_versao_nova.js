// Versão nova do site exige novo login, sem perder a fila de respostas.
// Precisa de uma CÓPIA do site servida em PORTA (o teste troca o CACHE_VERSION do sw.js):
//   SITE=/tmp/copia PORTA=8755 node pw-test/test_login_versao_nova.js
const { chromium } = require("playwright");
const fs = require("fs");
const SITE = process.env.SITE || "/tmp/vt/site";
const SW = `${SITE}/sw.js`;
const versaoOriginal = fs.readFileSync(SW, "utf8").match(/medconduta-v\d+/)[0];
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const puts = []; let putsOk = false; let logouts = 0; let logins = 0;
  await context.route("https://medconduta-ai.medcondutaa.workers.dev/**", async (route) => {
    const req = route.request(); const url = new URL(req.url());
    const json = (b, s = 200) => route.fulfill({ status: s, contentType: "application/json", body: JSON.stringify(b), headers: { "access-control-allow-origin": "*" } });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (url.pathname === "/auth/logout") { logouts++; return json({ ok: true }); }
    if (url.pathname === "/auth/login") { logins++; return json({ token: "tok2", email: "aluno@example.com" }); }
    if (url.pathname.startsWith("/auth/me")) return json({ email: "aluno@example.com", admin: false });
    if (req.method() === "PUT") { if (!putsOk) return json({}, 500); puts.push(url.pathname); return json({ ok: true }); }
    if (/^\/data\/[^/]+$/.test(url.pathname)) return json([]);
    return json(null);
  });
  const erros = []; page.on("pageerror", (e) => erros.push(e.message));
  const B = `http://localhost:${process.env.PORTA || 8755}/`;
  const logado = () => page.evaluate(() => !document.getElementById("app-shell")?.classList.contains("is-logged-out") && !!localStorage.getItem("medconduta:auth_token"));
  const ls = (k) => page.evaluate((k) => localStorage.getItem(k), k);

  await page.goto(B);
  await page.evaluate(() => { localStorage.setItem("medconduta:auth_token", "tok"); localStorage.setItem("medconduta:auth_email", "aluno@example.com"); localStorage.setItem("medconduta:versao_login", "aguardando"); });
  await page.reload(); await page.waitForTimeout(4000);
  await page.reload(); await page.waitForTimeout(2500);
  console.log("1) logado após login recente:", await logado(), "versão gravada:", await ls("medconduta:versao_login"));

  await page.reload(); await page.waitForTimeout(2000);
  console.log("2) F5 na mesma versão continua logado:", await logado());

  // resposta pendente na fila + publica versão nova
  await page.evaluate(() => localStorage.setItem("medconduta:pendentes:aluno@example.com", JSON.stringify({ "respostas/q1": { op: "put", store: "respostas", id: "q1", value: { id: "q1" }, em: Date.now() } })));
  await page.waitForTimeout(500);
  fs.writeFileSync(SW, fs.readFileSync(SW, "utf8").replace(/medconduta-v\d+/, "medconduta-v999")); putsOk = true;
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  await page.waitForTimeout(6000);
  const aviso = await page.$eval("#login-aviso-versao", (e) => e.textContent).catch(() => null);
  console.log("3) versão nova derrubou a sessão:", !(await logado()), "| aviso:", aviso);
  console.log("   fila enviada antes de sair:", puts.includes("/data/respostas/q1"), "fila vazia:", (await ls("medconduta:pendentes:aluno@example.com")) === null, "logout no servidor:", logouts);

  await page.fill("#login-email", "aluno@example.com"); await page.fill("#login-password", "12345678");
  await page.click("#login-submit"); await page.waitForTimeout(4000);
  console.log("4) entrou de novo:", await logado(), "versão gravada:", await ls("medconduta:versao_login"));
  await page.reload(); await page.waitForTimeout(2000);
  console.log("5) F5 depois continua logado:", await logado());
  fs.writeFileSync(SW, fs.readFileSync(SW, "utf8").replace(/medconduta-v999/, versaoOriginal));
  console.log("erros:", erros);
  await browser.close();
})();
