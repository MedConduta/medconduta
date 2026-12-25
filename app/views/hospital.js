/**
 * MedConduta — aba Hospital (Hospital 3D de estudo).
 *
 * Esta tela só é baixada quando a aba é aberta (import dinâmico no main.js),
 * e o motor 3D só depois disso: o resto da plataforma, inclusive o uso sem
 * internet, não carrega nada do jogo. O progresso do jogo fica em chaves
 * próprias do aparelho e não toca nas respostas nem nas estatísticas.
 *
 * Camadas: 1 prédio · 2 pessoas e conversas · 3 conteúdo · 4 missões ·
 * 5 revisão espaçada e plano do dia · 6 andares, elevador, mapa, busca,
 * treino, simulado, erros e revisão · 7 cenas, sons e comemorações.
 */
import { simboloSVG } from "../hospital/simbolo.js";
import { OPCOES_VISUAL, VISUAL_PADRAO } from "../hospital/pessoas.js";
import { ANDARES, SALAS, MENTORA } from "../hospital/dados.js";

const CHAVE = "medconduta:hospital:v1";

function lerSalvo() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || "null") || {};
  } catch {
    return {};
  }
}
function gravar(parcial) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...lerSalvo(), ...parcial }));
  } catch {
    /* sem espaço ou modo privado: o jogo segue, só não lembra a posição */
  }
}

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const normalizar = (t) =>
  String(t)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Rostinho em SVG para o mapa e as conversas. */
function rosto(visual = {}, tam = 44) {
  const v = { pele: "#c98e66", cabelo: "#2b1d14", estiloCabelo: "curto", roupa: "#ffffff", ...visual };
  const cabelo =
    v.estiloCabelo === "careca"
      ? ""
      : `<path d="M10 22 Q10 6 24 6 Q38 6 38 22 Q34 13 24 13 Q14 13 10 22Z" fill="${v.cabelo}"/>${
          v.estiloCabelo === "coque" ? `<circle cx="24" cy="5" r="5" fill="${v.cabelo}"/>` : ""
        }${v.estiloCabelo === "longo" ? `<path d="M10 20 Q8 34 13 38 L16 24Z M38 20 Q40 34 35 38 L32 24Z" fill="${v.cabelo}"/>` : ""}`;
  return `<svg class="hosp-rosto" width="${tam}" height="${tam}" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#eef3fb"/>
    <path d="M8 46 Q8 34 24 34 Q40 34 40 46Z" fill="${v.roupa}" stroke="#d5ddec"/>
    <ellipse cx="24" cy="21" rx="12" ry="13" fill="${v.pele}"/>
    ${cabelo}
    <circle cx="19.5" cy="22" r="1.6" fill="#1d1a1a"/><circle cx="28.5" cy="22" r="1.6" fill="#1d1a1a"/>
    <path d="M20 28 Q24 31 28 28" stroke="#7a3b2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  </svg>`;
}

const ICONES = {
  mapa: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14",
  buscar: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4.3-4.3",
  treino: "M4 12h3l2-5 4 10 2-5h5",
  simulado: "M7 3h10v18H7zM10 7h4M10 11h4M10 15h2",
  erros: "M12 4 2 20h20L12 4Zm0 6v4m0 3v.5",
  revisao: "M4 12a8 8 0 1 0 3-6.2M4 4v4h4",
  ajustes: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm8 3-2-.6-.6-1.5 1-1.8-1.5-1.5-1.8 1-1.5-.6L13 4h-2l-.6 2-1.5.6-1.8-1-1.5 1.5 1 1.8-.6 1.5L4 12v2l2 .6.6 1.5-1 1.8 1.5 1.5 1.8-1 1.5.6.6 2h2l.6-2 1.5-.6 1.8 1 1.5-1.5-1-1.8.6-1.5 2-.6Z",
};
const icone = (n) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONES[n]}"/></svg>`;

