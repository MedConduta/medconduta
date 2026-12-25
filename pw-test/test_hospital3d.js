// Hospital 3D: abre a aba, entra, monta o personagem, anda por toque, controle e
// setas, conversa com a mentora e o responsável, termina uma missão, usa o
// elevador, entra nas 14 salas dos 7 andares, busca, simulado, mapa, posição
// salva e saída da aba.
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
  await m.waitForTimeout(8000);
  const fig1 = (await estado(m)).figurantes;
  ok(fig0.length >= 2 && fig0.some((p, i) => Math.hypot(p[0] - fig1[i][0], p[1] - fig1[i][1]) > 0.5), `pessoas circulando (${fig0.length})`);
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

  // conversa com a mentora: progresso e plano de 6 paradas
  await m.evaluate(() => document.querySelector(".hosp")._jogo.conversarCom("mentora"));
  await m.waitForSelector(".hosp-painel .hosp-pessoa", { timeout: 60000 });
  await m.waitForSelector(".hosp-painel [data-plano] .hosp-item", { timeout: 30000 });
  ok((await m.$$(".hosp-painel [data-plano] .hosp-item")).length === 6, "mentora mostra o plano do dia com 6 paradas");
  await m.screenshot({ path: `${SHOTS}/hospital_mentora_celular.png` });
  await m.tap("[data-fechar-painel]");

  // missão completa de um tema: Ver, Lembrar, Inspecionar, Decidir e estrelas
  await m.evaluate(() => document.querySelector(".hosp")._hosp.abrirMissaoTema("sala-vermelha-clinica", "iam"));
  await m.waitForSelector(".hosp-missao__tema", { timeout: 30000 });
  const etapasVistas = new Set();
  for (let passo = 0; passo < 40; passo++) {
    if (await m.$(".hosp-fim")) break;
    (await m.$$eval(".hosp-etapas li.is-atual", (els) => els.map((e) => e.textContent))).forEach((t) => etapasVistas.add(t));
    if (passo === 2) await m.screenshot({ path: `${SHOTS}/hospital_missao_celular.png` });
    const alvo = await m.$("[data-ok]:visible, [data-mostrar]:visible, [data-nao]:visible, .hosp-frase:not([disabled]), .hosp-alt:not([disabled]), [data-continuar]:visible");
    if (!alvo) {
      await m.waitForTimeout(300);
      continue;
    }
    await alvo.click();
    await m.waitForTimeout(250);
  }
  ok(await m.$(".hosp-fim"), `missão terminou (etapas: ${[...etapasVistas].join(", ")})`);
  ok(["Ver", "Lembrar", "Decidir"].every((e) => etapasVistas.has(e)), "missão passou por Ver, Lembrar e Decidir");
  await m.screenshot({ path: `${SHOTS}/hospital_estrelas_celular.png` });
  const prog = await m.evaluate(() => JSON.parse(localStorage.getItem("medconduta:hospital:progresso")));
  ok(prog?.temas?.iam?.proxima && prog.temas.iam.estrelas >= 1, `tema guardado para revisão (volta em ${prog?.temas?.iam?.proxima})`);
  await m.tap("[data-fim]");

  // conversa com o responsável da sala (andando até ele)
  await m.evaluate(() => document.querySelector(".hosp")._jogo.conversarCom("sala-vermelha-trauma:responsavel"));
  await m.waitForSelector(".hosp-painel [data-tema]", { timeout: 90000 });
  ok(/Camila/.test(await m.textContent(".hosp-painel h2")), "responsável da sala conversa e lista os temas");
  await m.screenshot({ path: `${SHOTS}/hospital_conversa_celular.png` });
  await m.tap("[data-fechar-painel]");

  // salas do térreo
  for (const codigo of ["sala-vermelha-clinica", "sala-vermelha-trauma"]) {
    await m.evaluate((c) => document.querySelector(".hosp")._jogo.irParaSala(c), codigo);
    const chegou = await esperarSala(m, codigo, 40000);
    ok(chegou, `entrou na sala ${codigo}`);
    await m.waitForTimeout(1200);
    if (chegou) await m.screenshot({ path: `${SHOTS}/hospital_${codigo}_celular.png` });
  }
  const aviso = await m.textContent(".hosp__aviso");
  ok(/Sala Vermelha Trauma/.test(aviso), "aviso com o nome da sala ao entrar");

  // elevador: andar até a porta abre o painel de andares
  await m.evaluate(() => document.querySelector(".hosp")._jogo.irPara(0, -7.2));
  await m.waitForSelector(".hosp-painel [data-andar]", { timeout: 60000 });
  ok(true, "elevador abre o painel de andares");
  await m.tap('.hosp-painel [data-andar="andar-1"]');
  for (let k = 0; k < 40 && (await estado(m))?.andar !== "andar-1"; k++) await m.waitForTimeout(250);
  ok((await estado(m)).andar === "andar-1", "elevador leva ao 1º andar");
  // demais andares e salas
  for (const [andar, salasAndar] of [
    ["andar-1", ["clinica-medica", "infectologia"]],
    ["andar-2", ["cirurgia-geral", "anestesiologia"]],
    ["andar-3", ["uti", "ortopedia"]],
    ["andar-4", ["ginecologia-obstetricia", "pediatria"]],
    ["andar-5", ["oftalmologia", "otorrinolaringologia"]],
    ["andar-6", ["medicina-preventiva", "dermatologia"]],
  ]) {
    if ((await estado(m)).andar !== andar) {
      await m.evaluate((a) => document.querySelector(".hosp")._hosp.trocarAndar(a), andar);
      for (let k = 0; k < 40 && (await estado(m))?.andar !== andar; k++) await m.waitForTimeout(250);
    }
    for (const codigo of salasAndar) {
      await m.evaluate((c) => document.querySelector(".hosp")._jogo.irParaSala(c), codigo);
      const chegou = await esperarSala(m, codigo, 40000);
      ok(chegou, `entrou na sala ${codigo} (${andar})`);
      await m.waitForTimeout(1200);
      if (chegou) await m.screenshot({ path: `${SHOTS}/hospital_${codigo}_celular.png` });
    }
  }

  // busca leva ao tema em outro andar
  await m.tap('[data-painel="buscar"]');
  await m.fill("[data-busca]", "dengue");
  await m.waitForSelector("[data-res] [data-tema]", { timeout: 20000 });
  ok(/Dengue/.test(await m.textContent("[data-res]")), "busca encontra o tema");
  await m.screenshot({ path: `${SHOTS}/hospital_busca_celular.png` });
  await m.tap("[data-res] [data-tema]");
  for (let k = 0; k < 60 && (await estado(m))?.andar !== "andar-1"; k++) await m.waitForTimeout(250);
  ok((await estado(m)).andar === "andar-1", "tocar no resultado leva ao andar da sala");
  await m.waitForSelector(".hosp-missao__tema", { timeout: 120000 });
  ok(/Dengue/.test(await m.textContent(".hosp-missao__tema")), "chegando ao responsável, abre a missão do tema buscado");
  await m.tap("[data-fechar]");

  // simulado do andar: correção só no fim
  await m.tap('[data-painel="simulado"]');
  await m.tap('[data-tipo="andar"]');
  await m.waitForSelector(".hosp-alt", { timeout: 30000 });
  for (let k = 0; k < 10; k++) {
    await m.waitForSelector(".hosp-questao:not([data-respondida]) .hosp-alt", { timeout: 10000 });
    await m.locator(".hosp-questao:not([data-respondida]) .hosp-alt").first().click();
    await m.waitForTimeout(400);
  }
  await m.waitForSelector(".hosp-fim details", { timeout: 10000 });
  ok((await m.$$(".hosp-fim details")).length === 10, "simulado mostra a correção das 10 questões no fim");
  await m.tap(".hosp-fim [data-fechar-painel]");
  await m.tap('[data-painel="erros"]');
  await m.waitForTimeout(1500);
  ok(/Meus erros/.test(await m.textContent(".hosp-painel")), "painel de erros abre");
  await m.tap("[data-fechar-painel]");
  await m.tap('[data-painel="revisao"]');
  await m.waitForTimeout(800);
  ok(/Revisão/.test(await m.textContent(".hosp-painel")), "painel de revisão abre");
  await m.tap("[data-fechar-painel]");
  await m.tap('[data-painel="mapa"]');
  await m.screenshot({ path: `${SHOTS}/hospital_mapa_celular.png` });
  ok((await m.$$(".hosp-painel [data-sala]")).length === 14, "mapa mostra as 14 salas com o responsável");
  await m.tap('.hosp-painel [data-sala="sala-vermelha-trauma"]');
  for (let k = 0; k < 40 && (await estado(m))?.andar !== "terreo"; k++) await m.waitForTimeout(250);
  ok((await estado(m)).andar === "terreo", "tocar na sala do mapa leva até ela");
  await m.waitForSelector(".hosp-painel [data-tema]", { timeout: 120000 });
  await m.tap("[data-fechar-painel]");
  await m.evaluate(() => document.querySelector(".hosp")._jogo.irParaSala("sala-vermelha-trauma"));
  await esperarSala(m, "sala-vermelha-trauma", 40000);

  // posição salva e volta ao mesmo ponto depois de recarregar
  await m.waitForTimeout(7000);
  const salvo = await m.evaluate(() => JSON.parse(localStorage.getItem("medconduta:hospital:v1")));
  ok(salvo && salvo.andar === "terreo" && Number.isFinite(salvo.x), "posição e andar guardados no aparelho");
  await m.reload();
  await m.waitForSelector(".hosp__entrar", { state: "visible", timeout: 30000 });
  ok((await m.textContent(".hosp__entrar")).trim() === "Continuar", "botão vira Continuar quando já entrou antes");
  await m.tap(".hosp__entrar");
  await esperarFase(m);
  await m.waitForTimeout(500);
  const ret = await estado(m);
  ok(Math.hypot(ret.x - salvo.x, ret.z - salvo.z) < 0.3 && ret.sala === "sala-vermelha-trauma", `voltou ao mesmo ponto após recarregar (${ret.x.toFixed(1)},${ret.z.toFixed(1)} ${ret.sala} × ${salvo.x},${salvo.z})`);
  ok(
    (await m.evaluate(() => Object.keys(localStorage).filter((k) => /hospital/.test(k)).sort())).join() === "medconduta:hospital:progresso,medconduta:hospital:v1",
    "o jogo usa só as próprias chaves no aparelho"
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
  await d.evaluate(() => document.querySelector(".hosp")._jogo.irPara(0, 2.8));
  for (let i = 0; i < 240; i++) {
    const e = await estado(d);
    if (Math.hypot(e.x, e.z - 2.8) < 0.3) break;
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
