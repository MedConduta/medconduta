// Hospital 3D (Camada 1): abre a aba, entra, anda por toque, controle e setas,
// entra nas 8 salas, confere paredes, posição salva e saída da aba.
// Uso: servir a pasta do site em http://localhost:8744 e rodar
//   SHOTS_DIR=/tmp node pw-test/test_hospital3d.js
// Não precisa do Worker: o login é simulado e as chamadas ao Worker são bloqueadas.
const { chromium, devices } = require("playwright");
const SHOTS = process.env.SHOTS_DIR || "/tmp";
const BASE = process.env.BASE_URL || "http://localhost:8744";

const ok = (cond, msg) => {
  console.log(`${cond ? "✓" : "✗ FALHOU:"} ${msg}`);
  if (!cond) process.exitCode = 1;
};

async function abrir(browser, contexto) {
  const ctx = await browser.newContext({ ...contexto, serviceWorkers: "block" });
  await ctx.route("https://medconduta-ai.medcondutaa.workers.dev/**", (r) => r.abort());
  await ctx.addInitScript(() => {
    localStorage.setItem("medconduta:auth_token", "token-de-teste");
    localStorage.setItem("medconduta:auth_email", "teste@example.com");
  });
  const page = await ctx.newPage();
  page.erros = [];
  page.on("pageerror", (e) => page.erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && /hospital|three|WebGL/i.test(m.text()) && page.erros.push(m.text()));
  return page;
}

const estado = (page) => page.evaluate(() => document.querySelector(".hosp")?._jogo?._estado());

async function esperarFase(page, ms = 20000) {
  const ate = Date.now() + ms;
  while (Date.now() < ate) {
    if ((await estado(page))?.fase === "jogo") return true;
    await page.waitForTimeout(200);
  }
  return false;
}