const ESTILOS = `
.hosp{position:fixed;inset:0;z-index:1000;background:#cfe6f5;color:#13203a;font-family:var(--font-sans);
  overscroll-behavior:none;touch-action:none;-webkit-user-select:none;user-select:none;overflow:hidden}
.hosp [hidden]{display:none!important}
.hosp canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
.hosp button{font:inherit;cursor:pointer;color:inherit}
.hosp__abertura{position:absolute;left:0;right:0;bottom:0;padding:24px 20px calc(28px + env(safe-area-inset-bottom));
  display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;
  background:linear-gradient(to top,rgba(248,243,234,.97) 55%,rgba(248,243,234,0))}
.hosp__marca{display:flex;align-items:center;gap:12px}
.hosp__titulo{font-family:var(--font-display);font-weight:800;font-size:clamp(1.6rem,6vw,2.4rem);line-height:1.05;margin:0}
.hosp__titulo span{color:#2457d6;display:block}
.hosp__lema{margin:0;font-size:1.05rem;color:#4a5670;max-width:30ch}
.hosp__entrar{min-width:220px;min-height:56px;padding:0 32px;border:0;border-radius:999px;background:#2457d6;color:#fff!important;
  font-family:var(--font-display);font-weight:800;font-size:1.35rem;box-shadow:0 0 0 4px #e0a526,0 10px 24px rgba(36,87,214,.35)}
.hosp__voltar{background:none;border:0;color:#4a5670;text-decoration:underline;font-size:1rem;min-height:44px;padding:0 12px}
.hosp__topo{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:8px;
  padding:calc(10px + env(safe-area-inset-top)) 12px 10px;pointer-events:none}
.hosp__topo>*{pointer-events:auto}
.hosp__andar{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.94);border-radius:999px;padding:6px 14px 6px 8px;
  box-shadow:0 2px 10px rgba(19,32,58,.15);font-weight:700;font-size:1rem;border:0;min-height:48px;text-align:left;max-width:calc(100% - 70px)}
.hosp__andar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hosp__andar small{font-weight:400;color:#56637d}
.hosp__espaco{flex:1}
.hosp__btn{min-width:48px;min-height:48px;border-radius:999px;border:0;background:rgba(255,255,255,.94);color:#13203a;
  box-shadow:0 2px 10px rgba(19,32,58,.15);font-weight:700;font-size:1rem;padding:0 16px}
.hosp__barra{position:absolute;left:0;right:0;bottom:0;display:flex;gap:4px;justify-content:center;overflow-x:auto;
  padding:6px 8px calc(6px + env(safe-area-inset-bottom));background:rgba(255,255,255,.95);box-shadow:0 -4px 18px rgba(19,32,58,.12);
  scrollbar-width:none;touch-action:pan-x}
.hosp__barra button{flex:0 0 auto;min-width:58px;min-height:54px;border:0;background:none;border-radius:14px;display:flex;flex-direction:column;
  align-items:center;justify-content:center;gap:2px;font-size:.78rem;font-weight:700;color:#24324f;padding:2px 6px;position:relative}
.hosp__barra button:active{background:#e3ebfc}
.hosp__barra b{position:absolute;top:2px;right:6px;min-width:18px;height:18px;border-radius:9px;background:#e0392f;color:#fff;font-size:.7rem;
  display:flex;align-items:center;justify-content:center;padding:0 4px}
.hosp__conversar{position:absolute;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);
  display:flex;align-items:center;gap:10px;min-height:56px;border:0;border-radius:999px;background:#2457d6;color:#fff!important;
  padding:6px 22px 6px 8px;font-weight:800;font-size:1.05rem;box-shadow:0 0 0 3px #e0a526,0 8px 22px rgba(36,87,214,.35);max-width:calc(100% - 40px)}
.hosp__conversar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hosp--toque .hosp__conversar{bottom:calc(214px + env(safe-area-inset-bottom))}
.hosp__aviso{position:absolute;left:50%;top:calc(74px + env(safe-area-inset-top));transform:translate(-50%,-12px);opacity:0;
  transition:opacity .25s,transform .25s;background:#fff;border-radius:18px;padding:12px 20px;text-align:center;
  box-shadow:0 8px 24px rgba(19,32,58,.2);border-top:6px solid var(--cor,#2457d6);min-width:240px;max-width:calc(100% - 32px);pointer-events:none}
.hosp__aviso.is-visivel{opacity:1;transform:translate(-50%,0)}
.hosp__aviso strong{display:block;font-family:var(--font-display);font-size:1.3rem}
.hosp__aviso span{color:#56637d}
.hosp__aviso em{display:block;font-style:normal;font-size:.9rem;color:#56637d;margin-top:4px}
.hosp__dica{position:absolute;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);
  background:rgba(19,32,58,.78);color:#fff;border-radius:999px;padding:8px 16px;font-size:.95rem;white-space:nowrap;
  transition:opacity .6s;pointer-events:none}
.hosp__joy{position:absolute;left:calc(18px + env(safe-area-inset-left));bottom:calc(82px + env(safe-area-inset-bottom));
  width:118px;height:118px;border-radius:50%;background:rgba(255,255,255,.35);border:3px solid rgba(255,255,255,.85);
  box-shadow:0 4px 16px rgba(19,32,58,.18);touch-action:none}
.hosp__joy i{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;
  background:#2457d6;box-shadow:0 0 0 3px #e0a526;transition:transform .08s}
.hosp__carregando,.hosp__elevando{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  background:#f8f3ea;font-size:1.1rem;color:#4a5670;text-align:center;padding:24px}
.hosp__elevando{background:rgba(19,32,58,.88);color:#fff;font-family:var(--font-display);font-size:1.4rem;transition:opacity .3s}
.hosp__carregando .hosp__btn{background:#2457d6;color:#fff}
@media (min-width:900px){.hosp__abertura{padding-bottom:48px}}
.hosp__editor{position:absolute;left:0;right:0;bottom:0;max-height:58%;overflow:auto;touch-action:pan-y;
  background:rgba(255,255,255,.97);border-radius:22px 22px 0 0;box-shadow:0 -8px 30px rgba(19,32,58,.18);
  padding:18px 18px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}
.hosp__editor h2{margin:0;font-family:var(--font-display);font-size:1.4rem}
.hosp__editor label{font-weight:700;font-size:.95rem}
.hosp input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 14px;border-radius:12px;border:2px solid #d5ddec;margin-top:4px;-webkit-user-select:text;user-select:text;color:#13203a;background:#fff}
.hosp__linha{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.hosp__cor{width:44px;height:44px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #d5ddec;padding:0}
.hosp__cor[aria-pressed="true"]{box-shadow:0 0 0 3px #2457d6}
.hosp__chip{min-height:44px;padding:0 16px;border-radius:999px;border:2px solid #d5ddec;background:#fff;font-weight:700;color:#13203a}
.hosp__chip[aria-pressed="true"]{border-color:#2457d6;background:#e3ebfc}
.hosp__pronto,.hosp-primario{min-height:52px;border:0;border-radius:999px;background:#2457d6;color:#fff!important;font-family:var(--font-display);
  font-weight:800;font-size:1.15rem;box-shadow:0 0 0 3px #e0a526;padding:0 24px;width:100%;margin-top:8px}
.hosp-secundario{min-height:52px;border:2px solid #2457d6;border-radius:999px;background:#fff;color:#2457d6!important;font-weight:800;font-size:1.05rem;padding:0 18px;width:100%;margin-top:8px}
@media (min-width:900px){.hosp__editor{left:auto;right:24px;bottom:24px;top:90px;width:380px;max-height:none;border-radius:22px}}
@media (max-width:600px){.hosp__aviso{padding:10px 16px;min-width:0;width:max-content;max-width:calc(100% - 40px)}
  .hosp__aviso strong{font-size:1.1rem}.hosp__aviso span{font-size:.95rem}.hosp__aviso em{font-size:.82rem}}
/* painéis (conversa, missão, mapa...) */
.hosp-painel{position:absolute;left:0;right:0;bottom:0;max-height:82%;overflow:auto;touch-action:pan-y;-webkit-user-select:text;user-select:text;
  background:#fff;border-radius:22px 22px 0 0;box-shadow:0 -8px 30px rgba(19,32,58,.25);padding:16px 18px calc(20px + env(safe-area-inset-bottom));
  font-size:1.05rem;line-height:1.45}
@media (min-width:900px){.hosp-painel{left:auto;right:24px;top:84px;bottom:24px;width:440px;max-height:none;border-radius:22px}}
.hosp-painel h2{font-family:var(--font-display);font-size:1.35rem;margin:0 0 4px;padding-right:44px}
.hosp-painel h3{font-size:1rem;margin:16px 0 6px;color:#4a5670;text-transform:uppercase;letter-spacing:.04em}
.hosp-painel p{margin:6px 0}
.hosp-fechar{position:absolute;top:10px;right:10px;width:44px;height:44px;border-radius:50%;border:0;background:#eef2f8;font-size:1.1rem;z-index:2}
.hosp-pessoa{display:flex;align-items:center;gap:12px;margin-bottom:6px}
.hosp-pessoa h2{margin:0}
.hosp-pessoa small{color:#56637d;font-size:.95rem}
.hosp-fala{background:#f3f6fb;border-radius:4px 18px 18px 18px;padding:12px 14px;margin:8px 0 4px}
.hosp-lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.hosp-item{width:100%;display:flex;align-items:center;gap:10px;text-align:left;min-height:56px;border:2px solid #e3e8f2;border-radius:16px;background:#fff;padding:8px 12px}
.hosp-item:active{background:#f3f6fb}
.hosp-item div{flex:1;min-width:0}
.hosp-item strong{display:block;font-size:1rem}
.hosp-item small{display:block;color:#56637d;font-size:.88rem}
.hosp-item .hosp-mini{font-size:.95rem;color:#e0a526;white-space:nowrap}
.hosp-item.is-feito{opacity:.6}
.hosp-cor{width:12px;align-self:stretch;border-radius:6px;flex:0 0 12px}
.hosp-ajuda{color:#56637d;font-size:.95rem}
.hosp-fonte{color:#56637d;font-size:.85rem}
.hosp-missao__topo{display:flex;gap:10px;align-items:flex-start;margin-bottom:8px}
.hosp-missao__topo .hosp-fechar{position:static;flex:0 0 44px}
.hosp-missao__tema{font-family:var(--font-display);font-weight:800;font-size:1.15rem;margin:0}
.hosp-etapas{list-style:none;display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0;padding:0}
.hosp-etapas li{font-size:.8rem;font-weight:700;padding:4px 10px;border-radius:999px;background:#eef2f8;color:#56637d}
.hosp-etapas li.is-feita{background:#d8f2ea;color:#0d7a63}
.hosp-etapas li.is-atual{background:#2457d6;color:#fff}
.hosp-repescagem{background:#fff4dc;border-radius:10px;padding:6px 10px;font-weight:700;color:#8a5a00}
.hosp-cartao{background:#f8f3ea;border-radius:18px;padding:16px;border-left:6px solid #e0a526}
.hosp-cartao__secao{font-size:.85rem;color:#8a6a2a;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.hosp-cartao__texto{font-size:1.12rem;line-height:1.55}
.hosp-lacuna{display:inline-block;color:#2457d6;letter-spacing:-1px;font-weight:800}
.hosp-revelado{background:#fff1c2;border-radius:4px;padding:0 2px}
.hosp-sigla{border:0;background:none;padding:0;font:inherit;text-decoration:underline dotted #2457d6;text-underline-offset:3px;color:inherit}
.hosp-sigla.is-aberta::after{content:" (" attr(data-significado) ")";color:#2457d6;font-weight:400}
.hosp-pergunta{font-weight:700}
.hosp-frases{display:flex;flex-direction:column;gap:8px}
.hosp-frase{text-align:left;border:2px solid #e3e8f2;border-radius:16px;background:#fff;padding:12px;font-size:1.02rem;line-height:1.45}
.hosp-frase.is-errada,.hosp-alt.is-errada{border-color:#e0392f;background:#fdecea}
.hosp-alt.is-certa{border-color:#14a08f;background:#e2f6f1}
.hosp-alt.is-marcada{border-color:#2457d6;background:#e3ebfc}
.hosp-origem{display:inline-block;font-size:.82rem;font-weight:700;border-radius:999px;padding:3px 10px;margin:0 0 6px}
.hosp-origem--real{background:#e2f6f1;color:#0d7a63}
.hosp-origem--banco{background:#eef2f8;color:#4a5670}
.hosp-origem--criada{background:#fff4dc;color:#8a5a00}
.hosp-enunciado{white-space:normal}
.hosp-alts{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.hosp-alt{display:flex;gap:10px;align-items:flex-start;text-align:left;border:2px solid #e3e8f2;border-radius:14px;background:#fff;padding:10px 12px;min-height:48px;line-height:1.4}
.hosp-alt b{flex:0 0 26px;height:26px;border-radius:50%;background:#eef2f8;display:flex;align-items:center;justify-content:center;font-size:.9rem}
.hosp-porque{margin-top:12px;background:#f3f6fb;border-radius:16px;padding:12px 14px}
.hosp-porque p{white-space:normal}
.hosp-duplo{display:flex;gap:10px}
.hosp-fim{text-align:center}
.hosp-estrelas{font-size:3rem;color:#e0a526;letter-spacing:6px;margin:8px 0}
.hosp-estrelas span{color:#dfe4ec}
.hosp-progresso{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;margin:10px 0}
.hosp-progresso div{background:#f3f6fb;border-radius:14px;padding:8px 4px}
.hosp-progresso strong{display:block;font-size:1.3rem;font-family:var(--font-display)}
.hosp-progresso small{font-size:.78rem;color:#56637d}
.hosp-alternar{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:56px;border-bottom:1px solid #eef2f8}
.hosp-alternar button{min-width:84px;min-height:44px;border-radius:999px;border:2px solid #d5ddec;background:#fff;font-weight:800}
.hosp-alternar button[aria-pressed="true"]{background:#14a08f;border-color:#14a08f;color:#fff}
.hosp-confete{position:absolute;inset:0;pointer-events:none}
`;

