import { registerRoute, initRouter, setNavigateCallback, setRenderedCallback } from "./router.js";
import {
  renderSidebarNav,
  renderBottomNav,
  updateActiveNav,
  habilitarSecaoAdmin,
  definirContador,
  comAbas,
} from "./components/sidebar.js";
import { initTopbar, mostrarAdminNoPerfil, atualizarStreakTopbar, atualizarAvatar } from "./components/topbar.js";
import { initBusca } from "./components/busca.js";
import { initTheme } from "./theme.js";
import { isAuthenticated, sair, buscarPerfil } from "./auth.js";
import { renderLogin } from "./views/login.js";
import { exigirLoginSeVersaoNova, marcarLoginFeito, avisoDeVersaoNova } from "./versao.js";
import { registrarAtividade } from "./ultimaAtividade.js";
import { getRevisarHoje } from "./revisarHoje.js";
import { getConstancia } from "./constancia.js";

import * as inicio from "./views/inicio.js";
import * as conteudo from "./views/conteudo.js";
import * as assistente from "./views/assistente.js";
import * as questoes from "./views/questoes.js";
import * as planejador from "./views/planejador.js";
import * as cronograma from "./views/cronograma.js";
import * as erros from "./views/erros.js";
import * as prontidao from "./views/prontidao.js";
import * as foco from "./views/foco.js";
import * as simulados from "./views/simulados.js";
import * as analiseDesempenho from "./views/analiseDesempenho.js";
import * as relatorioSemanal from "./views/relatorioSemanal.js";
import * as planejamentoSemanal from "./views/planejamentoSemanal.js";
import * as revisaoAltoRendimento from "./views/revisaoAltoRendimento.js";
import * as curso from "./views/curso.js";
import * as flashcards from "./views/flashcards.js";
import * as revisar from "./views/revisar.js";
import * as admin from "./views/admin.js";
import * as conta from "./views/conta.js";
import { rodarBackupDiarioSeNecessario } from "./backup.js";
import { iniciarSincronizacao, estadoSync, sincronizarPendentes } from "./db.js";
import { instalarZoomImagens } from "./utils.js";
import { instalarBarraRolagem } from "./barraRolagem.js";
import { instalarArrastarRolagem } from "./arrastarRolagem.js";

const mainEl = document.getElementById("main-content");
const sidebarNavEl = document.getElementById("sidebar-nav");
const bottomNavEl = document.getElementById("bottom-nav");
const appShell = document.getElementById("app-shell");

