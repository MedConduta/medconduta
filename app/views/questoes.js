import { escapeHtml, escapeHtmlInline, renderMarkdown, renderImagemEstudo, renderImagensQuestao } from "../utils.js";
import { setItem, getAll, removeItem } from "../db.js";
import { renderPainelOffline } from "../offline.js";
import { registrarResultadoQuestao } from "../erros.js";
import { comentarioIAQuestao } from "../ai.js";
import {
  carregarIndice,
  garantirConteudo,
  garantirConteudoParaBusca,
  filtrar,
  contarPorNivel,
  contadores,
  especialidadesDe,
  temasDe,
  registrarRespostaNoIndice,
  alternarFavoritoNoIndice,
  ORDENACAO,
  STATUS,
} from "../questoesIndex.js";
import { icon } from "../components/icons.js";
import { renderSeloNivel } from "../bancoQuestoes.js";

const NIVEIS_PROVA = ["todos", "R1", "R+", "sem"];
const ROTULOS_NIVEL = { R1: "Só R1 (acesso direto)", "R+": "Só R+ (especialista)", sem: "Sem tipo de prova informado" };
import { getFocoCurso } from "../focoCurso.js";
import { renderSeletorMotivoErro, ligarSeletorMotivoErro, registrarMotivoErro } from "../motivoErro.js";
import { renderBotaoReportar, ligarBotaoReportar } from "../reportarQuestao.js";
import { ligarGrifo } from "../components/grifo.js";

function skeletonCard() {
  return `
    <div class="skeleton-card">
      <div class="skeleton skeleton-line skeleton-line--short"></div>
      <div class="skeleton skeleton-line skeleton-line--tall"></div>
      <div class="skeleton skeleton-line"></div>
      <div class="skeleton skeleton-line"></div>
    </div>`;
}