function instalarEstilos() {
  if (document.getElementById("hosp-estilos")) return;
  const s = document.createElement("style");
  s.id = "hosp-estilos";
  s.textContent = ESTILOS;
  document.head.appendChild(s);
}

async function esperarFontes() {
  if (!document.fonts?.load) return;
  const fontes = Promise.all([
    document.fonts.load("800 64px 'Bricolage Grotesque'"),
    document.fonts.load("700 36px 'Atkinson Hyperlegible'"),
  ]).catch(() => {});
  await Promise.race([fontes, new Promise((r) => setTimeout(r, 1500))]);
}

function sair() {
  window.location.hash = "#/residencia/minha-preparacao";
}

const salaPorCodigo = new Map(SALAS.map((s) => [s.codigo, s]));
const andarDe = (codigoSala) => ANDARES.find((a) => a.salas.some((s) => s.codigo === codigoSala));

export async function renderHospital(container) {
  instalarEstilos();
  const toqueGrosso = window.matchMedia?.("(pointer: coarse)").matches;
  const salvo = lerSalvo();
  const jaEntrou = Number.isFinite(salvo.x) || Boolean(salvo.andar && salvo.andar !== ANDARES[0].codigo);

  container.innerHTML = `
    <div class="hosp${toqueGrosso ? " hosp--toque" : ""}" role="application" aria-label="Hospital-Escola MedConduta em 3D">
      <canvas tabindex="0" aria-label="Hospital em 3D: toque no chão ou use as setas para andar"></canvas>
      <div class="hosp__abertura" hidden>
        <div class="hosp__marca">${simboloSVG(54)}
          <h1 class="hosp__titulo">Hospital-Escola <span>MedConduta</span></h1>
        </div>
        <p class="hosp__lema">A prática médica do dia a dia, sala por sala.</p>
        <button class="hosp__entrar" type="button">${jaEntrou ? "Continuar" : "Entrar"}</button>
        <button class="hosp__voltar" type="button">Voltar à plataforma</button>
      </div>
      <div class="hosp__hud" hidden>
        <div class="hosp__topo">
          <button class="hosp__andar" type="button" data-acao="elevador" aria-label="Andar atual. Tocar abre o elevador">${simboloSVG(26)} <span></span></button>
          <div class="hosp__espaco"></div>
          <button class="hosp__btn" type="button" data-acao="sair" aria-label="Sair do hospital">✕</button>
        </div>
        <div class="hosp__aviso" aria-live="polite"></div>
        ${toqueGrosso ? '<div class="hosp__joy" aria-hidden="true"><i></i></div>' : ""}
        <div class="hosp__dica">${toqueGrosso ? "Toque no chão ou numa pessoa" : "Use as setas ou clique no chão ou numa pessoa"}</div>
        <button class="hosp__conversar" type="button" hidden></button>
        <nav class="hosp__barra" aria-label="Menu do hospital">
          <button type="button" data-painel="mapa">${icone("mapa")}Mapa</button>
          <button type="button" data-painel="buscar">${icone("buscar")}Buscar</button>
          <button type="button" data-painel="treino">${icone("treino")}Treino</button>
          <button type="button" data-painel="simulado">${icone("simulado")}Simulado</button>
          <button type="button" data-painel="erros">${icone("erros")}Erros</button>
          <button type="button" data-painel="revisao">${icone("revisao")}Revisão</button>
          <button type="button" data-painel="ajustes">${icone("ajustes")}Ajustes</button>
        </nav>
      </div>
      <section class="hosp-painel" hidden aria-live="polite"></section>
      <form class="hosp__editor" hidden>
        <h2>Seu personagem</h2>
        <div><label for="hosp-nome">Como quer ser chamado?</label><input id="hosp-nome" maxlength="24" autocomplete="off" placeholder="Seu nome"></div>
        <div><label>Pele</label><div class="hosp__linha" data-campo="pele"></div></div>
        <div><label>Cabelo</label><div class="hosp__linha" data-campo="estiloCabelo"></div></div>
        <div><label>Cor do cabelo</label><div class="hosp__linha" data-campo="cabelo"></div></div>
        <div><label>Roupa</label><div class="hosp__linha" data-campo="roupa"></div></div>
        <div><label>Altura</label><div class="hosp__linha" data-campo="altura"></div></div>
        <button class="hosp__pronto" type="submit">Pronto</button>
      </form>
      <div class="hosp__elevando" hidden></div>
      <div class="hosp__carregando"><div>${simboloSVG(64)}</div><div>Abrindo o hospital…</div></div>
    </div>`;

  const raiz = container.querySelector(".hosp");
  const abertura = raiz.querySelector(".hosp__abertura");
  const hud = raiz.querySelector(".hosp__hud");
  const carregando = raiz.querySelector(".hosp__carregando");
  const elevando = raiz.querySelector(".hosp__elevando");
  const aviso = raiz.querySelector(".hosp__aviso");
  const dica = raiz.querySelector(".hosp__dica");
  const painel = raiz.querySelector(".hosp-painel");
  const btnConversar = raiz.querySelector(".hosp__conversar");
  const rotuloAndar = raiz.querySelector(".hosp__andar span");

  // trava a rolagem da página por trás do jogo enquanto a aba estiver aberta
  const overflowAntes = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  let jogo = null;
  let timerAmbiente = 0;
  function aoSairDaRota() {
    if (raiz.isConnected) return;
    document.documentElement.style.overflow = overflowAntes;
    window.removeEventListener("hashchange", aoSairDaRota);
    clearInterval(timerAmbiente);
    jogo?.destruir();
  }
  window.addEventListener("hashchange", aoSairDaRota);

  let criarJogo, C, P, Missao, sons;
  try {
    [{ criarJogo }, C, P, Missao, sons] = await Promise.all([
      import("../hospital/jogo.js"),
      import("../hospital/conteudo.js"),
      import("../hospital/progresso.js"),
      import("../hospital/missao.js"),
      import("../hospital/sons.js"),
      esperarFontes(),
    ]);
  } catch {
    carregando.innerHTML = `<div>${simboloSVG(64)}</div>
      <p>Não consegui abrir o hospital agora. Ele precisa de internet na primeira vez.</p>
      <button class="hosp__btn" type="button">Voltar</button>`;
    carregando.querySelector("button").addEventListener("click", sair);
    return;
  }
  if (!raiz.isConnected) return;
  const { som } = sons;
  sons.ligarSons(P.ajustes().sons !== false);

  let leve = Boolean(salvo.leve);
  let timerAviso = 0;
  let salaAtual = null;
  let pendente = null; // ação a fazer quando chegar perto de alguém ({codigo, tema})
  let depoisDeCriar = null;

  // ---------- Avisos ----------
  function mostrarSala(sala) {
    salaAtual = sala;
    clearTimeout(timerAviso);
    if (!sala) {
      aviso.classList.remove("is-visivel");
      return;
    }
    const dados = salaPorCodigo.get(sala.codigo);
    aviso.style.setProperty("--cor", sala.cor);
    aviso.innerHTML = `<strong>${escapar(sala.area)}</strong><span>${escapar(sala.local)}</span><em>Converse com ${escapar(
      dados?.responsavel?.nome || "a equipe"
    )} para estudar os temas.</em>`;
    aviso.classList.add("is-visivel");
    timerAviso = setTimeout(() => aviso.classList.remove("is-visivel"), 4500);
  }
  function avisar(texto, cor = "#2457d6") {
    clearTimeout(timerAviso);
    aviso.style.setProperty("--cor", cor);
    aviso.innerHTML = `<span>${escapar(texto)}</span>`;
    aviso.classList.add("is-visivel");
    timerAviso = setTimeout(() => aviso.classList.remove("is-visivel"), 3500);
  }
  // bip suave de monitor na UTI e nas salas vermelhas (Camada 7)
  timerAmbiente = setInterval(() => {
    if (salaAtual && /uti|vermelha|cirurgia|anestesio/.test(salaAtual.codigo) && painel.hidden) som.monitor();
  }, 1600);

  // ---------- Painéis ----------
  let painelAberto = null;
  function abrirPainel(nome, html) {
    painelAberto = nome;
    painel.hidden = false;
    painel.innerHTML = `<button type="button" class="hosp-fechar" data-fechar-painel aria-label="Fechar">✕</button>${html}`;
    painel.scrollTop = 0;
    btnConversar.hidden = true;
    hud.querySelector(".hosp__barra").style.visibility = "hidden";
    hud.querySelectorAll(".hosp__joy, .hosp__dica").forEach((el) => (el.style.visibility = "hidden"));
    jogo?.pausar(true);
    return painel;
  }
  function fecharPainel() {
    painelAberto = null;
    painel.hidden = true;
    painel.innerHTML = "";
    hud.querySelector(".hosp__barra").style.visibility = "";
    hud.querySelectorAll(".hosp__joy, .hosp__dica").forEach((el) => (el.style.visibility = ""));
    jogo?.pausar(false);
    atualizarConversar(jogo?.perto);
    atualizarContadores();
    raiz.querySelector("canvas").focus({ preventScroll: true });
  }
  painel.addEventListener("click", (e) => {
    if (e.target.closest("[data-fechar-painel]")) fecharPainel();
  });

  function atualizarContadores() {
    const r = P.resumoProgresso();
    const marca = (nome, n) => {
      const b = hud.querySelector(`[data-painel="${nome}"]`);
      b.querySelector("b")?.remove();
      if (n > 0) b.insertAdjacentHTML("beforeend", `<b>${n > 99 ? "99+" : n}</b>`);
    };
    marca("revisao", r.vencidos);
    marca("erros", r.erros);
  }

  // ---------- Pessoas e conversas ----------
  function atualizarConversar(pessoa) {
    if (!pessoa || painelAberto) {
      btnConversar.hidden = true;
      return;
    }
    btnConversar.hidden = false;
    btnConversar.innerHTML = `${rosto(pessoa.visual, 40)}<span>Conversar com ${escapar(pessoa.nome)}</span>`;
    btnConversar.onclick = () => conversar(pessoa);
  }

  async function conversar(pessoa) {
    if (pendente && pendente.codigo === pessoa.codigo) {
      const p = pendente;
      pendente = null;
      if (p.tema) return abrirMissaoTema(p.sala, p.tema);
    }
    som.toque();
    jogo?.reagir(pessoa.codigo, "acenar");
    const cab = (fala) => `
      <div class="hosp-pessoa">${rosto(pessoa.visual, 56)}<div><h2>${escapar(pessoa.nome)}</h2><small>${escapar(pessoa.profissao)}</small></div></div>
      <p class="hosp-fala">${escapar(fala)}</p>`;
    if (pessoa.papel === "mentora") return painelMentora(pessoa, cab);
    const sala = salaPorCodigo.get(pessoa.sala);
    if (pessoa.papel === "responsavel") {
      const el = abrirPainel("conversa", `${cab(sala.responsavel.falas.oi)}<div data-corpo><p class="hosp-ajuda">Carregando os temas da sala…</p></div>`);
      let pacote;
      try {
        pacote = await C.carregarSala(sala.codigo);
      } catch {
        el.querySelector("[data-corpo]").innerHTML = `<p>Não consegui baixar os temas desta sala. Confira a internet e tente de novo.</p>`;
        return;
      }
      if (painelAberto !== "conversa") return;
      const prog = P.ler().temas;
      const hojeS = P.hoje();
      el.querySelector("[data-corpo]").innerHTML = `
        <button type="button" class="hosp-secundario" data-treino>Treino rápido da sala (5 questões)</button>
        <h3>Temas de ${escapar(sala.area)} (${pacote.temas.length})</h3>
        <ul class="hosp-lista">${pacote.temas
          .map((t) => {
            const p = prog[t.id];
            const status = !p ? (t.prioridade === 0 ? "Cai muito na prova" : "Novo") : p.proxima <= hojeS ? "Revisão de hoje" : `Volta em ${P.diasEntre(hojeS, p.proxima)} dia(s)`;
            return `<li><button type="button" class="hosp-item" data-tema="${t.id}"><span class="hosp-cor" style="background:${sala.cor}"></span>
              <div><strong>${escapar(t.titulo)}</strong><small>${status} · ${t.questoes.length} questões</small></div>
              <span class="hosp-mini">${p ? "★".repeat(p.estrelas) : ""}</span></button></li>`;
          })
          .join("")}</ul>`;
      el.querySelector("[data-treino]").addEventListener("click", () => treinoDaSala(sala.codigo, 5));
      el.querySelector(".hosp-lista").addEventListener("click", (e) => {
        const b = e.target.closest("[data-tema]");
        if (b) abrirMissaoTema(sala.codigo, b.dataset.tema);
      });
    } else {
      // colega: dica curta tirada dos flashcards da sala
      const el = abrirPainel("conversa", `${cab("Quer uma dica rápida?")}<div data-corpo></div>`);
      let pacote;
      try {
        pacote = await C.carregarSala(sala.codigo);
      } catch {
        el.querySelector("[data-corpo]").innerHTML = `<p>Não consegui baixar as dicas agora.</p>`;
        return;
      }
      const dicas = pacote.temas.flatMap((t) => t.flash.map((f) => ({ ...f, tema: t.titulo })));
      const mostrar = () => {
        if (painelAberto !== "conversa") return;
        const d = dicas[Math.floor(Math.random() * dicas.length)];
        el.querySelector(".hosp-fala").textContent = `${d.frente} ${d.verso}`;
        el.querySelector("[data-corpo]").innerHTML = `<p class="hosp-fonte">Dica dos flashcards da plataforma · ${escapar(d.tema)}</p>
          <button type="button" class="hosp-secundario" data-outra>Outra dica</button>`;
        el.querySelector("[data-outra]").addEventListener("click", mostrar);
      };
      if (dicas.length) mostrar();
      else el.querySelector("[data-corpo]").innerHTML = `<p>Por enquanto não tenho dica desta sala.</p>`;
    }
  }

  async function painelMentora(pessoa, cab) {
    const r = P.resumoProgresso();
    const nome = lerSalvo().nome;
    const fala = r.estudados ? MENTORA.falas.oi[1] : MENTORA.falas.oi[0];
    const el = abrirPainel(
      "mentora",
      `${cab((nome ? `Oi, ${nome}! ` : "") + fala)}
      <div class="hosp-progresso">
        <div><strong>${r.estudados}</strong><small>temas</small></div>
        <div><strong>${r.estrelas}</strong><small>estrelas</small></div>
        <div><strong>${r.vencidos}</strong><small>revisões</small></div>
        <div><strong>${r.erros}</strong><small>erros</small></div>
      </div>
      <h3>Plano de hoje</h3><div data-plano><p class="hosp-ajuda">Montando o plano…</p></div>`
    );
    let indice;
    try {
      indice = await C.carregarIndice();
    } catch {
      el.querySelector("[data-plano]").innerHTML = "<p>Não consegui montar o plano sem internet.</p>";
      return;
    }
    if (painelAberto !== "mentora") return;
    const plano = P.planoDoDia(indice);
    const prox = plano.paradas.find((p) => !p.feito);
    el.querySelector("[data-plano]").innerHTML = `
      <ol class="hosp-lista">${plano.paradas
        .map((p, k) => {
          const s = salaPorCodigo.get(p.sala);
          return `<li><button type="button" class="hosp-item ${p.feito ? "is-feito" : ""}" data-k="${k}"><span class="hosp-cor" style="background:${s.cor}"></span>
            <div><strong>${k + 1}. ${escapar(p.titulo)}</strong><small>${escapar(p.motivo)} · ${escapar(s.area)} · ${escapar(andarDe(p.sala).nome)}</small></div>
            <span class="hosp-mini">${p.feito ? "✓" : ""}</span></button></li>`;
        })
        .join("")}</ol>
      ${prox ? `<button type="button" class="hosp-primario" data-prox>Próximo passo: ${escapar(prox.titulo)}</button>` : "<p><b>Plano de hoje concluído!</b> Volte amanhã para as revisões.</p>"}
      <p class="hosp-fonte">O plano mistura revisões vencidas, o que você errou, seus pontos fracos e temas novos que mais caem.</p>`;
    el.querySelector("[data-prox]")?.addEventListener("click", () => irParaTema(prox.sala, prox.temaId));
    el.querySelector("[data-plano] .hosp-lista").addEventListener("click", (e) => {
      const b = e.target.closest("[data-k]");
      if (!b) return;
      const p = plano.paradas[Number(b.dataset.k)];
      irParaTema(p.sala, p.temaId);
    });
  }

  // ---------- Missões ----------
  async function abrirMissaoTema(codigoSala, temaId) {
    const sala = salaPorCodigo.get(codigoSala);
    const el = abrirPainel("missao", `<p class="hosp-ajuda">Preparando a missão…</p>`);
    let tema;
    try {
      tema = await C.carregarTema(codigoSala, temaId);
    } catch {
      el.innerHTML = `<button type="button" class="hosp-fechar" data-fechar-painel>✕</button><p>Não consegui baixar este tema. Confira a internet.</p>`;
      return;
    }
    if (painelAberto !== "missao") return;
    const area = document.createElement("div");
    el.innerHTML = "";
    el.appendChild(area);
    Missao.abrirMissao(area, {
      tema,
      sala: codigoSala,
      responsavel: sala.responsavel,
      aoReagir: (tipo) => {
        jogo?.reagir(codigoSala, tipo);
        if (tipo === "festa") comemorar();
      },
      aoFechar: fecharPainel,
      aoFim: () => fecharPainel(),
    });
  }

  /** Vai até a sala (trocando de andar se preciso) e abre a missão do tema com o responsável. */
  function irParaTema(codigoSala, temaId) {
    const andar = andarDe(codigoSala);
    fecharPainel();
    pendente = { codigo: `${codigoSala}:responsavel`, sala: codigoSala, tema: temaId };
    const ir = () => jogo.conversarCom(pendente.codigo);
    if (andar.codigo !== jogo.andar) trocarAndar(andar.codigo, ir);
    else ir();
  }
  function irParaSala(codigoSala) {
    const andar = andarDe(codigoSala);
    fecharPainel();
    const ir = () => jogo.conversarCom(`${codigoSala}:responsavel`);
    if (andar.codigo !== jogo.andar) trocarAndar(andar.codigo, ir);
    else ir();
  }

  // ---------- Questões soltas: treino, simulado e erros ----------
  function sequenciaQuestoes(titulo, itens, { prova = false } = {}) {
    // itens: [{q, sala, temaId}]
    let k = 0;
    let acertos = 0;
    const respostas = [];
    const el = abrirPainel("questoes", `<div data-q></div>`);
    const area = el.querySelector("[data-q]");
    const fim = () => {
      const estrelas = Missao.estrelasPorNota(acertos, itens.length);
      if (estrelas === 3) {
        som.festa();
        comemorar();
        jogo?.reagir(itens[0]?.sala, "festa");
      }
      area.innerHTML = `<div class="hosp-fim"><h2>${escapar(titulo)}</h2>
        <p class="hosp-estrelas">${"★".repeat(estrelas)}<span>${"★".repeat(3 - estrelas)}</span></p>
        <p><b>${acertos} de ${itens.length}</b> certas.</p>
        ${
          prova
            ? `<h3>Correção</h3><ul class="hosp-lista" style="text-align:left">${respostas
                .map(
                  (r, n) => `<li><details class="hosp-item" style="display:block"><summary><b>${n + 1}.</b> ${r.acertou ? "✓ certa" : "✗ errada"} · ${escapar(
                    r.item.q.enunciado.slice(0, 70)
                  )}…</summary><p><b>Resposta: ${"ABCDE"[r.item.q.gabarito]}</b> (você marcou ${"ABCDE"[r.marcada]})</p><p>${escapar(r.item.q.comentario).replace(/\n/g, "<br>")}</p></details></li>`
                )
                .join("")}</ul>`
            : ""
        }
        <button type="button" class="hosp-primario" data-fechar-painel>Voltar ao hospital</button></div>`;
    };
    const proxima = () => {
      if (k >= itens.length) return fim();
      const item = itens[k];
      const s = salaPorCodigo.get(item.sala);
      area.innerHTML = `<p class="hosp-missao__tema">${escapar(titulo)} · ${k + 1} de ${itens.length}</p>
        <p class="hosp-fonte">${escapar(s.area)}</p><div class="hosp-questao"></div>`;
      el.scrollTop = 0;
      Missao.desenharQuestao(area.querySelector(".hosp-questao"), item.q, {
        modoProva: prova,
        aoResponder: (acertou, marcada) => {
          if (acertou) acertos += 1;
          respostas.push({ item, acertou, marcada });
          P.registrarQuestao({ id: item.q.id, temaId: item.temaId, sala: item.sala }, acertou);
          if (!prova) jogo?.reagir(item.sala, acertou ? "acerto" : "erro");
          if (prova) {
            k += 1;
            setTimeout(proxima, 250);
          }
        },
        aoContinuar: prova
          ? null
          : () => {
              k += 1;
              proxima();
            },
      });
    };
    if (!itens.length) {
      area.innerHTML = `<p>Não há questões para mostrar agora.</p>`;
      return;
    }
    proxima();
  }

  async function questoesDasSalas(codigos, quantas) {
    const pacotes = await Promise.all(codigos.map((c) => C.carregarSala(c)));
    const todas = pacotes.flatMap((p) => p.temas.flatMap((t) => t.questoes.map((q) => ({ q, sala: p.sala, temaId: t.id }))));
    return C.embaralhar(todas).slice(0, quantas);
  }

  async function treinoDaSala(codigo, quantas = 5) {
    abrirPainel("questoes", `<p class="hosp-ajuda">Separando as questões…</p>`);
    try {
      const itens = await questoesDasSalas([codigo], quantas);
      sequenciaQuestoes(`Treino · ${salaPorCodigo.get(codigo).area}`, itens);
    } catch {
      abrirPainel("questoes", `<p>Não consegui baixar as questões. Confira a internet.</p>`);
    }
  }

  // ---------- Painéis do menu ----------
  const listaSalasHTML = (rotulo) =>
    ANDARES.map(
      (a) => `<h3>${escapar(a.nome)} · ${escapar(a.subtitulo)}</h3><ul class="hosp-lista">${a.salas
        .map(
          (s) => `<li><button type="button" class="hosp-item" data-sala="${s.codigo}">${rosto(s.responsavel.visual, 44)}
            <div><strong>${escapar(s.area)}</strong><small>${escapar(s.responsavel.nome)} · ${escapar(s.local)}</small></div>
            <span class="hosp-mini">${rotulo}</span></button></li>`
        )
        .join("")}</ul>`
    ).join("");

  const PAINEIS = {
    mapa() {
      const el = abrirPainel("mapa", `<h2>Mapa do hospital</h2><p class="hosp-ajuda">Toque numa sala para ir até lá.</p>${listaSalasHTML("Ir")}`);
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-sala]");
        if (b) irParaSala(b.dataset.sala);
      });
    },
    async buscar() {
      const el = abrirPainel(
        "buscar",
        `<h2>Buscar tema</h2><input type="search" placeholder="Ex.: dengue, pré-eclâmpsia, ATLS" aria-label="Buscar tema" data-busca><ul class="hosp-lista" data-res style="margin-top:10px"></ul>`
      );
      const input = el.querySelector("[data-busca]");
      const res = el.querySelector("[data-res]");
      let indice = [];
      try {
        indice = await C.carregarIndice();
      } catch {
        res.innerHTML = "<li>Sem internet para buscar agora.</li>";
      }
      const filtrar = () => {
        const termo = normalizar(input.value.trim());
        if (termo.length < 2) {
          res.innerHTML = `<li class="hosp-ajuda">Digite pelo menos 2 letras. São ${indice.length} temas em ${SALAS.length} salas.</li>`;
          return;
        }
        const achados = indice.filter((t) => normalizar(t.titulo + " " + t.categoria).includes(termo)).slice(0, 30);
        res.innerHTML = achados.length
          ? achados
              .map((t) => {
                const s = salaPorCodigo.get(t.sala);
                return `<li><button type="button" class="hosp-item" data-tema="${t.id}" data-sala="${t.sala}"><span class="hosp-cor" style="background:${s.cor}"></span>
                <div><strong>${escapar(t.titulo)}</strong><small>${escapar(s.area)} · ${escapar(andarDe(t.sala).nome)}</small></div></button></li>`;
              })
              .join("")
          : `<li class="hosp-ajuda">Nada encontrado.</li>`;
      };
      input.addEventListener("input", filtrar);
      res.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tema]");
        if (b) irParaTema(b.dataset.sala, b.dataset.tema);
      });
      filtrar();
      input.focus();
    },
    treino() {
      const el = abrirPainel("treino", `<h2>Treino</h2><p class="hosp-ajuda">10 questões comentadas de uma sala, com a resposta na hora.</p>${listaSalasHTML("10")}`);
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-sala]");
        if (b) treinoDaSala(b.dataset.sala, 10);
      });
    },
    simulado() {
      const atual = ANDARES.find((a) => a.codigo === jogo.andar);
      const el = abrirPainel(
        "simulado",
        `<h2>Simulado</h2><p class="hosp-ajuda">Você responde tudo e só vê a correção no fim, como na prova.</p>
        <ul class="hosp-lista">
          <li><button type="button" class="hosp-item" data-tipo="andar"><div><strong>Simulado do andar (10 questões)</strong><small>${escapar(atual.salas.map((s) => s.area).join(" e "))}</small></div></button></li>
          <li><button type="button" class="hosp-item" data-tipo="geral"><div><strong>Simulado geral (20 questões)</strong><small>Questões de 6 salas sorteadas</small></div></button></li>
        </ul>`
      );
      el.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-tipo]");
        if (!b) return;
        const geral = b.dataset.tipo === "geral";
        const codigos = geral ? C.embaralhar(SALAS.map((s) => s.codigo)).slice(0, 6) : atual.salas.map((s) => s.codigo);
        abrirPainel("questoes", `<p class="hosp-ajuda">Montando o simulado…</p>`);
        try {
          sequenciaQuestoes(geral ? "Simulado geral" : `Simulado · ${atual.nome}`, await questoesDasSalas(codigos, geral ? 20 : 10), { prova: true });
        } catch {
          abrirPainel("questoes", `<p>Não consegui baixar as questões. Confira a internet.</p>`);
        }
      });
    },
    async erros() {
      const erros = P.listaErros();
      const el = abrirPainel(
        "erros",
        `<h2>Meus erros</h2>${
          erros.length
            ? `<p class="hosp-ajuda">${erros.length} questão(ões) erradas no hospital. Quando você acerta, ela sai da lista.</p>
               <button type="button" class="hosp-primario" data-refazer>Refazer as erradas</button><div data-lista><p class="hosp-ajuda">Carregando…</p></div>`
            : "<p>Nenhuma questão errada por aqui. Continue assim!</p>"
        }`
      );
      if (!erros.length) return;
      const porSala = {};
      erros.forEach((e) => (porSala[e.sala] ||= []).push(e));
      let itens = [];
      try {
        const pacotes = await Promise.all(Object.keys(porSala).map((c) => C.carregarSala(c)));
        const mapa = new Map();
        pacotes.forEach((p) => p.temas.forEach((t) => t.questoes.forEach((q) => mapa.set(q.id, { q, sala: p.sala, temaId: t.id, tema: t.titulo }))));
        itens = erros.map((e) => mapa.get(e.id)).filter(Boolean);
      } catch {
        el.querySelector("[data-lista]").innerHTML = "<p>Sem internet para abrir as questões agora.</p>";
        return;
      }
      if (painelAberto !== "erros") return;
      el.querySelector("[data-lista]").innerHTML = `<ul class="hosp-lista" style="margin-top:10px">${itens
        .map((it) => `<li class="hosp-item"><div><strong>${escapar(it.tema)}</strong><small>${escapar(it.q.enunciado.slice(0, 90))}…</small></div></li>`)
        .join("")}</ul>`;
      el.querySelector("[data-refazer]").addEventListener("click", () => sequenciaQuestoes("Refazendo os erros", C.embaralhar(itens)));
    },
    async revisao() {
      const vencidos = P.temasVencidos();
      const proximos = Object.entries(P.ler().temas)
        .filter(([, t]) => t.proxima > P.hoje())
        .sort((a, b) => (a[1].proxima < b[1].proxima ? -1 : 1))
        .slice(0, 8);
      let indice = [];
      try {
        indice = await C.carregarIndice();
      } catch {
        /* sem índice mostra só o código */
      }
      const titulo = (id) => indice.find((t) => t.id === id)?.titulo || id;
      const item = (id, t, txt) => {
        const s = salaPorCodigo.get(t.sala);
        return `<li><button type="button" class="hosp-item" data-tema="${id}" data-sala="${t.sala}"><span class="hosp-cor" style="background:${s?.cor}"></span>
          <div><strong>${escapar(titulo(id))}</strong><small>${txt} · ${escapar(s?.area)}</small></div><span class="hosp-mini">${"★".repeat(t.estrelas || 0)}</span></button></li>`;
      };
      const el = abrirPainel(
        "revisao",
        `<h2>Revisão</h2><p class="hosp-ajuda">Cada tema volta em 1, 7, 30 e 60 dias. Se errar, volta no dia seguinte.</p>
        <h3>Para hoje (${vencidos.length})</h3>
        ${vencidos.length ? `<ul class="hosp-lista">${vencidos.map((t) => item(t.id, t, "Vencido")).join("")}</ul>` : "<p>Nada vencido hoje.</p>"}
        ${
          proximos.length
            ? `<h3>Próximas</h3><ul class="hosp-lista">${proximos
                .map(([id, t]) => {
                  const [a, m, d] = t.proxima.split("-");
                  return item(id, t, `Dia ${d}/${m}`);
                })
                .join("")}</ul>`
            : ""
        }`
      );
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tema]");
        if (b) irParaTema(b.dataset.sala, b.dataset.tema);
      });
    },
    ajustes() {
      const a = P.ajustes();
      const el = abrirPainel(
        "ajustes",
        `<h2>Ajustes</h2>
        <div class="hosp-alternar"><span>Sons leves</span><button type="button" data-aj="sons" aria-pressed="${a.sons !== false}">${a.sons !== false ? "Ligado" : "Desligado"}</button></div>
        <div class="hosp-alternar"><span>Modo Leve<br><small class="hosp-ajuda">menos efeitos e pessoas, para celular mais simples</small></span><button type="button" data-aj="leve" aria-pressed="${leve}">${leve ? "Ligado" : "Desligado"}</button></div>
        <button type="button" class="hosp-secundario" data-aj="personagem">Mudar meu personagem</button>
        <h3>Meu progresso</h3>
        <p class="hosp-ajuda">${
          P.gravacaoFalhou
            ? "<b>Atenção:</b> este navegador não está deixando guardar o progresso. Salve em arquivo para não perder."
            : "Seu progresso fica guardado neste aparelho. Para levar a outro aparelho, salve em arquivo."
        } Ele é separado das suas respostas e estatísticas da plataforma.</p>
        <button type="button" class="hosp-secundario" data-aj="exportar">Salvar progresso em arquivo</button>
        <label class="hosp-secundario" style="display:flex;align-items:center;justify-content:center;cursor:pointer">Carregar progresso de arquivo<input type="file" accept=".json,application/json" data-aj="importar" hidden></label>
        <p class="hosp-fonte">Conteúdo: resumos, flashcards e questões da plataforma. "Prova real" só aparece quando a instituição e o ano da questão estão no banco; as criadas pela plataforma dizem isso.</p>`
      );
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-aj]");
        if (!b) return;
        if (b.dataset.aj === "sons") {
          const v = !(P.ajustes().sons !== false);
          P.mudarAjuste("sons", v);
          sons.ligarSons(v);
          b.setAttribute("aria-pressed", String(v));
          b.textContent = v ? "Ligado" : "Desligado";
          som.toque();
        } else if (b.dataset.aj === "leve") {
          leve = !leve;
          gravar({ leve });
          fecharPainel();
          reiniciar();
        } else if (b.dataset.aj === "personagem") {
          fecharPainel();
          abrirEditor();
        } else if (b.dataset.aj === "exportar") {
          const blob = new Blob([P.exportar({ jogo: lerSalvo() })], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `hospital-medconduta-${P.hoje()}.json`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        }
      });
      el.querySelector('[data-aj="importar"]').addEventListener("change", async (e) => {
        const arq = e.target.files?.[0];
        if (!arq) return;
        try {
          const dados = P.importar(await arq.text());
          if (dados.jogo) gravar({ visual: dados.jogo.visual, nome: dados.jogo.nome });
          avisar("Progresso carregado!", "#14a08f");
          fecharPainel();
        } catch (err) {
          avisar(err.message || "Não consegui ler esse arquivo.", "#e0392f");
        }
      });
    },
  };
  hud.querySelector(".hosp__barra").addEventListener("click", (e) => {
    const b = e.target.closest("[data-painel]");
    if (!b) return;
    som.toque();
    if (painelAberto === b.dataset.painel) fecharPainel();
    else PAINEIS[b.dataset.painel]();
  });

  // ---------- Elevador e troca de andar ----------
  function painelElevador() {
    som.elevador();
    const el = abrirPainel(
      "elevador",
      `<h2>Elevador</h2><p class="hosp-ajuda">Para qual andar?</p><ul class="hosp-lista">${[...ANDARES]
        .reverse()
        .map(
          (a) => `<li><button type="button" class="hosp-item" data-andar="${a.codigo}" ${a.codigo === jogo.andar ? 'aria-current="true"' : ""}>
          <span class="hosp-cor" style="background:${a.detalhe}"></span><div><strong>${escapar(a.nome)}${a.codigo === jogo.andar ? " · você está aqui" : ""}</strong>
          <small>${escapar(a.salas.map((s) => s.area).join(" · "))}</small></div></button></li>`
        )
        .join("")}</ul>`
    );
    el.querySelector(".hosp-lista").addEventListener("click", (e) => {
      const b = e.target.closest("[data-andar]");
      if (!b) return;
      if (b.dataset.andar === jogo.andar) return fecharPainel();
      fecharPainel();
      trocarAndar(b.dataset.andar);
    });
  }

  function trocarAndar(codigo, depois) {
    const a = ANDARES.find((x) => x.codigo === codigo);
    elevando.hidden = false;
    elevando.textContent = `Elevador · indo para o ${a.nome}…`;
    som.elevador();
    jogo?.pausar(true);
    depoisDeCriar = depois || null;
    // só o andar atual fica na memória: o anterior é desfeito antes de montar o novo
    setTimeout(() => {
      const renderizador = jogo?.destruir({ manterRenderizador: true }) || null;
      // grava o andar novo só depois de parar o antigo, que também salva a posição de tempos em tempos
      gravar({ andar: codigo, x: null, z: null });
      iniciar({ direto: true, chegada: "elevador", renderizador });
      setTimeout(() => (elevando.hidden = true), 350);
    }, 380);
  }

  function reiniciar() {
    jogo?.destruir();
    iniciar({ direto: true });
  }

  function atualizarRotuloAndar() {
    const a = ANDARES.find((x) => x.codigo === jogo.andar);
    rotuloAndar.innerHTML = `${escapar(a.nome)} <small>· ${escapar(a.subtitulo)}</small>`;
  }

  function iniciar({ direto = false, chegada = null, renderizador = null } = {}) {
    let canvas = raiz.querySelector("canvas");
    if (!renderizador) {
      // contexto novo (primeira vez ou modo Leve mudou): canvas limpo
      const novo = canvas.cloneNode(false);
      canvas.replaceWith(novo);
      canvas = novo;
    }
    jogo = criarJogo({
      canvas,
      renderizador,
      leve,
      salvo: lerSalvo(),
      direto,
      chegada,
      aoEntrarSala: mostrarSala,
      aoSalvar: (p) => gravar(p),
      aoPerto: (p) => atualizarConversar(p),
      aoConversar: (p) => conversar(p),
      aoElevador: () => !painelAberto && painelElevador(),
      aoErro: () => {
        carregando.hidden = false;
        carregando.innerHTML = `<div>${simboloSVG(64)}</div>
          <p>Este aparelho não conseguiu desenhar o 3D. Tente fechar outros apps ou usar outro navegador.</p>
          <button class="hosp__btn" type="button">Voltar</button>`;
        carregando.querySelector("button").addEventListener("click", sair);
      },
    });
    if (!jogo) return;
    raiz._jogo = jogo; // usado nos testes automáticos
    atualizarRotuloAndar();
    salaAtual = null;
    if (direto) {
      abertura.hidden = true;
      hud.hidden = false;
    }
    if (depoisDeCriar) {
      const f = depoisDeCriar;
      depoisDeCriar = null;
      setTimeout(f, 200);
    }
  }

  iniciar();
  if (!jogo) return;
  carregando.hidden = true;
  abertura.hidden = false;
  raiz.querySelector(".hosp__entrar").focus({ preventScroll: true });
  atualizarContadores();
  raiz._hosp = { irParaTema, irParaSala, trocarAndar, abrirMissaoTema, PAINEIS, fecharPainel }; // testes

  // ---------- Editor do personagem ----------
  const editor = raiz.querySelector(".hosp__editor");
  const nomeInput = editor.querySelector("#hosp-nome");
  let visual = { ...VISUAL_PADRAO, ...(salvo.visual || {}) };
  function desenharEditor() {
    const O = OPCOES_VISUAL;
    const cores = (campo, lista, nome) =>
      lista
        .map((c, i) => `<button type="button" class="hosp__cor" style="background:${c}" data-valor="${c}" aria-label="${nome} ${i + 1}" aria-pressed="${visual[campo] === c}"></button>`)
        .join("");
    const chips = (campo, lista, chave) =>
      lista.map((o) => `<button type="button" class="hosp__chip" data-valor="${o[chave]}" aria-pressed="${String(visual[campo]) === String(o[chave])}">${escapar(o.nome)}</button>`).join("");
    editor.querySelector('[data-campo="pele"]').innerHTML = cores("pele", O.pele, "Tom de pele");
    editor.querySelector('[data-campo="cabelo"]').innerHTML = cores("cabelo", O.cabelo, "Cor do cabelo");
    editor.querySelector('[data-campo="estiloCabelo"]').innerHTML = chips("estiloCabelo", O.estiloCabelo, "codigo");
    editor.querySelector('[data-campo="roupa"]').innerHTML = chips("roupa", O.roupa, "codigo");
    editor.querySelector('[data-campo="altura"]').innerHTML = chips("altura", O.altura, "valor");
  }
  editor.addEventListener("click", (e) => {
    const b = e.target.closest("[data-valor]");
    if (!b) return;
    const campo = b.parentElement.dataset.campo;
    visual[campo] = campo === "altura" ? Number(b.dataset.valor) : b.dataset.valor;
    desenharEditor();
    jogo?.definirVisual(visual);
  });
  function abrirEditor() {
    nomeInput.value = lerSalvo().nome || "";
    desenharEditor();
    editor.hidden = false;
    btnConversar.hidden = true;
    hud.querySelectorAll(".hosp__joy, .hosp__dica, .hosp__aviso, .hosp__barra").forEach((el) => (el.style.visibility = "hidden"));
    jogo?.editar(true);
  }
  editor.addEventListener("submit", (e) => {
    e.preventDefault();
    gravar({ visual, nome: nomeInput.value.trim().slice(0, 24) });
    editor.hidden = true;
    hud.querySelectorAll(".hosp__joy, .hosp__dica, .hosp__aviso, .hosp__barra").forEach((el) => (el.style.visibility = ""));
    jogo?.editar(false);
    raiz.querySelector("canvas").focus({ preventScroll: true });
  });
  raiz.querySelector(".hosp__entrar").addEventListener("click", () => {
    jogo.entrar();
    abertura.hidden = true;
    hud.hidden = false;
    som.toque();
    // na primeira vez, monta o personagem antes de andar
    if (!lerSalvo().visual) abrirEditor();
    else raiz.querySelector("canvas").focus({ preventScroll: true });
    setTimeout(() => (dica.style.opacity = "0"), 7000);
  });
  raiz.querySelector(".hosp__voltar").addEventListener("click", sair);
  raiz.querySelector('[data-acao="sair"]').addEventListener("click", sair);
  raiz.querySelector('[data-acao="elevador"]').addEventListener("click", () => (painelAberto === "elevador" ? fecharPainel() : painelElevador()));

  // ---------- Comemoração (Camada 7) ----------
  function comemorar() {
    const c = document.createElement("canvas");
    c.className = "hosp-confete";
    c.width = raiz.clientWidth;
    c.height = raiz.clientHeight;
    raiz.appendChild(c);
    const g = c.getContext("2d");
    const cores = ["#2457d6", "#e0a526", "#14a08f", "#e0392f", "#ec8a12", "#8a4fbf"];
    const pedacos = Array.from({ length: 90 }, () => ({
      x: c.width / 2 + (Math.random() - 0.5) * 120,
      y: c.height * 0.35,
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 9 - 3,
      r: Math.random() * Math.PI,
      cor: cores[Math.floor(Math.random() * cores.length)],
    }));
    const t0 = performance.now();
    const passo = (t) => {
      g.clearRect(0, 0, c.width, c.height);
      for (const p of pedacos) {
        p.vy += 0.25;
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.15;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.r);
        g.fillStyle = p.cor;
        g.fillRect(-5, -3, 10, 6);
        g.restore();
      }
      if (t - t0 < 2200 && c.isConnected) requestAnimationFrame(passo);
      else c.remove();
    };
    requestAnimationFrame(passo);
  }

  // controle na tela (celular e tablet)
  const joy = raiz.querySelector(".hosp__joy");
  if (joy) {
    const knob = joy.querySelector("i");
    let id = null;
    const mover = (e) => {
      const r = joy.getBoundingClientRect();
      const raio = r.width / 2;
      let x = (e.clientX - (r.left + raio)) / raio;
      let y = (e.clientY - (r.top + raio)) / raio;
      const d = Math.hypot(x, y);
      if (d > 1) {
        x /= d;
        y /= d;
      }
      knob.style.transform = `translate(${x * raio * 0.55}px, ${y * raio * 0.55}px)`;
      jogo?.definirJoystick(x, y);
    };
    const soltar = () => {
      id = null;
      knob.style.transform = "";
      jogo?.definirJoystick(0, 0);
    };
    joy.addEventListener("pointerdown", (e) => {
      id = e.pointerId;
      try {
        joy.setPointerCapture(id);
      } catch {
        /* sem captura o controle ainda funciona enquanto o dedo estiver em cima */
      }
      mover(e);
      dica.style.opacity = "0";
    });
    joy.addEventListener("pointermove", (e) => e.pointerId === id && mover(e));
    joy.addEventListener("pointerup", soltar);
    joy.addEventListener("pointercancel", soltar);
  }
}