function caminhoAtual() {
  return window.location.hash.replace(/^#/, "").split("?")[0] || "/residencia/minha-preparacao";
}

function paintNav(path) {
  sidebarNavEl.innerHTML = renderSidebarNav(path);
  bottomNavEl.innerHTML = renderBottomNav(path);
}

// ---------- Rotas ----------
// Os caminhos antigos são mantidos (links internos, favoritos e o manifest
// apontam para eles); o que mudou é como são agrupados no menu e nas abas.
registerRoute("/residencia/minha-preparacao", comAbas("inicio", inicio.renderInicio), { title: "Início" });
registerRoute("/residencia/planejador", comAbas("inicio", planejador.renderPlanejador), { title: "Agenda do dia" });

registerRoute("/residencia/curso", comAbas("curso", curso.renderCurso), { title: "Curso" });
registerRoute("/residencia/cronograma", comAbas("curso", cronograma.renderCronograma), { title: "Cronograma" });
registerRoute("/residencia/planejamento-semanal", comAbas("curso", planejamentoSemanal.renderPlanejamentoSemanal), {
  title: "Planejamento Semanal",
});

registerRoute("/residencia/conteudo", conteudo.renderLista, { title: "Conteúdo" });
registerRoute("/residencia/conteudo/:id", conteudo.renderDetalhe, { title: "Conteúdo" });
registerRoute("/residencia/questoes", questoes.renderLista, { title: "Questões" });

registerRoute("/residencia/revisar", comAbas("revisar", revisar.renderRevisar), { title: "Revisar" });
registerRoute("/residencia/erros", comAbas("revisar", erros.renderErros), { title: "Meus Erros" });
registerRoute("/residencia/flashcards", flashcards.renderFlashcards, { title: "Flashcards" });
registerRoute("/residencia/revisao-alto-rendimento", comAbas("revisar", revisaoAltoRendimento.renderRevisaoAltoRendimento), {
  title: "Revisão de Alto Rendimento",
});

registerRoute("/residencia/simulados", simulados.renderSimulados, { title: "Simulados" });

registerRoute("/residencia/desempenho", comAbas("desempenho", analiseDesempenho.renderAnaliseDesempenho), { title: "Desempenho" });
registerRoute("/residencia/prontidao", comAbas("desempenho", prontidao.renderProntidao), { title: "Prontidão" });
registerRoute("/residencia/relatorio-semanal", comAbas("desempenho", relatorioSemanal.renderRelatorioSemanal), {
  title: "Relatório Semanal",
});

// Hospital 3D: a tela e o motor 3D só são baixados quando a aba é aberta,
// para não pesar no resto do site nem no uso sem internet.
registerRoute(
  "/residencia/hospital",
  async (container, params, query) => {
    try {
      const { renderHospital } = await import("./views/hospital.js");
      return renderHospital(container, params, query);
    } catch {
      container.innerHTML = `<div class="empty-state"><h2>Hospital indisponível</h2><p>Para abrir o Hospital pela primeira vez é preciso estar com internet.</p></div>`;
    }
  },
  { title: "Hospital" }
);

registerRoute("/residencia/foco", foco.renderFoco, { title: "Modo Foco" });
registerRoute("/residencia/assistente", assistente.renderAssistente, { title: "Assistente IA" });
registerRoute("/residencia/admin", admin.renderAdmin, { title: "Administração" });
registerRoute("/residencia/conta", conta.renderConta, { title: "Meus dados" });

// ---------- Navegação / sidebar / mobile ----------
setNavigateCallback((path, meta) => {
  updateActiveNav(path);
  document.title = meta?.title ? `${meta.title} · MedConduta` : "MedConduta";
  closeMobileNav();
});

setRenderedCallback((path, meta, alvo) => {
  const h1 = alvo.querySelector("h1");
  const tituloH1 = h1 ? [...h1.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join("").trim() : "";
  const titulo = path.startsWith("/residencia/conteudo/") ? tituloH1 : meta?.title;
  registrarAtividade(path, window.location.hash, titulo).catch(() => {
    /* best-effort */
  });
});

function closeMobileNav() {
  appShell.classList.remove("nav-open");
}

document.getElementById("topbar-menu-btn").addEventListener("click", () => {
  appShell.classList.toggle("nav-open");
});
document.getElementById("sidebar-overlay").addEventListener("click", closeMobileNav);

// Menu lateral: recolhido por padrão no computador (abre ao passar o mouse);
// "Fixar menu aberto" deixa sempre expandido. Preferência só deste aparelho.
const CHAVE_MENU_FIXO = "medconduta:menu_fixo";
const botaoFixarMenu = document.getElementById("sidebar-collapse");
function aplicarMenuFixo(fixo) {
  appShell.classList.toggle("is-pinned", fixo);
  botaoFixarMenu.setAttribute("aria-pressed", String(fixo));
  botaoFixarMenu.querySelector(".sidebar__collapse-texto").textContent = fixo ? "Recolher menu" : "Fixar menu aberto";
}
let menuFixo = false;
try {
  menuFixo = localStorage.getItem(CHAVE_MENU_FIXO) === "1";
} catch {
  /* sem localStorage: fica o padrão (recolhido) */
}
aplicarMenuFixo(menuFixo);
botaoFixarMenu.addEventListener("click", () => {
  menuFixo = !menuFixo;
  aplicarMenuFixo(menuFixo);
  try {
    localStorage.setItem(CHAVE_MENU_FIXO, menuFixo ? "1" : "0");
  } catch {
    /* preferência só desta sessão */
  }
  // Ao recolher, tira o foco do botão para o menu fechar já (senão :focus-within o mantém aberto).
  if (!menuFixo) botaoFixarMenu.blur();
});

// Delegação de clique para fechar o drawer mobile ao navegar por um link do menu
sidebarNavEl.addEventListener("click", (e) => {
  const link = e.target.closest("a");
  if (!link) return;
  closeMobileNav();
  // Menu recolhível: solta o foco do link para o menu fechar ao tirar o mouse.
  if (!appShell.classList.contains("is-pinned")) link.blur();
});
bottomNavEl.addEventListener("click", (e) => {
  if (e.target.closest("#bottom-nav-mais")) {
    appShell.classList.toggle("nav-open");
    return;
  }
  closeMobileNav();
});

async function atualizarContadorRevisar() {
  try {
    const { total } = await getRevisarHoje();
    definirContador("revisar", total);
  } catch {
    /* best-effort — o contador só fica oculto */
  }
}

// ---------- Boot ----------
let appIniciado = false;

// Aviso fixo quando há respostas guardadas só no aparelho (sem internet ou
// sessão expirada). Elas não se perdem: são reenviadas sozinhas (ver db.js).
function instalarAvisoSync() {
  const aviso = document.createElement("div");
  aviso.className = "aviso-sync";
  aviso.setAttribute("role", "status");
  aviso.hidden = true;
  document.body.appendChild(aviso);

  function render({ pendentes, sessaoExpirada, semConexao }) {
    if (sessaoExpirada) {
      aviso.innerHTML = `<span>Sua sessão expirou. ${pendentes ? "Seu progresso está guardado neste aparelho e será enviado" : "Seu progresso volta a ser salvo"} assim que você entrar de novo.</span>
        <button type="button" class="btn btn--primary" data-aviso-entrar>Entrar de novo</button>`;
      aviso.querySelector("[data-aviso-entrar]").addEventListener("click", async () => {
        await sair();
        window.location.reload();
      });
      aviso.hidden = false;
    } else if (pendentes && semConexao) {
      aviso.innerHTML = `<span>Sem conexão. Seu progresso está guardado neste aparelho e será enviado quando a internet voltar.</span>
        <button type="button" class="btn btn--secondary" data-aviso-reenviar>Tentar agora</button>`;
      aviso.querySelector("[data-aviso-reenviar]").addEventListener("click", () => sincronizarPendentes());
      aviso.hidden = false;
    } else {
      aviso.hidden = true;
    }
  }
  window.addEventListener("medconduta:sync", (e) => render(e.detail));
  render(estadoSync());
}

function iniciarApp() {
  paintNav(caminhoAtual());
  if (!appIniciado) {
    appIniciado = true;
    initTopbar({
      onSair: async () => {
        await sair();
        window.location.reload();
      },
    });
    initBusca(document.getElementById("topbar-busca"));
    initTheme([document.getElementById("theme-toggle")]);
    instalarZoomImagens();
    instalarBarraRolagem();
    instalarArrastarRolagem();
    instalarAvisoSync();
    iniciarSincronizacao();
  }
  initRouter(mainEl);

  buscarPerfil().then((perfil) => {
    if (!perfil?.admin) return;
    habilitarSecaoAdmin();
    mostrarAdminNoPerfil();
    paintNav(caminhoAtual());
  });

  conta
    .getNomeUsuario()
    .then((nome) => nome && atualizarAvatar(nome))
    .catch(() => {});

  getConstancia()
    .then((c) => atualizarStreakTopbar(c.streakAtual))
    .catch(() => {});

  // Atrasados de propósito: tanto o contador de revisões quanto o backup
  // disparam várias chamadas de rede — rodar no exato instante do boot
  // competiria com o carregamento da tela que o usuário abriu.
  setTimeout(atualizarContadorRevisar, 2500);
  setTimeout(() => {
    rodarBackupDiarioSeNecessario().catch(() => {
      /* best-effort — falha de rede aqui não deve afetar o restante do app */
    });
  }, 5000);
}

const INTERVALO_CHECAR_VERSAO_MS = 5 * 60_000;

function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  // Quando uma versão nova do service worker assume a página, recarrega uma
  // vez para trocar o código antigo em cache pelo novo. Na recarga, o
  // app/versao.js vê a versão diferente e pede novo login.
  const tinhaControlador = Boolean(navigator.serviceWorker.controller);
  let recarregando = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!tinhaControlador || recarregando) return;
    recarregando = true;
    window.location.reload();
  });

  const registrar = () =>
    navigator.serviceWorker
      .register("sw.js")
      .then((registro) => {
        const checar = () => registro.update().catch(() => {});
        // App instalado no celular costuma ficar dias aberto em segundo
        // plano: procura atualização sempre que volta para a tela e, com a
        // aba aberta, a cada 5 minutos.
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") checar();
        });
        setInterval(() => {
          if (document.visibilityState === "visible") checar();
        }, INTERVALO_CHECAR_VERSAO_MS);
      })
      .catch(() => {
        /* offline-first é best-effort; app continua funcional sem SW */
      });

  if (document.readyState === "complete") registrar();
  else window.addEventListener("load", registrar);
}

function mostrarLogin() {
  appShell.classList.add("is-logged-out");
  renderLogin(mainEl, {
    aviso: avisoDeVersaoNova(),
    onAutenticado: () => {
      marcarLoginFeito();
      window.location.reload();
    },
  });
}

async function boot() {
  registrarServiceWorker();
  if (isAuthenticated()) {
    if (await exigirLoginSeVersaoNova()) {
      mostrarLogin();
      return;
    }
    appShell.classList.remove("is-logged-out");
    iniciarApp();
  } else {
    mostrarLogin();
  }
}

boot();