async function esperarSala(page, codigo, ms = 20000) {
  const ate = Date.now() + ms;
  while (Date.now() < ate) {
    const e = await estado(page);
    if (e?.sala === codigo) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

  // ---------- Celular ----------
  const m = await abrir(browser, { ...devices["Pixel 7"] });
  await m.goto(`${BASE}/#/residencia/hospital`);
  await m.waitForSelector(".hosp__entrar", { state: "visible", timeout: 30000 });
  await m.waitForTimeout(2500);
  await m.screenshot({ path: `${SHOTS}/hospital_abertura_celular.png` });
  ok(await m.isVisible(".hosp__entrar"), "tela de abertura com o botão Entrar");

  await m.tap(".hosp__entrar");
  ok(await esperarFase(m), "entrou no hospital");
  console.log("  quadros por segundo neste navegador de teste:", await m.evaluate(() => new Promise((r) => {
    let n = 0; const t0 = performance.now();
    const f = () => (++n, performance.now() - t0 < 1000 ? requestAnimationFrame(f) : r(n)); requestAnimationFrame(f);
  })));
  // editor do personagem na primeira entrada
  ok(await m.isVisible(".hosp__editor"), "editor do personagem abre na primeira entrada");
  await m.tap('[data-campo="pele"] button:nth-child(2)');
  await m.tap('[data-campo="estiloCabelo"] [data-valor="coque"]');
  await m.tap('[data-campo="roupa"] [data-valor="pijama-verde"]');
  await m.fill("#hosp-nome", "Gui");
  await m.waitForTimeout(1500);
  await m.screenshot({ path: `${SHOTS}/hospital_editor_celular.png` });
  await m.tap(".hosp__pronto");
  const sv = await m.evaluate(() => JSON.parse(localStorage.getItem("medconduta:hospital:v1")));
  ok(sv.visual?.estiloCabelo === "coque" && sv.visual?.roupa === "pijama-verde" && sv.nome === "Gui", "personagem e nome guardados");
  ok(!(await m.isVisible(".hosp__editor")) && !(await estado(m)).editando, "Pronto fecha o editor");
  const fig0 = (await estado(m)).figurantes;
  await m.waitForTimeout(6000);
  const fig1 = (await estado(m)).figurantes;
  ok(fig0.length >= 4 && fig0.some((p, i) => Math.hypot(p[0] - fig1[i][0], p[1] - fig1[i][1]) > 0.5), `pessoas circulando (${fig0.length})`);
  ok(await m.isVisible(".hosp__joy"), "controle na tela aparece no celular");
  await m.screenshot({ path: `${SHOTS}/hospital_recepcao_celular.png` });

  // toque no chão: anda até o ponto tocado
  const antes = await estado(m);
  const box = await m.locator(".hosp canvas").boundingBox();
  await m.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.3);
  await m.waitForTimeout(2500);
  const depois = await estado(m);
  ok(depois.z < antes.z - 1, `toque no chão faz andar (z ${antes.z.toFixed(1)} → ${depois.z.toFixed(1)})`);

  // controle na tela: arrasta para cima
  const j = await m.locator(".hosp__joy").boundingBox();
  const cx = j.x + j.width / 2;
  const cy = j.y + j.height / 2;
  const e0 = await estado(m);
  await m.evaluate(
    ({ cx, cy }) => {
      const el = document.querySelector(".hosp__joy");
      const ev = (tipo, y) =>
        el.dispatchEvent(new PointerEvent(tipo, { pointerId: 7, clientX: cx, clientY: y, bubbles: true, pointerType: "touch" }));
      ev("pointerdown", cy);
      ev("pointermove", cy - 60);
      window.__soltarJoy = () => ev("pointerup", cy - 60);
    },
    { cx, cy }
  );
  await m.waitForTimeout(2500);
  await m.evaluate(() => window.__soltarJoy());
  const e1 = await estado(m);
  ok(e1.z < e0.z - 1, `controle na tela faz andar (z ${e0.z.toFixed(1)} → ${e1.z.toFixed(1)})`);

  // todas as salas do térreo
  for (const codigo of ["sala-vermelha-trauma", "sala-vermelha-clinica", "pediatria", "uti", "medicina-preventiva", "ginecologia-obstetricia", "clinica-medica", "cirurgia-geral"]) {
    await m.evaluate((c) => document.querySelector(".hosp")._jogo.irParaSala(c), codigo);
    const chegou = await esperarSala(m, codigo);
    ok(chegou, `entrou na sala ${codigo}`);
    await m.waitForTimeout(1600);
    if (chegou) await m.screenshot({ path: `${SHOTS}/hospital_${codigo}_celular.png` });
  }
  const aviso = await m.textContent(".hosp__aviso");
  ok(/Cirurgia Geral/.test(aviso), "aviso com o nome da sala ao entrar");

  // posição salva e volta ao mesmo ponto depois de recarregar
  await m.waitForTimeout(1200);
  const salvo = await m.evaluate(() => JSON.parse(localStorage.getItem("medconduta:hospital:v1")));
  ok(salvo && salvo.andar === "terreo" && Number.isFinite(salvo.x), "posição guardada no aparelho");
  await m.reload();
  await m.waitForSelector(".hosp__entrar", { state: "visible", timeout: 30000 });
  ok((await m.textContent(".hosp__entrar")).trim() === "Continuar", "botão vira Continuar quando já entrou antes");
  await m.tap(".hosp__entrar");
  await esperarFase(m);
  await m.waitForTimeout(500);
  const ret = await estado(m);
  ok(Math.hypot(ret.x - salvo.x, ret.z - salvo.z) < 0.3 && ret.sala === "cirurgia-geral", "voltou ao mesmo ponto após recarregar");
  ok(
    (await m.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("medconduta:hospital")))).join() === "medconduta:hospital:v1",
    "o jogo usa só a própria chave no aparelho"
  );

  // sair da aba libera a tela
  await m.tap('[data-acao="sair"]');
  await m.waitForTimeout(800);
  ok(!(await m.$(".hosp")), "Sair fecha o hospital");
  ok((await m.evaluate(() => document.documentElement.style.overflow)) === "", "rolagem da página volta ao normal");
  ok(m.erros.length === 0, `sem erros no celular ${m.erros.join(" | ")}`);

  // ---------- Computador ----------
  const d = await abrir(browser, { viewport: { width: 1366, height: 820 } });
  await d.goto(`${BASE}/#/residencia/desempenho`);
  await d.waitForSelector("#sidebar-nav a", { timeout: 20000 });
  const itens = await d.$$eval("#sidebar-nav .nav-link__label", (els) => els.map((e) => e.textContent));
  ok(itens.indexOf("Hospital") === itens.indexOf("Desempenho") + 1, `Hospital logo depois de Desempenho no menu: ${itens.join(", ")}`);
  await d.click('#sidebar-nav a[href="#/residencia/hospital"]');
  await d.waitForSelector(".hosp__entrar", { state: "visible", timeout: 30000 });
  await d.waitForTimeout(1500);
  await d.screenshot({ path: `${SHOTS}/hospital_abertura_computador.png` });
  await d.click(".hosp__entrar");
  await esperarFase(d);
  await d.click(".hosp__pronto");
  ok(!(await d.$(".hosp__joy")), "sem controle na tela no computador");
  // setas: anda até o corredor e bate na parede
  await d.evaluate(() => document.querySelector(".hosp")._jogo.irPara(0, 0));
  for (let i = 0; i < 240; i++) {
    const e = await estado(d);
    if (Math.hypot(e.x, e.z) < 0.3) break;
    await d.waitForTimeout(250);
  }
  await d.keyboard.down("ArrowLeft");
  await d.waitForTimeout(3000);
  await d.keyboard.up("ArrowLeft");
  const parede = await estado(d);
  ok(parede.x > -2.2 && parede.x < -1.5, `parede do corredor segura o personagem (x = ${parede.x.toFixed(2)}, z = ${parede.z.toFixed(2)})`);
  await d.keyboard.down("ArrowUp");
  await d.waitForTimeout(3000);
  await d.keyboard.up("ArrowUp");
  ok((await estado(d)).z < parede.z - 1, "setas fazem andar");
  await d.screenshot({ path: `${SHOTS}/hospital_corredor_computador.png` });
  ok(d.erros.length === 0, `sem erros no computador ${d.erros.join(" | ")}`);

  await browser.close();
})();