export async function renderLista(container, _params, query = {}) {
  container.innerHTML = `
    <div class="main__container">
      <div class="page-header">
        <div class="page-header__eyebrow">Residência — Questões</div>
        <h1>Banco de questões</h1>
        <p class="page-header__desc">Carregando banco de questões...</p>
      </div>
      <div class="skeleton skeleton-line" style="height:80px;margin-bottom:16px;"></div>
      ${Array.from({ length: 3 }, skeletonCard).join("")}
    </div>
  `;

  let indice;
  try {
    indice = await carregarIndice();
  } catch (err) {
    container.innerHTML = `
      <div class="main__container">
        <div class="empty-state">
          <h2>Não foi possível carregar o banco de questões</h2>
          <p>Verifique sua conexão e tente novamente.</p>
          <button type="button" class="btn btn--primary" id="questoes-tentar-novamente" style="margin-top:16px;">Tentar novamente</button>
        </div>
      </div>
    `;
    container.querySelector("#questoes-tentar-novamente").addEventListener("click", () => renderLista(container, _params, query));
    return;
  }

  // Curso ativo: deck "Semana N do Curso" e filtro ?curso=1 com os temas da
  // semana atual do cronograma (ver focoCurso.js).
  const focoCurso = await getFocoCurso().catch(() => null);

  // Fase 16 (Revisão de Alto Rendimento) — ?categoria=X restringe a página inteira
  // a essa especialidade antes de qualquer outro filtro, como já funcionava (agora
  // via hierarquia real: a especialidade já vem selecionada/expandida).
  // Fase 6 (reformulação de Questões) — o restante dos filtros (?area=, ?temaId=,
  // ?banca=, ?ano=, ?status=, ?busca=, ?ordenacao=, ?qtd=) também é restaurado da
  // URL, para o estado sobreviver a um refresh/voltar sem precisar re-clicar tudo.
  let filtroGrandeArea;
  let filtroEspecialidade;
  let filtroTemaId;
  let filtroStatus = STATUS.TODAS;
  let filtroFavoritas = query.favoritas === "1";
  let filtroCurso = query.curso === "1" && Boolean(focoCurso);
  let bancaInicial = "todas";
  let anoInicial = "todos";
  let nivelInicial = "todos";
  let buscaInicial = "";
  let ordenacaoInicial = ORDENACAO.RECENTES;
  let qtdInicial = "10";

  if (query.categoria && especialidadesDe(indice).includes(query.categoria)) {
    filtroEspecialidade = query.categoria;
    filtroGrandeArea = [...indice.questoesPorId.values()].find((q) => q.especialidade === query.categoria)?.grandeArea;
    if (query.tema) {
      const match = temasDe(indice, filtroEspecialidade).find(([, titulo]) => titulo === query.tema);
      if (match) filtroTemaId = match[0];
    }
  }
  if (query.temaId) {
    const q = [...indice.questoesPorId.values()].find((qq) => qq.temaId === query.temaId);
    if (q) {
      filtroTemaId = query.temaId;
      filtroEspecialidade = q.especialidade;
      filtroGrandeArea = q.grandeArea;
    }
  }
  if (!filtroGrandeArea && query.area && indice.grandeAreas.includes(query.area)) {
    filtroGrandeArea = query.area;
  }
  if (query.banca && indice.bancas.includes(query.banca)) bancaInicial = query.banca;
  if (query.ano && indice.anos.includes(Number(query.ano))) anoInicial = query.ano;
  if (query.nivel && NIVEIS_PROVA.includes(query.nivel)) nivelInicial = query.nivel;
  if (query.status && Object.values(STATUS).includes(query.status)) filtroStatus = query.status;
  if (query.busca) buscaInicial = query.busca;
  if (query.ordenacao && Object.values(ORDENACAO).includes(query.ordenacao)) ordenacaoInicial = query.ordenacao;
  if (query.qtd && ["10", "20", "30", "40", "50", "100", "todas"].includes(query.qtd)) qtdInicial = query.qtd;
  let paginaInicial = 1;
  if (query.pagina && /^\d+$/.test(query.pagina) && Number(query.pagina) > 0) paginaInicial = Number(query.pagina);

  container.innerHTML = `
    <div class="main__container">
      <div class="page-header">
        <div class="page-header__eyebrow">Residência — Questões</div>
        <h1>Banco de questões</h1>
        <p class="page-header__desc">Navegue por Grande Área › Especialidade › Tema, ou busque por banca.</p>
        <p id="questoes-breadcrumb" style="margin-top:8px;font-size:var(--fs-sm);display:none;"></p>
      </div>
      <div id="questoes-acervo"></div>
      <div id="questoes-decks"></div>
      <div id="questoes-offline"></div>
      <div id="questoes-stats" class="stat-row"></div>
      <button type="button" id="questoes-filtros-toggle" class="btn btn--secondary filtros-toggle">Filtros</button>
      <div id="questoes-filtros-overlay" class="filtros-overlay"></div>
      <div id="questoes-filtros-painel" class="filtros-painel">
        <div class="atalhos-estudo">
          <button type="button" class="btn btn--secondary atalho-estudo" data-atalho="novas">Fazer questões novas</button>
          <button type="button" class="btn btn--secondary atalho-estudo" data-atalho="erros">Revisar erros</button>
          <button type="button" class="btn btn--secondary atalho-estudo" data-atalho="recentes">Questões recentes</button>
        </div>
        <div class="field">
          <label for="filtro-busca">Buscar por tema ou enunciado</label>
          <input type="search" id="filtro-busca" placeholder="Ex.: hipertensão, IAM, dengue..." value="${escapeHtml(buscaInicial)}" />
        </div>
        <div class="filtros-grid">
          <div class="field">
            <label for="filtro-grande-area">Área</label>
            <select id="filtro-grande-area">
              <option value="">Todas as áreas</option>
            </select>
          </div>
          <div class="field">
            <label for="filtro-especialidade">Especialidade</label>
            <select id="filtro-especialidade" disabled>
              <option value="">Todas as especialidades</option>
            </select>
          </div>
          <div class="field">
            <label for="filtro-tema">Tema</label>
            <select id="filtro-tema" disabled>
              <option value="">Todos os temas</option>
            </select>
          </div>
          <div class="field">
            <label for="filtro-banca">Instituição</label>
            <select id="filtro-banca">
              <option value="todas" ${bancaInicial === "todas" ? "selected" : ""}>Todas as instituições</option>
              ${indice.bancas.map((b) => `<option value="${escapeHtml(b)}" ${b === bancaInicial ? "selected" : ""}>${escapeHtml(b)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="filtro-ano">Ano</label>
            <select id="filtro-ano">
              <option value="todos" ${anoInicial === "todos" ? "selected" : ""}>Todos os anos</option>
              ${indice.anos.map((a) => `<option value="${a}" ${String(a) === anoInicial ? "selected" : ""}>${a}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="filtro-nivel">Tipo de prova</label>
            <select id="filtro-nivel">
              <option value="todos">Todos os tipos</option>
            </select>
          </div>
          <div class="field">
            <label for="filtro-ordenacao">Ordenar por</label>
            <select id="filtro-ordenacao">
              <option value="${ORDENACAO.RECENTES}" ${ordenacaoInicial === ORDENACAO.RECENTES ? "selected" : ""}>Mais recentes</option>
              <option value="${ORDENACAO.ANTIGAS}" ${ordenacaoInicial === ORDENACAO.ANTIGAS ? "selected" : ""}>Mais antigas</option>
              <option value="${ORDENACAO.ACERTO_ASC}" ${ordenacaoInicial === ORDENACAO.ACERTO_ASC ? "selected" : ""}>Meu % de acerto (menor primeiro)</option>
              <option value="${ORDENACAO.ACERTO_DESC}" ${ordenacaoInicial === ORDENACAO.ACERTO_DESC ? "selected" : ""}>Meu % de acerto (maior primeiro)</option>
              <option value="${ORDENACAO.ALEATORIO}" ${ordenacaoInicial === ORDENACAO.ALEATORIO ? "selected" : ""}>Aleatório</option>
            </select>
          </div>
          <div class="field">
            <label for="filtro-quantidade">Por página</label>
            <select id="filtro-quantidade">
              ${[10, 20, 30, 40, 50, 100].map((n) => `<option value="${n}" ${String(n) === qtdInicial ? "selected" : ""}>${n}</option>`).join("")}
              <option value="todas" ${qtdInicial === "todas" ? "selected" : ""}>Todas</option>
            </select>
          </div>
        </div>
        <div id="questoes-chips" class="tag-filter-bar" style="margin-top:12px;display:none;"></div>
        <div class="filtros-salvos">
          <div class="field" style="flex:1;min-width:180px;margin-bottom:0;">
            <label for="filtros-salvos-select">Filtros salvos</label>
            <select id="filtros-salvos-select">
              <option value="">Selecionar um filtro salvo...</option>
            </select>
          </div>
          <button type="button" class="btn btn--secondary" id="filtros-salvos-remover" style="display:none;" title="Remover filtro salvo selecionado">Remover</button>
          <div class="filtros-salvos__novo">
            <div class="field" style="flex:1;min-width:220px;margin-bottom:0;">
              <label for="filtros-salvos-nome">Salvar filtro atual</label>
              <input type="text" id="filtros-salvos-nome" placeholder="Nome para o filtro" maxlength="60" />
            </div>
            <button type="button" class="btn btn--secondary" id="filtros-salvos-criar">Salvar</button>
          </div>
        </div>
        <button type="button" class="btn btn--secondary filtros-painel__fechar" id="questoes-filtros-fechar">Fechar</button>
      </div>
      <p id="questoes-contagem" class="page-header__desc" style="margin-top:16px;"></p>
      <div id="questoes-lista" class="plan-queue"></div>
      <div id="questoes-paginacao" class="paginacao"></div>
    </div>
  `;

  const acervoEl = container.querySelector("#questoes-acervo");
  const decksEl = container.querySelector("#questoes-decks");
  const statsEl = container.querySelector("#questoes-stats");
  const breadcrumbEl = container.querySelector("#questoes-breadcrumb");
  const chipsEl = container.querySelector("#questoes-chips");
  const listaEl = container.querySelector("#questoes-lista");
  const contagemEl = container.querySelector("#questoes-contagem");
  const paginacaoEl = container.querySelector("#questoes-paginacao");
  const selectGrandeArea = container.querySelector("#filtro-grande-area");
  const selectEspecialidade = container.querySelector("#filtro-especialidade");
  const selectTema = container.querySelector("#filtro-tema");
  const filtroBanca = container.querySelector("#filtro-banca");
  const filtroAno = container.querySelector("#filtro-ano");
  const filtroNivel = container.querySelector("#filtro-nivel");
  filtroNivel.dataset.valor = nivelInicial;
  const filtroBusca = container.querySelector("#filtro-busca");
  const filtroOrdenacao = container.querySelector("#filtro-ordenacao");
  const filtroQuantidade = container.querySelector("#filtro-quantidade");
  const filtrosToggleEl = container.querySelector("#questoes-filtros-toggle");
  const filtrosOverlayEl = container.querySelector("#questoes-filtros-overlay");
  const filtrosPainelEl = container.querySelector("#questoes-filtros-painel");
  const filtrosFecharEl = container.querySelector("#questoes-filtros-fechar");
  const atalhosEstudoEl = container.querySelector(".atalhos-estudo");
  const filtrosSalvosSelect = container.querySelector("#filtros-salvos-select");
  const filtrosSalvosRemoverBtn = container.querySelector("#filtros-salvos-remover");
  const filtrosSalvosNomeInput = container.querySelector("#filtros-salvos-nome");
  const filtrosSalvosCriarBtn = container.querySelector("#filtros-salvos-criar");

  const ROTULOS_STATUS = {
    [STATUS.NAO_RESPONDIDAS]: "Não respondidas",
    [STATUS.RESPONDIDAS]: "Respondidas",
    [STATUS.CORRETAS]: "Acertos",
    [STATUS.INCORRETAS]: "Erros",
  };

  let idsFiltrados = [];
  let paginaAtual = paginaInicial;
  let tamanhoLote = qtdInicial === "todas" ? 100 : Number(qtdInicial);

  function fecharPainelFiltros() {
    filtrosPainelEl.classList.remove("is-open");
    filtrosOverlayEl.classList.remove("is-open");
  }
  filtrosToggleEl.addEventListener("click", () => {
    filtrosPainelEl.classList.add("is-open");
    filtrosOverlayEl.classList.add("is-open");
  });
  filtrosOverlayEl.addEventListener("click", fecharPainelFiltros);
  filtrosFecharEl.addEventListener("click", fecharPainelFiltros);

  // Fase 7 — atalhos de estudo: só aplicam os filtros já existentes (status/
  // ordenação), sem nenhuma lógica paralela de seleção de questões.
  atalhosEstudoEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-atalho]");
    if (!btn) return;
    const atalho = btn.dataset.atalho;
    if (atalho === "novas") filtroStatus = STATUS.NAO_RESPONDIDAS;
    else if (atalho === "erros") filtroStatus = STATUS.INCORRETAS;
    else if (atalho === "recentes") filtroOrdenacao.value = ORDENACAO.RECENTES;
    renderHierarquia();
    refazerFiltro();
  });

  // Fase 7 — filtros salvos: store genérico "filtros_salvos" (mesmo padrão
  // getItem/setItem/getAll/removeItem já usado por respostas/progresso/prefs).
  function estadoFiltrosAtual() {
    return {
      grandeArea: filtroGrandeArea,
      especialidade: filtroEspecialidade,
      temaId: filtroTemaId,
      banca: filtroBanca.value,
      ano: filtroAno.value,
      nivel: valorNivel(),
      status: filtroStatus,
      favoritas: filtroFavoritas,
      curso: filtroCurso,
      busca: filtroBusca.value.trim(),
      ordenacao: filtroOrdenacao.value,
      qtd: filtroQuantidade.value,
    };
  }

  function aplicarEstadoFiltros(estado) {
    filtroGrandeArea = estado.grandeArea || undefined;
    filtroEspecialidade = estado.especialidade || undefined;
    filtroTemaId = estado.temaId || undefined;
    filtroBanca.value = estado.banca || "todas";
    filtroAno.value = estado.ano || "todos";
    definirNivel(estado.nivel || "todos");
    filtroStatus = estado.status || STATUS.TODAS;
    filtroFavoritas = !!estado.favoritas;
    filtroCurso = !!estado.curso && Boolean(focoCurso);
    filtroBusca.value = estado.busca || "";
    filtroOrdenacao.value = estado.ordenacao || ORDENACAO.RECENTES;
    filtroQuantidade.value = estado.qtd || "10";
    tamanhoLote = filtroQuantidade.value === "todas" ? 100 : Number(filtroQuantidade.value);
    renderHierarquia();
    refazerFiltro();
  }

  let filtrosSalvos = [];
  async function carregarFiltrosSalvos() {
    filtrosSalvos = await getAll("filtros_salvos");
    filtrosSalvosSelect.innerHTML =
      `<option value="">Selecionar um filtro salvo...</option>` +
      filtrosSalvos.map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.nome)}</option>`).join("");
    renderDecks();
  }

  filtrosSalvosSelect.addEventListener("change", () => {
    const escolhido = filtrosSalvos.find((f) => f.id === filtrosSalvosSelect.value);
    filtrosSalvosRemoverBtn.style.display = escolhido ? "inline-flex" : "none";
    if (escolhido) {
      aplicarEstadoFiltros(escolhido.filtros);
      fecharPainelFiltros();
    }
  });

  filtrosSalvosRemoverBtn.addEventListener("click", async () => {
    const id = filtrosSalvosSelect.value;
    if (!id) return;
    await removeItem("filtros_salvos", id);
    await carregarFiltrosSalvos();
    filtrosSalvosRemoverBtn.style.display = "none";
  });

  // Aviso curto que aparece por cima das questões depois que o painel fecha.
  function avisoRapido(texto) {
    const el = document.createElement("div");
    el.className = "copy-toast";
    el.style.bottom = "calc(96px + env(safe-area-inset-bottom, 0px))"; // acima da barra inferior do celular
    el.setAttribute("role", "status");
    el.textContent = texto;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-visible"));
    setTimeout(() => {
      el.classList.remove("is-visible");
      setTimeout(() => el.remove(), 400);
    }, 2200);
  }

  // Salvar já fecha o painel e volta para as questões (pedido do Guilherme,
  // 28/12/2026): antes o painel ficava aberto e parecia que não tinha salvado.
  // Sem nome digitado, o filtro recebe um nome com a data e a hora.
  filtrosSalvosCriarBtn.addEventListener("click", async () => {
    const agora = new Date();
    const nome =
      filtrosSalvosNomeInput.value.trim() ||
      `Filtro de ${agora.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
    await setItem("filtros_salvos", {
      id: `fs-${Date.now()}`,
      nome,
      criadoEm: new Date().toISOString(),
      filtros: estadoFiltrosAtual(),
    });
    filtrosSalvosNomeInput.value = "";
    fecharPainelFiltros();
    avisoRapido(`Filtro "${nome}" salvo`);
    await carregarFiltrosSalvos();
  });
  filtrosSalvosNomeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      filtrosSalvosCriarBtn.click();
    }
  });

  carregarFiltrosSalvos();

  // Tipo de prova (R1/R+): as opções mostram quantas questões há de cada tipo
  // com os demais filtros ativos. O valor escolhido fica em data-valor para não
  // se perder quando as opções são refeitas.
  function valorNivel() {
    return filtroNivel.dataset.valor || "todos";
  }
  function definirNivel(valor) {
    filtroNivel.dataset.valor = NIVEIS_PROVA.includes(valor) ? valor : "todos";
    filtroNivel.value = filtroNivel.dataset.valor;
  }
  function renderOpcoesNivel() {
    const filtros = { ...filtrosBase(), grandeArea: filtroGrandeArea, especialidade: filtroEspecialidade, temaId: filtroTemaId };
    const contagem = contarPorNivel(indice, filtros, "nivel");
    const total = [...contagem.values()].reduce((a, b) => a + b, 0);
    const n = (v) => contagem.get(v) || 0;
    const opcoes = [
      ["todos", `Todos os tipos (${total})`],
      ["R1", `R1 — acesso direto (${n("R1")})`],
      ["R+", `R+ — especialista (${n("R+")})`],
    ];
    if (n(null) || valorNivel() === "sem") opcoes.push(["sem", `Sem tipo informado (${n(null)})`]);
    filtroNivel.innerHTML = opcoes.map(([v, r]) => `<option value="${v}">${escapeHtml(r)}</option>`).join("");
    filtroNivel.value = valorNivel();
  }

  function filtrosBase() {
    return {
      banca: filtroBanca.value === "todas" ? undefined : filtroBanca.value,
      ano: filtroAno.value === "todos" ? undefined : Number(filtroAno.value),
      nivel: valorNivel() === "todos" ? undefined : valorNivel(),
      status: filtroStatus,
      busca: filtroBusca.value.trim() || undefined,
      temaIds: filtroCurso ? focoCurso.temaIdsSemana : undefined,
    };
  }

  function limparTudo() {
    filtroGrandeArea = filtroEspecialidade = filtroTemaId = undefined;
    filtroStatus = STATUS.TODAS;
    filtroFavoritas = false;
    filtroCurso = false;
    filtroBanca.value = "todas";
    filtroAno.value = "todos";
    definirNivel("todos");
    filtroBusca.value = "";
  }

  function renderChips() {
    const chips = [];
    if (filtroGrandeArea) {
      chips.push({
        label: `Área: ${filtroGrandeArea}`,
        remover: () => {
          filtroGrandeArea = filtroEspecialidade = filtroTemaId = undefined;
        },
      });
    }
    if (filtroEspecialidade) {
      chips.push({
        label: `Especialidade: ${filtroEspecialidade}`,
        remover: () => {
          filtroEspecialidade = filtroTemaId = undefined;
        },
      });
    }
    if (filtroTemaId) {
      const titulo = temasDe(indice, filtroEspecialidade).find(([id]) => id === filtroTemaId)?.[1] || filtroTemaId;
      chips.push({ label: `Tema: ${titulo}`, remover: () => { filtroTemaId = undefined; } });
    }
    if (filtroBanca.value !== "todas") {
      chips.push({ label: `Instituição: ${filtroBanca.value}`, remover: () => { filtroBanca.value = "todas"; } });
    }
    if (filtroAno.value !== "todos") {
      chips.push({ label: `Ano: ${filtroAno.value}`, remover: () => { filtroAno.value = "todos"; } });
    }
    if (valorNivel() !== "todos") {
      chips.push({ label: ROTULOS_NIVEL[valorNivel()], remover: () => { definirNivel("todos"); } });
    }
    if (filtroBusca.value.trim()) {
      chips.push({ label: `Busca: "${filtroBusca.value.trim()}"`, remover: () => { filtroBusca.value = ""; } });
    }
    if (filtroStatus !== STATUS.TODAS) {
      chips.push({ label: ROTULOS_STATUS[filtroStatus], remover: () => { filtroStatus = STATUS.TODAS; } });
    }
    if (filtroFavoritas) {
      chips.push({ label: "Favoritas", remover: () => { filtroFavoritas = false; } });
    }
    if (filtroCurso) {
      chips.push({ label: `Semana ${focoCurso.semana} do Curso`, remover: () => { filtroCurso = false; } });
    }

    filtrosToggleEl.textContent = chips.length ? `Filtros (${chips.length})` : "Filtros";

    if (!chips.length) {
      chipsEl.style.display = "none";
      chipsEl.innerHTML = "";
      return;
    }
    chipsEl.style.display = "flex";
    chipsEl.innerHTML =
      chips.map((c, i) => `<button type="button" class="tag-filter is-active" data-chip-index="${i}">${escapeHtml(c.label)} ✕</button>`).join("") +
      `<button type="button" class="tag-filter" id="questoes-limpar-filtros">Limpar filtros</button>`;

    chipsEl.querySelectorAll("[data-chip-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        chips[Number(btn.dataset.chipIndex)].remover();
        renderHierarquia();
        refazerFiltro();
      });
    });
    container.querySelector("#questoes-limpar-filtros").addEventListener("click", () => {
      limparTudo();
      renderHierarquia();
      refazerFiltro();
    });
  }

  function iconeStatTile(nomeIcone, tom) {
    return `<span class="icon-badge icon-badge--sm icon-badge--${tom}">${icon(nomeIcone, { size: 16 })}</span>`;
  }

  function renderStats() {
    const c = contadores(indice, filtrosAtuais());
    const tile = (status, valor, rotulo, nomeIcone, tom) => `
      <button type="button" class="stat-tile stat-tile--icon ${filtroStatus === status ? "is-active" : ""}" data-status="${status}">
        ${iconeStatTile(nomeIcone, tom)}
        <span>
          <span class="stat-tile__value">${valor}</span>
          <span class="stat-tile__label">${rotulo}</span>
        </span>
      </button>`;
    statsEl.innerHTML = `
      ${tile(STATUS.TODAS, c.total, "Total", "layers", "accent")}
      ${tile(STATUS.NAO_RESPONDIDAS, c.naoRespondidas, "Não respondidas", "eye", "muted")}
      ${tile(STATUS.RESPONDIDAS, c.respondidas, "Respondidas", "checklist", "accent")}
      ${tile(STATUS.CORRETAS, c.acertos, "Acertos", "target", "success")}
      ${tile(STATUS.INCORRETAS, c.erros, "Erros", "alert-circle", "danger")}
      <button type="button" class="stat-tile stat-tile--icon ${filtroFavoritas ? "is-active" : ""}" data-favoritas="1">
        ${iconeStatTile("bookmark", "warning")}
        <span>
          <span class="stat-tile__value">${c.favoritas}</span>
          <span class="stat-tile__label">Favoritas</span>
        </span>
      </button>
      <div class="stat-tile stat-tile--icon">
        ${iconeStatTile("chart-bar", "accent")}
        <span>
          <span class="stat-tile__value">${c.percentualAcerto.toFixed(1)}%</span>
          <span class="stat-tile__label">Aproveitamento</span>
        </span>
      </div>`;
    renderAcervoHero(c);
    renderDecks();
  }

  // ---------- Personalização visual (acervo + decks) ----------
  // Camada puramente visual/aditiva: reaproveita os mesmos contadores() e as
  // mesmas variáveis de filtro já existentes (filtroStatus/filtroFavoritas) —
  // nenhum dado novo, nenhuma contagem inventada. "Treinar" num deck só seta
  // esses filtros e chama renderHierarquia()/refazerFiltro(), exatamente como
  // os atalhos de estudo e os cliques nos stat-tiles já fazem.
  function renderAcervoHero(c) {
    const segmentos = [
      { valor: c.acertos, cor: "var(--color-success)" },
      { valor: c.erros, cor: "var(--color-danger)" },
      { valor: c.naoRespondidas, cor: "var(--color-border-strong)" },
    ].filter((s) => s.valor > 0);

    acervoEl.innerHTML = `
      <div class="acervo-hero">
        <div class="acervo-hero__principal">
          <div class="acervo-hero__eyebrow">Seu acervo</div>
          <div class="acervo-hero__numero">${c.total.toLocaleString("pt-BR")} questõe${c.total === 1 ? "" : "s"}</div>
          <div class="progress-segmented">
            ${segmentos.map((s) => `<div class="progress-segmented__seg" style="width:${(s.valor / c.total) * 100}%;background:${s.cor};"></div>`).join("")}
          </div>
          <div class="progress-segmented__legenda">
            <span><span class="dot" style="background:var(--color-success);"></span>${c.acertos} acertos</span>
            <span><span class="dot" style="background:var(--color-danger);"></span>${c.erros} erros</span>
            <span><span class="dot" style="background:var(--color-border-strong);"></span>${c.naoRespondidas} nunca vistas</span>
          </div>
        </div>
        <div class="acervo-hero__pills">
          <div class="acervo-pill"><span class="acervo-pill__valor">${c.naoRespondidas}</span><span class="acervo-pill__label">nunca vistas</span></div>
          <div class="acervo-pill"><span class="acervo-pill__valor">${c.erros}</span><span class="acervo-pill__label">erros abertos</span></div>
          <div class="acervo-pill is-destaque"><span class="acervo-pill__valor">${c.favoritas}</span><span class="acervo-pill__label">favoritas</span></div>
        </div>
      </div>
    `;
  }

  function deckCard({ id, icone, tom, count, titulo, desc, destaque, removivel }) {
    return `
      <div class="deck-card ${destaque ? "is-destaque" : ""}" data-deck="${id}">
        <div class="deck-card__top">
          <span class="icon-badge icon-badge--${tom}">${icon(icone, { size: 18 })}</span>
          <span class="deck-card__count">${count}</span>
        </div>
        <p class="deck-card__title">${escapeHtml(titulo)}</p>
        <p class="deck-card__desc">${escapeHtml(desc)}</p>
        <div class="deck-card__acoes">
          <button type="button" class="btn ${destaque ? "btn--primary" : "btn--secondary"}" data-deck-treinar="${id}">Treinar</button>
          ${removivel ? `<button type="button" class="deck-card__remover" data-deck-remover="${id}" title="Remover filtro salvo">${icon("close", { size: 16 })}</button>` : ""}
        </div>
      </div>`;
  }

  function renderDecks() {
    const c = contadores(indice, {});
    const deckCurso = focoCurso
      ? [{
          id: "curso",
          icone: "book",
          tom: "accent",
          count: filtrar(indice, { temaIds: focoCurso.temaIdsSemana }).length,
          titulo: `Semana ${focoCurso.semana} do Curso`,
          desc:
            focoCurso.temasSemana.length > 3
              ? `${focoCurso.temasSemana.slice(0, 3).map((t) => t.titulo).join(" · ")} e mais ${focoCurso.temasSemana.length - 3}`
              : focoCurso.temasSemana.map((t) => t.titulo).join(" · ") || "Temas da semana atual do Curso",
          destaque: true,
        }]
      : [];
    const decks = [
      ...deckCurso,
      { id: "nao-respondidas", icone: "eye", tom: "muted", count: c.naoRespondidas, titulo: "Nunca vistas", desc: "Estão no acervo e você ainda não respondeu" },
      { id: "erros", icone: "alert-circle", tom: "danger", count: c.erros, titulo: "Feridas abertas", desc: "Errou e ainda não revisou" },
      { id: "favoritas", icone: "bookmark", tom: "warning", count: c.favoritas, titulo: "Favoritas", desc: "As que você marcou pra guardar", destaque: !focoCurso },
    ];
    const decksSalvos = filtrosSalvos.map((f) => ({
      id: `salvo-${f.id}`,
      icone: "layers",
      tom: "accent",
      count: filtrar(indice, f.filtros).length,
      titulo: f.nome,
      desc: "Filtro salvo por você",
      removivel: true,
    }));

    decksEl.innerHTML = `
      <h3 style="margin-bottom:4px;">Decks</h3>
      <p class="page-header__desc" style="margin-top:0;">Cada deck é um filtro salvo — a contagem muda sozinha conforme você responde.</p>
      <div class="deck-grid">
        ${[...decks, ...decksSalvos].map(deckCard).join("")}
      </div>
    `;

    decksEl.querySelectorAll("[data-deck-treinar]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.deckTreinar;
        if (id.startsWith("salvo-")) {
          const salvo = filtrosSalvos.find((f) => `salvo-${f.id}` === id);
          if (salvo) aplicarEstadoFiltros(salvo.filtros);
        } else {
          limparTudo();
          if (id === "nao-respondidas") filtroStatus = STATUS.NAO_RESPONDIDAS;
          else if (id === "erros") filtroStatus = STATUS.INCORRETAS;
          else if (id === "favoritas") filtroFavoritas = true;
          else if (id === "curso") filtroCurso = true;
          renderHierarquia();
          refazerFiltro();
        }
        statsEl.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    decksEl.querySelectorAll("[data-deck-remover]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.dataset.deckRemover.replace(/^salvo-/, "");
        await removeItem("filtros_salvos", id);
        await carregarFiltrosSalvos();
      });
    });
  }

  statsEl.addEventListener("click", (e) => {
    const btnFavoritas = e.target.closest("[data-favoritas]");
    if (btnFavoritas) {
      filtroFavoritas = !filtroFavoritas;
      renderHierarquia();
      refazerFiltro();
      return;
    }
    const btn = e.target.closest("[data-status]");
    if (!btn) return;
    const status = btn.dataset.status;
    filtroStatus = filtroStatus === status ? STATUS.TODAS : status;
    renderHierarquia();
    refazerFiltro();
  });

  function filtrosAtuais() {
    return {
      ...filtrosBase(),
      grandeArea: filtroGrandeArea,
      especialidade: filtroEspecialidade,
      temaId: filtroTemaId,
      ordenacao: filtroOrdenacao.value,
      apenasFavoritas: filtroFavoritas,
    };
  }

  function renderHierarquia() {
    renderStats();
    renderChips();

    renderOpcoesNivel();
    const contagemAreas = contarPorNivel(indice, filtrosBase(), "grandeArea");
    selectGrandeArea.innerHTML =
      `<option value="">Todas as áreas</option>` +
      indice.grandeAreas
        .filter((area) => contagemAreas.get(area) > 0)
        .map((area) => `<option value="${escapeHtml(area)}">${escapeHtml(area)} (${contagemAreas.get(area)})</option>`)
        .join("");
    selectGrandeArea.value = filtroGrandeArea || "";

    if (filtroGrandeArea) {
      const contagemEsp = contarPorNivel(indice, { ...filtrosBase(), grandeArea: filtroGrandeArea }, "especialidade");
      const itensEsp = especialidadesDe(indice, filtroGrandeArea).filter((esp) => contagemEsp.get(esp) > 0);
      selectEspecialidade.disabled = false;
      selectEspecialidade.innerHTML =
        `<option value="">Todas as especialidades</option>` +
        itensEsp.map((esp) => `<option value="${escapeHtml(esp)}">${escapeHtml(esp)} (${contagemEsp.get(esp)})</option>`).join("");
      selectEspecialidade.value = filtroEspecialidade || "";
    } else {
      selectEspecialidade.disabled = true;
      selectEspecialidade.innerHTML = `<option value="">Todas as especialidades</option>`;
    }

    if (filtroGrandeArea && filtroEspecialidade) {
      const contagemTema = contarPorNivel(indice, { ...filtrosBase(), grandeArea: filtroGrandeArea, especialidade: filtroEspecialidade }, "temaId");
      const itensTema = temasDe(indice, filtroEspecialidade).filter(([id]) => contagemTema.get(id) > 0);
      selectTema.disabled = false;
      selectTema.innerHTML =
        `<option value="">Todos os temas</option>` +
        itensTema.map(([id, titulo]) => `<option value="${escapeHtml(id)}">${escapeHtml(titulo)} (${contagemTema.get(id)})</option>`).join("");
      selectTema.value = filtroTemaId || "";
    } else {
      selectTema.disabled = true;
      selectTema.innerHTML = `<option value="">Todos os temas</option>`;
    }

    const partes = [filtroGrandeArea, filtroEspecialidade, filtroTemaId ? temasDe(indice, filtroEspecialidade).find(([id]) => id === filtroTemaId)?.[1] : null].filter(Boolean);
    if (partes.length) {
      breadcrumbEl.style.display = "block";
      breadcrumbEl.innerHTML = `<span class="badge badge--warning">${partes.map(escapeHtml).join(" › ")}</span> <a href="#" id="questoes-limpar-hierarquia">Ver todas as questões</a>`;
      container.querySelector("#questoes-limpar-hierarquia").addEventListener("click", (e) => {
        e.preventDefault();
        filtroGrandeArea = filtroEspecialidade = filtroTemaId = undefined;
        renderHierarquia();
        refazerFiltro();
      });
    } else {
      breadcrumbEl.style.display = "none";
    }
  }

  selectGrandeArea.addEventListener("change", () => {
    filtroGrandeArea = selectGrandeArea.value || undefined;
    filtroEspecialidade = undefined;
    filtroTemaId = undefined;
    renderHierarquia();
    refazerFiltro();
  });

  selectEspecialidade.addEventListener("change", () => {
    filtroEspecialidade = selectEspecialidade.value || undefined;
    filtroTemaId = undefined;
    renderHierarquia();
    refazerFiltro();
  });

  selectTema.addEventListener("change", () => {
    filtroTemaId = selectTema.value || undefined;
    renderHierarquia();
    refazerFiltro();
  });

  function breadcrumbCard(q) {
    return `${escapeHtml(q.grandeArea)} › ${escapeHtml(q.especialidade)}`;
  }

  function renderCard(id) {
    const q = indice.questoesPorId.get(id);
    const status = indice.statusPorQuestao.get(id);
    const favoritada = indice.favoritos.has(id);
    const badgeStatus = !status?.respondida
      ? ""
      : status.acertouUltima
        ? '<span class="badge" style="color:var(--color-success);border-color:var(--color-success-soft);">✓ Já acertou</span>'
        : '<span class="badge" style="color:var(--color-danger);border-color:var(--color-danger-border);">✕ Já errou</span>';
    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <p style="font-size:var(--fs-xs);color:var(--color-text-muted);margin-bottom:6px;">${breadcrumbCard(q)}</p>
          <span class="card-acoes">
            ${renderBotaoReportar(q.id)}
            <button type="button" class="favorito-btn ${favoritada ? "is-ativo" : ""}" data-favorito-id="${q.id}" title="${favoritada ? "Remover dos favoritos" : "Marcar pra revisar depois"}" aria-pressed="${favoritada}">
              ${icon("bookmark", { size: 18 })}
            </button>
          </span>
        </div>
        <div class="list-card__top">
          <span class="badge badge--accent">${escapeHtml(q.tema)}</span>
          <span class="badge-grupo"><span class="badge">${escapeHtml(q.banca)} · ${q.ano ?? "s/ ano"}</span>${renderSeloNivel(q)}</span>
          ${q.origem === "ia" ? '<span class="badge badge--ia">✨ IA</span>' : ""}
          ${badgeStatus}
        </div>
        <p class="card-enunciado enunciado-texto" style="font-weight:500;margin:12px 0;">${escapeHtmlInline(q.enunciado)}</p>
        ${renderImagemEstudo(q.imagem)}
        ${renderImagensQuestao(q.imagens)}
        <div class="opcoes" data-qid="${q.id}">
          ${q.alternativas
            .map(
              (alt, i) => `
            <div class="question-option-linha">
              <button class="question-option" data-i="${i}">
                <span class="question-option__letter">${String.fromCharCode(65 + i)}</span>
                <span class="question-option__texto">${escapeHtmlInline(alt)}</span>
              </button>
              <button type="button" class="question-option__tesoura" data-eliminar="${i}" title="Eliminar alternativa ${String.fromCharCode(65 + i)}" aria-label="Eliminar alternativa ${String.fromCharCode(65 + i)}" aria-pressed="false">
                ${icon("scissors", { size: 18 })}
              </button>
            </div>`
            )
            .join("")}
        </div>
        <div class="resultado" data-qid="${q.id}"></div>
      </div>`;
  }

  function ligarEventosCard(id) {
    const q = indice.questoesPorId.get(id);

    const favoritoBtn = listaEl.querySelector(`.favorito-btn[data-favorito-id="${CSS.escape(id)}"]`);
    const cardEl = favoritoBtn?.closest(".card");
    ligarBotaoReportar(cardEl, favoritoBtn?.closest("div"), q);
    ligarGrifo(cardEl, q.id);
    favoritoBtn?.addEventListener("click", async () => {
      const novoEstado = await alternarFavoritoNoIndice(indice, id);
      favoritoBtn.classList.toggle("is-ativo", novoEstado);
      favoritoBtn.setAttribute("aria-pressed", String(novoEstado));
      favoritoBtn.title = novoEstado ? "Remover dos favoritos" : "Marcar pra revisar depois";
      renderStats();
      if (filtroFavoritas && !novoEstado) refazerFiltro(false);
    });

    const opcoesEl = listaEl.querySelector(`.opcoes[data-qid="${CSS.escape(id)}"]`);
    if (!opcoesEl) return;
    const exibidoEm = Date.now();

    // Tesourinha: risca/desrisca a alternativa enquanto a questão não foi respondida.
    // Alternativa riscada não conta como resposta se tocada por engano.
    opcoesEl.querySelectorAll(".question-option__tesoura").forEach((tesoura) => {
      tesoura.addEventListener("click", () => {
        const opcao = opcoesEl.querySelector(`.question-option[data-i="${tesoura.dataset.eliminar}"]`);
        if (!opcao || opcao.classList.contains("is-disabled")) return;
        const eliminada = opcao.classList.toggle("is-eliminada");
        tesoura.classList.toggle("is-ativa", eliminada);
        tesoura.setAttribute("aria-pressed", String(eliminada));
        const letra = String.fromCharCode(65 + Number(tesoura.dataset.eliminar));
        const rotulo = eliminada ? `Restaurar alternativa ${letra}` : `Eliminar alternativa ${letra}`;
        tesoura.title = rotulo;
        tesoura.setAttribute("aria-label", rotulo);
      });
    });

    opcoesEl.querySelectorAll(".question-option").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (btn.classList.contains("is-eliminada") || btn.classList.contains("is-disabled")) return;
        const escolhida = Number(btn.dataset.i);
        const acertou = escolhida === q.correta;
        opcoesEl.querySelectorAll(".question-option").forEach((b, i) => {
          b.classList.add("is-disabled");
          if (i === q.correta) b.classList.add("is-correct");
          if (i === escolhida && !acertou) b.classList.add("is-incorrect");
        });
        opcoesEl.querySelectorAll(".question-option__tesoura").forEach((t) => (t.disabled = true));
        const resultadoEl = listaEl.querySelector(`.resultado[data-qid="${CSS.escape(id)}"]`);
        const letraCorreta = String.fromCharCode(65 + q.correta);
        resultadoEl.innerHTML = `
          <div class="explanation-box explanation-box--${acertou ? "correta" : "incorreta"}">
            <strong style="color:${acertou ? "var(--color-success)" : "var(--color-danger)"}">${acertou ? `✓ Correta!` : `✕ Incorreta — gabarito ${letraCorreta}.`}</strong>
            <p style="margin-top:8px;white-space:pre-line;">${escapeHtml(q.comentario)}</p>
            <div class="comentario-extra">
              <button type="button" class="btn btn--ghost" style="padding:4px 0;min-height:auto;font-size:var(--fs-xs);">Comentário</button>
            </div>
            ${!acertou ? renderSeletorMotivoErro() : ""}
          </div>
        `;
        ligarBotaoComentarioExtra(resultadoEl.querySelector(".comentario-extra"), q);
        const respondidoEm = new Date().toISOString();
        const respostaId = `${q.id}-${Date.now()}`;
        await setItem("respostas", {
          id: respostaId,
          questaoId: q.id,
          temaId: q.temaId,
          tema: q.tema,
          categoria: q.especialidade,
          banca: q.banca,
          ano: q.ano,
          acertou,
          tempoMs: Date.now() - exibidoEm,
          tentativa: (indice.statusPorQuestao.get(q.id)?.tentativas || 0) + 1,
          respondidoEm,
        });
        if (!acertou) ligarSeletorMotivoErro(resultadoEl, (motivo) => registrarMotivoErro(respostaId, motivo));
        await registrarResultadoQuestao(q.id, acertou);
        registrarRespostaNoIndice(indice, q.id, acertou, respondidoEm);
        atualizarContagem();
        renderStats();
      });
    });
  }

  function ligarBotaoComentarioExtra(wrapEl, q) {
    const btn = wrapEl?.querySelector("button");
    if (!btn) return;
    btn.addEventListener("click", async () => {
      wrapEl.querySelector(".comentario-extra__erro")?.remove();
      btn.disabled = true;
      btn.textContent = "Gerando...";
      try {
        const letras = q.alternativas.map((_, i) => String.fromCharCode(65 + i));
        const texto = await comentarioIAQuestao({
          questaoId: q.id,
          pergunta: `Traga um comentário atualizado e mais aprofundado sobre esta questão, reforçando por que a alternativa correta está certa e apontando qualquer ponto do comentário original que esteja desatualizado ou mereça mais destaque frente às diretrizes atuais.`,
          contexto: `Tema: ${q.tema} (${q.especialidade})\nEnunciado: ${q.enunciado}\nAlternativas:\n${q.alternativas.map((a, i) => `${letras[i]}) ${a}`).join("\n")}\nCorreta: ${letras[q.correta]}\nComentário original: ${q.comentario}`,
          tarefa: "gerar um comentário atualizado e aprofundado sobre esta questão de residência médica, complementando a explicação já existente",
        });
        wrapEl.innerHTML = `<div class="ia-resposta" style="margin-top:8px;">${renderMarkdown(texto)}</div>`;
      } catch (err) {
        btn.disabled = false;
        btn.textContent = "Comentário";
        wrapEl.insertAdjacentHTML(
          "beforeend",
          `<p class="comentario-extra__erro" style="margin-top:8px;color:var(--color-danger);font-size:var(--fs-xs);">${escapeHtml(err.message)}</p>`
        );
      }
    });
  }

  function atualizarContagem() {
    if (!idsFiltrados.length) {
      contagemEl.textContent = "0 questões encontradas";
      return;
    }
    const totalPaginas = Math.max(1, Math.ceil(idsFiltrados.length / tamanhoLote));
    const inicio = (paginaAtual - 1) * tamanhoLote + 1;
    const fim = Math.min(idsFiltrados.length, paginaAtual * tamanhoLote);
    contagemEl.textContent = `${idsFiltrados.length} quest${idsFiltrados.length === 1 ? "ão" : "ões"} encontrada${idsFiltrados.length === 1 ? "" : "s"} · exibindo ${inicio}–${fim} (página ${paginaAtual} de ${totalPaginas})`;
  }

  function numerosPagina(atual, total) {
    const paginas = [];
    for (let p = 1; p <= total; p++) {
      if (p === 1 || p === total || (p >= atual - 1 && p <= atual + 1)) paginas.push(p);
      else if (paginas[paginas.length - 1] !== "...") paginas.push("...");
    }
    return paginas;
  }

  function renderPaginacao(totalPaginas) {
    if (totalPaginas <= 1) {
      paginacaoEl.innerHTML = "";
      return;
    }
    paginacaoEl.innerHTML = `
      <button type="button" class="pag-btn" data-pagina="${paginaAtual - 1}" ${paginaAtual <= 1 ? "disabled" : ""}>‹ Anterior</button>
      ${numerosPagina(paginaAtual, totalPaginas)
        .map((p) =>
          p === "..."
            ? `<span class="pag-reticencias">…</span>`
            : `<button type="button" class="pag-btn ${p === paginaAtual ? "is-active" : ""}" data-pagina="${p}">${p}</button>`
        )
        .join("")}
      <button type="button" class="pag-btn" data-pagina="${paginaAtual + 1}" ${paginaAtual >= totalPaginas ? "disabled" : ""}>Próxima ›</button>
    `;
  }

  // Cada renderização tem um número; se o usuário mudar de filtro/página
  // enquanto o conteúdo baixa, a renderização antiga é descartada.
  let renderAtual = 0;

  async function renderPagina() {
    const meu = ++renderAtual;
    const totalPaginas = Math.max(1, Math.ceil(idsFiltrados.length / tamanhoLote));
    if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
    if (paginaAtual < 1) paginaAtual = 1;
    const inicio = (paginaAtual - 1) * tamanhoLote;
    const lote = idsFiltrados.slice(inicio, inicio + tamanhoLote);
    if (lote.some((id) => indice.questoesPorId.get(id)?.completa === false)) {
      listaEl.innerHTML = Array.from({ length: Math.min(3, lote.length) }, skeletonCard).join("");
      try {
        await garantirConteudo(indice, lote);
      } catch {
        if (meu !== renderAtual) return;
        listaEl.innerHTML = `<div class="empty-state"><p>Não foi possível carregar estas questões. Verifique sua conexão.</p></div>`;
        return;
      }
      if (meu !== renderAtual) return;
    }
    listaEl.innerHTML = lote.map(renderCard).join("");
    lote.forEach(ligarEventosCard);
    atualizarContagem();
    renderPaginacao(totalPaginas);
    atualizarURL();
  }

  paginacaoEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pagina]");
    if (!btn || btn.disabled) return;
    const p = Number(btn.dataset.pagina);
    if (!p || p < 1) return;
    paginaAtual = p;
    renderPagina();
    listaEl.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Fase 6 — reflete os filtros ativos na URL via history.replaceState direto
  // (sem passar pelo router/navigate(), que forçaria um re-render completo da
  // view a cada mudança de filtro). Permite refresh/voltar sem perder o filtro.
  function atualizarURL() {
    const params = new URLSearchParams();
    if (filtroGrandeArea) params.set("area", filtroGrandeArea);
    if (filtroEspecialidade) params.set("categoria", filtroEspecialidade);
    if (filtroTemaId) params.set("temaId", filtroTemaId);
    if (filtroBanca.value !== "todas") params.set("banca", filtroBanca.value);
    if (filtroAno.value !== "todos") params.set("ano", filtroAno.value);
    if (valorNivel() !== "todos") params.set("nivel", valorNivel());
    if (filtroStatus !== STATUS.TODAS) params.set("status", filtroStatus);
    if (filtroFavoritas) params.set("favoritas", "1");
    if (filtroCurso) params.set("curso", "1");
    if (filtroBusca.value.trim()) params.set("busca", filtroBusca.value.trim());
    if (filtroOrdenacao.value !== ORDENACAO.RECENTES) params.set("ordenacao", filtroOrdenacao.value);
    if (filtroQuantidade.value !== "10") params.set("qtd", filtroQuantidade.value);
    if (paginaAtual > 1) params.set("pagina", String(paginaAtual));
    const caminho = window.location.hash.split("?")[0] || "#/residencia/questoes";
    const queryStr = params.toString();
    const novaURL = `${caminho}${queryStr ? `?${queryStr}` : ""}`;
    if (novaURL !== window.location.hash) history.replaceState(null, "", novaURL);
  }

  // Busca por texto: com especialidade/tema escolhido, baixa só aquela especialidade e
  // procura também no enunciado. Sem esse filtro, procura no nome do tema e nas questões
  // já abertas; baixar o banco inteiro para buscar no enunciado é uma escolha explícita.
  let buscaGlobalLiberada = false;
  const buscaGlobalEl = document.createElement("div");
  buscaGlobalEl.className = "questoes-busca-global";
  contagemEl.after(buscaGlobalEl);

  function renderAvisoBusca(filtros) {
    const escopoRestrito = Boolean(filtros.especialidade || filtros.temaId);
    if (!filtros.busca || escopoRestrito || buscaGlobalLiberada) {
      buscaGlobalEl.innerHTML = "";
      return;
    }
    buscaGlobalEl.innerHTML = `
      <p style="font-size:var(--fs-xs);color:var(--color-text-muted);margin-top:4px;">
        Buscando no nome do tema e nas questões já abertas. Escolha uma especialidade para buscar no enunciado dela, ou
        <button type="button" class="btn btn--ghost" id="questoes-busca-global-btn" style="padding:0;min-height:auto;font-size:inherit;">buscar no enunciado de todo o banco</button>.
      </p>`;
    buscaGlobalEl.querySelector("#questoes-busca-global-btn").addEventListener("click", () => {
      buscaGlobalLiberada = true;
      refazerFiltro();
    });
  }

  async function refazerFiltro(resetarPagina = true) {
    const filtros = filtrosAtuais();
    const escopoRestrito = Boolean(filtros.especialidade || filtros.temaId);
    if (filtros.busca && (escopoRestrito || buscaGlobalLiberada)) {
      const meu = ++renderAtual;
      contagemEl.textContent = "Carregando questões para a busca...";
      try {
        await garantirConteudoParaBusca(indice, escopoRestrito ? filtros : {});
      } catch {
        /* sem conexão: busca só no que já foi baixado (e no nome do tema) */
      }
      if (meu !== renderAtual) return;
    }
    renderAvisoBusca(filtros);
    idsFiltrados = filtrar(indice, filtros);
    if (resetarPagina) paginaAtual = 1;
    if (!idsFiltrados.length) {
      listaEl.innerHTML = `
        <div class="empty-state">
          <p>Nenhuma questão encontrada com esses filtros.</p>
          <button type="button" class="btn btn--secondary" id="questoes-limpar-vazio" style="margin-top:12px;">Limpar filtros</button>
        </div>`;
      container.querySelector("#questoes-limpar-vazio").addEventListener("click", () => {
        limparTudo();
        renderHierarquia();
        refazerFiltro();
      });
      contagemEl.textContent = "0 questões encontradas";
      paginacaoEl.innerHTML = "";
      atualizarURL();
      return;
    }
    renderPagina();
  }

  filtroBanca.addEventListener("change", () => {
    renderHierarquia();
    refazerFiltro();
  });

  filtroAno.addEventListener("change", () => {
    renderHierarquia();
    refazerFiltro();
  });

  filtroNivel.addEventListener("change", () => {
    filtroNivel.dataset.valor = filtroNivel.value;
    renderHierarquia();
    refazerFiltro();
  });

  filtroOrdenacao.addEventListener("change", () => {
    refazerFiltro();
  });

  filtroQuantidade.addEventListener("change", () => {
    tamanhoLote = filtroQuantidade.value === "todas" ? 100 : Number(filtroQuantidade.value);
    refazerFiltro();
  });

  let temporizadorBusca = null;
  filtroBusca.addEventListener("input", () => {
    clearTimeout(temporizadorBusca);
    temporizadorBusca = setTimeout(() => {
      renderHierarquia();
      refazerFiltro();
    }, 300);
  });

  renderHierarquia();
  refazerFiltro(false);

  renderPainelOffline(container.querySelector("#questoes-offline"), {
    especialidadesSemana: focoCurso ? [...new Set(focoCurso.temasSemana.map((t) => t.categoria).filter(Boolean))] : [],
    semana: focoCurso?.semana ?? null,
    especialidadeAtual: filtroEspecialidade || null,
    todasEspecialidades: especialidadesDe(indice),
  });
}
