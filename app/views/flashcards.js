import { escapeHtml, fetchJsonCached, renderImagemEstudo } from "../utils.js";
import {
  getFilaRevisao,
  resumoDosBaralhos,
  previsaoProximosDias,
  ordemDaSessao,
  registrarRevisaoFlashcard,
  desfazerRevisaoFlashcard,
  proximoEstado,
  rotuloIntervalo,
  dominioPorTema,
  cardsDificeis,
  todosOsFlashcards,
  RESPOSTAS,
  BARALHO_CURSO,
  BARALHO_SESPE,
  BARALHO_ENAMED,
  BARALHO_ERROS,
  BARALHO_DIFICEIS,
  BARALHO_QUESTOES,
} from "../flashcards.js";
import { getFocoCurso } from "../focoCurso.js";
import { AREA_POR_CATEGORIA } from "../areas.js";

const CHAVE_NOVOS_POR_SESSAO = "medconduta:flashcards_novos_por_sessao";
const OPCOES_NOVOS = [10, 20, 30, 50];
/** Quantos cards depois o card errado volta na mesma sessão. */
const VOLTA_DEPOIS_DE = 4;
/** Tempo médio por card (segundos) para a estimativa da sessão. */
const SEGUNDOS_POR_REVISAO = 10;
const SEGUNDOS_POR_NOVO = 18;

function lerNovosPorSessao() {
  try {
    const valor = Number(localStorage.getItem(CHAVE_NOVOS_POR_SESSAO));
    return OPCOES_NOVOS.includes(valor) ? valor : 20;
  } catch {
    return 20;
  }
}

function salvarNovosPorSessao(valor) {
  try {
    localStorage.setItem(CHAVE_NOVOS_POR_SESSAO, String(valor));
  } catch {
    /* preferência só deste aparelho — sem localStorage, volta ao padrão */
  }
}

const BARALHOS = {
  [BARALHO_CURSO]: { nome: "Curso", sigla: "CU", cor: "cat-1" },
  todos: { nome: "Todos os cards", sigla: "TD", cor: "cat-2", desc: "Todos os temas, começando pelos que mais caem na prova." },
  [BARALHO_SESPE]: { nome: "Mais cobrados SES-PE", sigla: "PE", cor: "cat-3", desc: "Temas que a IAUPE/SES-PE mais cobra, do mais cobrado para o menos." },
  [BARALHO_ENAMED]: { nome: "Mais cobrados ENAMED", sigla: "EN", cor: "cat-5", desc: "Temas que o ENAMED e o ENARE mais cobram (mesma matriz)." },
  [BARALHO_ERROS]: { nome: "Temas que errei", sigla: "TE", cor: "cat-4", desc: "Temas das questões que você errou, do que mais erra para o menos." },
  [BARALHO_DIFICEIS]: { nome: "Mais esquecidos", sigla: "ME", cor: "danger", desc: "Cards que você já esqueceu duas vezes ou mais." },
  [BARALHO_QUESTOES]: { nome: "Das minhas questões", sigla: "MQ", cor: "cat-1", desc: "Cards antigos gerados a partir das suas questões." },
};

const BOTOES = {
  errei: { rotulo: "Errei", tecla: "1" },
  dificil: { rotulo: "Difícil", tecla: "2" },
  bom: { rotulo: "Bom", tecla: "3" },
  facil: { rotulo: "Fácil", tecla: "4" },
};

const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** Frente de card de lacuna: {{termo}} vira um espaço até mostrar a resposta. */
function renderLacuna(texto, revelada) {
  return escapeHtml(texto).replace(/\{\{(.+?)\}\}/g, (_, termo) =>
    revelada ? `<mark class="fc-lacuna fc-lacuna--revelada">${termo}</mark>` : `<span class="fc-lacuna" aria-label="lacuna">${"_".repeat(Math.max(5, Math.min(14, termo.length)))}</span>`
  );
}

function plural(n, um, varios) {
  return `${n} ${n === 1 ? um : varios}`;
}

function minutos(segundos) {
  const m = Math.max(1, Math.round(segundos / 60));
  return `~${m} min`;
}

export async function renderFlashcards(container, params, query = {}) {
  let estado = "config"; // config | revisando | resumo
  const temaIdFiltro = query.tema || null;
  // Com o Curso ativo, o baralho padrão é o do Curso (temas da semana + já estudados).
  const focoCurso = temaIdFiltro ? null : await getFocoCurso().catch(() => null);
  const temNoAparelho = (await todosOsFlashcards()).some((c) => c.origem === "questao");
  const baralhosValidos = [
    ...(focoCurso ? [BARALHO_CURSO] : []),
    "todos",
    BARALHO_SESPE,
    BARALHO_ENAMED,
    BARALHO_ERROS,
    BARALHO_DIFICEIS,
    ...(temNoAparelho ? [BARALHO_QUESTOES] : []),
  ];
  let baralho = baralhosValidos.includes(query.baralho) ? query.baralho : focoCurso && !temaIdFiltro ? BARALHO_CURSO : "todos";
  let area = query.area || "";
  let novosPorSessao = lerNovosPorSessao();
  let fila = [];
  let indiceAtual = 0;
  let mostrandoVerso = false;
  let animarEntrada = true;
  let jaAvaliados = new Set(); // cards que voltaram na mesma sessão não mexem de novo no intervalo
  let historico = []; // pilha para desfazer: { fila, indice, cardId, anterior, resposta, contou }
  let errados = new Map(); // cardId -> card, para a lista do fim da sessão
  let inicioSessao = 0;
  const resultado = { errei: 0, dificil: 0, bom: 0, facil: 0 };
  let temaPorId = new Map();

  async function montar() {
    if (estado === "config") return montarConfig();
    if (estado === "revisando") return montarRevisao();
    return montarResumo();
  }

  function categoriasDaArea(temas) {
    if (!area) return null;
    if (area.startsWith("cat:")) return new Set([area.slice(4)]);
    return new Set(temas.map((t) => t.categoria).filter((c) => (AREA_POR_CATEGORIA[c] || "Outros") === area));
  }

  function seletorArea(temas) {
    const porArea = new Map();
    for (const c of new Set(temas.map((t) => t.categoria))) {
      const a = AREA_POR_CATEGORIA[c] || "Outros";
      if (!porArea.has(a)) porArea.set(a, []);
      porArea.get(a).push(c);
    }
    return `
      <div class="field fc-filtro">
        <label for="fc-area">Área</label>
        <select id="fc-area">
          <option value="">Todas as áreas</option>
          ${[...porArea.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(
              ([a, cats]) => `<optgroup label="${escapeHtml(a)}">
                <option value="${escapeHtml(a)}"${area === a ? " selected" : ""}>${escapeHtml(a)} — tudo</option>
                ${cats.length > 1 ? cats.sort().map((c) => `<option value="cat:${escapeHtml(c)}"${area === `cat:${c}` ? " selected" : ""}>${escapeHtml(c)}</option>`).join("") : ""}
              </optgroup>`
            )
            .join("")}
        </select>
      </div>`;
  }

  function contadores({ novos, reaprender, revisar }, classe = "") {
    return `<div class="fc-contadores ${classe}">
      <span class="fc-cont fc-cont--novo" title="Cards novos"><b>${novos}</b> novos</span>
      <span class="fc-cont fc-cont--reaprender" title="Cards que você errou da última vez"><b>${reaprender}</b> reaprender</span>
      <span class="fc-cont fc-cont--revisar" title="Revisões que vencem hoje"><b>${revisar}</b> revisar</span>
    </div>`;
  }

  function linhaBaralho(chave, resumo) {
    const info = BARALHOS[chave];
    const ativo = baralho === chave;
    const nome = chave === BARALHO_CURSO ? `Curso — semana ${focoCurso.semana}` : info.nome;
    const desc = chave === BARALHO_CURSO ? "Temas da semana atual e os do Curso que você já estudou." : info.desc;
    const r = resumo?.[chave] || { revisoes: 0, novos: 0, total: 0 };
    return `<button type="button" class="fc-baralho${ativo ? " is-active" : ""}" data-baralho="${chave}" aria-pressed="${ativo}">
      <span class="fc-baralho__sigla fc-baralho__sigla--${info.cor}" aria-hidden="true">${info.sigla}</span>
      <span class="fc-baralho__texto">
        <span class="fc-baralho__nome">${escapeHtml(nome)}</span>
        <span class="fc-baralho__desc">${escapeHtml(desc)} · ${plural(r.total, "card", "cards")}</span>
      </span>
      <span class="fc-baralho__nums">
        <span class="fc-baralho__num fc-baralho__num--revisar${r.revisoes ? "" : " is-zero"}" title="Revisões para hoje">${r.revisoes}</span>
        <span class="fc-baralho__num fc-baralho__num--novo${r.novos ? "" : " is-zero"}" title="Cards novos">${r.novos}</span>
      </span>
    </button>`;
  }

  function graficoPrevisao(previsao, hoje) {
    const max = Math.max(hoje, ...previsao, 1);
    const dia0 = new Date();
    const colunas = [{ rotulo: "hoje", n: hoje, hoje: true }].concat(
      previsao.map((n, i) => {
        const d = new Date(dia0);
        d.setDate(d.getDate() + i + 1);
        return { rotulo: i === 0 ? "amanhã" : DIAS_SEMANA[d.getDay()], n };
      })
    );
    return `<div class="fc-previsao" role="img" aria-label="Revisões nos próximos dias: ${colunas.map((c) => `${c.rotulo} ${c.n}`).join(", ")}">
      ${colunas
        .map(
          (c) => `<div class="fc-previsao__col" title="${c.rotulo}: ${plural(c.n, "revisão", "revisões")}">
        <span class="fc-previsao__n">${c.n || ""}</span>
        <span class="fc-previsao__barra${c.hoje ? " is-hoje" : ""}" style="height:${c.n ? Math.max(6, Math.round((c.n / max) * 56)) : 2}px"></span>
        <span class="fc-previsao__dia">${c.rotulo}</span>
      </div>`
        )
        .join("")}
    </div>`;
  }

  async function montarConfig() {
    const temas = await fetchJsonCached("data/temas.json");
    temaPorId = new Map(temas.map((t) => [t.id, t]));
    const opcoesFila = {
      temaId: temaIdFiltro || undefined,
      categorias: temaIdFiltro ? null : categoriasDaArea(temas),
      temaIdsCurso: focoCurso?.temaIdsCurso,
      temaIdsPrioritarios: focoCurso?.temaIdsSemana,
    };
    const [{ revisoes, reaprender, novos, futuros, total, itens }, resumo] = await Promise.all([
      getFilaRevisao({ ...opcoesFila, baralho }),
      temaIdFiltro ? Promise.resolve(null) : resumoDosBaralhos(baralhosValidos, opcoesFila),
    ]);

    const tema = temaIdFiltro ? temaPorId.get(temaIdFiltro) : null;
    const novosDaSessao = Math.min(novos.length, novosPorSessao);
    const tamanhoSessao = revisoes.length + novosDaSessao;
    const dominio = dominioPorTema(itens);
    const dificeis = cardsDificeis(itens);
    const dominados = dominio.reduce((s, t) => s + t.dominados, 0);
    const vistos = dominio.reduce((s, t) => s + t.vistos, 0);
    const previsao = previsaoProximosDias(itens);
    const segundos = revisoes.length * SEGUNDOS_POR_REVISAO + novosDaSessao * SEGUNDOS_POR_NOVO;
    const nomeBaralho = baralho === BARALHO_CURSO ? `Curso — semana ${focoCurso.semana}` : BARALHOS[baralho]?.nome || "Todos os cards";

    const vazio =
      baralho === BARALHO_ERROS
        ? `<h2>Nenhum tema errado com cards ainda</h2><p>Quando você errar questões em Questões ou Simulados, os cards desses temas aparecem aqui.</p>`
        : baralho === BARALHO_DIFICEIS
        ? `<h2>Nenhum card difícil</h2><p>Os cards que você esquecer duas vezes ou mais vêm para cá.</p>`
        : baralho === BARALHO_CURSO
        ? `<h2>Sem flashcards para os temas do Curso ainda</h2><p>Os temas da semana ${focoCurso.semana} ainda não têm cards. Use "Todos os cards" enquanto isso.</p>`
        : `<h2>Ainda sem flashcards ${tema ? "para este tema" : "neste filtro"}</h2><p>Escolha outro baralho ou outra área.</p>`;

    container.innerHTML = `
      <div class="main__container fc-inicio" id="fc-config">
        <div class="page-header">
          <div class="page-header__eyebrow">Residência — Flashcards</div>
          <h1>${tema ? `Flashcards — ${escapeHtml(tema.titulo)}` : "Flashcards"}</h1>
        </div>

        <section class="card fc-hoje" aria-labelledby="fc-hoje-titulo">
          <div class="fc-hoje__topo">
            <div>
              <div class="fc-hoje__rotulo">Para hoje</div>
              <h2 class="fc-hoje__titulo" id="fc-hoje-titulo">${escapeHtml(tema ? tema.titulo : nomeBaralho)}</h2>
            </div>
            <div class="fc-hoje__dominio" title="Cards com intervalo de 21 dias ou mais">
              <span class="fc-hoje__pct">${total ? Math.round((dominados / total) * 100) : 0}%</span>
              <span class="fc-hoje__pct-rotulo">dominados<br />${dominados} de ${total}</span>
            </div>
          </div>
          ${contadores({ novos: novosDaSessao, reaprender: reaprender.length, revisar: revisoes.length - reaprender.length })}
          ${
            tamanhoSessao
              ? `<button class="btn btn--primary fc-hoje__estudar" id="btn-revisar">Estudar ${plural(tamanhoSessao, "card", "cards")} <span class="fc-hoje__tempo">${minutos(segundos)}</span></button>`
              : `<div class="empty-state fc-hoje__vazio">${total ? `<h2>Tudo revisado por hoje ✓</h2><p>${novos.length ? "" : "Nenhum card vencido agora. "}Volte amanhã: ${plural(previsao[0], "revisão espera", "revisões esperam")} por você.</p>` : vazio}</div>`
          }
          <div class="fc-hoje__meta">${plural(vistos, "card visto", "cards vistos")} · ${plural(novos.length, "novo restante", "novos restantes")} · ${plural(futuros.length, "em dia", "em dia")}</div>
          ${vistos ? `<div class="fc-hoje__prev"><div class="fc-secao-titulo">Revisões dos próximos dias</div>${graficoPrevisao(previsao, revisoes.length)}</div>` : ""}
        </section>

        ${
          tema
            ? ""
            : `<h2 class="fc-secao-titulo fc-secao-titulo--grande">Baralhos</h2>
        <div class="fc-baralhos" role="group" aria-label="Baralho">
          ${baralhosValidos.map((b) => linhaBaralho(b, resumo)).join("")}
        </div>
        <div class="fc-legenda"><span class="fc-baralho__num fc-baralho__num--revisar">0</span> revisar hoje <span class="fc-baralho__num fc-baralho__num--novo">0</span> novos</div>`
        }

        <div class="fc-filtros">
          ${tema ? "" : seletorArea(temas)}
          <div class="field fc-filtro">
            <label for="novos-por-sessao">Novos por sessão</label>
            <select id="novos-por-sessao">
              ${OPCOES_NOVOS.map((n) => `<option value="${n}"${n === novosPorSessao ? " selected" : ""}>${n} novos</option>`).join("")}
            </select>
          </div>
        </div>

        ${
          dificeis.length
            ? `<details class="card fc-painel" open>
          <summary><strong>Cards que você mais esquece</strong> <span class="badge badge--danger">${dificeis.length}</span></summary>
          <ul class="fc-dificeis">
            ${dificeis
              .map(
                ({ card, estado: e }) => `<li>
              <span class="fc-dificeis__frente">${escapeHtml(card.frente.replace(/\{\{(.+?)\}\}/g, "___").slice(0, 140))}</span>
              <span class="fc-dificeis__meta">${escapeHtml(temaPorId.get(card.temaId)?.titulo || "")} · esqueceu ${e.erros}×</span>
            </li>`
              )
              .join("")}
          </ul>
          ${baralho === BARALHO_DIFICEIS ? "" : `<button type="button" class="btn btn--secondary" data-baralho="${BARALHO_DIFICEIS}">Estudar os mais esquecidos</button>`}
        </details>`
            : ""
        }

        ${
          !tema && dominio.length
            ? `<details class="card fc-painel"${dominio.length <= 12 ? " open" : ""}>
          <summary><strong>Domínio por tema</strong> <span class="fc-painel__dica">${dominio.length} temas · o menos dominado primeiro</span></summary>
          <ul class="fc-dominio">
            ${dominio
              .map((t) => {
                const pct = Math.round((t.dominados / t.total) * 100);
                const titulo = temaPorId.get(t.temaId)?.titulo || t.temaId;
                return `<li>
              <div class="fc-dominio__linha">
                <a href="#/residencia/flashcards?tema=${encodeURIComponent(t.temaId)}" class="fc-dominio__titulo">${escapeHtml(titulo)}</a>
                <span class="fc-dominio__num">${pct}% · ${t.vistos}/${t.total} vistos</span>
              </div>
              <div class="fc-barra" role="img" aria-label="${pct}% dominado"><span style="width:${pct}%"></span></div>
            </li>`;
              })
              .join("")}
          </ul>
        </details>`
            : ""
        }
        <details class="card fc-painel fc-como">
          <summary><strong>Como funciona a revisão</strong></summary>
          <ul>
            <li><b>Errei</b>: o card volta daqui a ${VOLTA_DEPOIS_DE} cards nesta sessão e de novo amanhã.</li>
            <li><b>Difícil</b>: lembrou com esforço; o intervalo cresce pouco.</li>
            <li><b>Bom</b>: lembrou; o intervalo multiplica (1 → 3 → 8 → 20 dias…).</li>
            <li><b>Fácil</b>: sabia de cara; o card some por mais tempo.</li>
          </ul>
          <p>Cada botão mostra quando o card volta. Os cards vencem por dia, então tudo o que vence hoje aparece a qualquer hora. Nenhum card fica mais de 90 dias sem voltar. Errou sem querer? Use <b>Desfazer</b>.</p>
        </details>
        ${tema ? `<a class="btn btn--ghost" href="#/residencia/conteudo/${tema.id}" style="margin-top:12px;">← Voltar para ${escapeHtml(tema.titulo)}</a>` : ""}
      </div>
    `;

    container.querySelectorAll("[data-baralho]").forEach((botao) =>
      botao.addEventListener("click", () => {
        if (baralho === botao.dataset.baralho) return;
        baralho = botao.dataset.baralho;
        montar().then(() => container.querySelector(".fc-hoje")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
      })
    );

    container.querySelector("#fc-area")?.addEventListener("change", (e) => {
      area = e.target.value;
      montar();
    });

    container.querySelector("#novos-por-sessao")?.addEventListener("change", (e) => {
      novosPorSessao = Number(e.target.value);
      salvarNovosPorSessao(novosPorSessao);
      montar();
    });

    container.querySelector("#btn-revisar")?.addEventListener("click", () => {
      fila = ordemDaSessao(revisoes, novos.slice(0, novosDaSessao));
      indiceAtual = 0;
      mostrandoVerso = false;
      animarEntrada = true;
      jaAvaliados = new Set();
      historico = [];
      errados = new Map();
      inicioSessao = Date.now();
      for (const k of RESPOSTAS) resultado[k] = 0;
      estado = "revisando";
      ligarTeclado();
      montar();
      window.scrollTo({ top: 0 });
    });
  }

  /** O que falta na sessão a partir do card atual, para os contadores do topo. */
  function restantes() {
    const vistos = new Set();
    const r = { novos: 0, reaprender: 0, revisar: 0 };
    for (let i = indiceAtual; i < fila.length; i++) {
      const it = fila[i];
      if (vistos.has(it.card.id)) continue;
      vistos.add(it.card.id);
      if (it.repeticao || (it.estado && it.estado.lastQuality != null && it.estado.lastQuality < 3)) r.reaprender += 1;
      else if (!it.estado) r.novos += 1;
      else r.revisar += 1;
    }
    return r;
  }

  function montarRevisao() {
    const item = fila[indiceAtual];
    const { card, estado: estadoCard, repeticao } = item;
    const temaDoCard = temaPorId.get(card.temaId);
    const lacuna = card.tipo === "lacuna";
    const textoLongo = card.origem === "questao";
    const frente = lacuna ? renderLacuna(card.frente, mostrandoVerso) : escapeHtml(card.frente);
    const unicos = new Set(fila.map((i) => i.card.id)).size;
    const feitos = jaAvaliados.size;
    const etiqueta = repeticao ? "De novo" : !estadoCard ? "Novo" : estadoCard.lastQuality != null && estadoCard.lastQuality < 3 ? "Reaprender" : "Revisão";
    const classeEtiqueta = repeticao || etiqueta === "Reaprender" ? "reaprender" : !estadoCard ? "novo" : "revisar";
    const area = temaDoCard ? AREA_POR_CATEGORIA[temaDoCard.categoria] || temaDoCard.categoria : "";
    // Card que voltou na sessão: o intervalo já foi marcado na 1ª resposta,
    // então os botões só dizem se ele volta de novo nesta sessão.
    const jaContou = jaAvaliados.has(card.id);

    container.innerHTML = `
      <div class="main__container fc-sessao">
        <div class="fc-topo">
          <button type="button" class="fc-topo__btn" id="btn-encerrar" aria-label="Encerrar sessão" title="Encerrar sessão (Esc)">✕</button>
          <div class="fc-topo__meio">
            <div class="fc-progresso" role="progressbar" aria-valuemin="0" aria-valuemax="${unicos}" aria-valuenow="${feitos}"><span style="width:${Math.round((feitos / unicos) * 100)}%"></span></div>
            <div class="fc-topo__conta">Card ${indiceAtual + 1} de ${fila.length}</div>
          </div>
          <button type="button" class="fc-topo__btn" id="btn-desfazer" aria-label="Desfazer a última resposta" title="Desfazer (Z)"${historico.length ? "" : " disabled"}>↶</button>
        </div>
        ${contadores(restantes(), "fc-contadores--sessao")}

        <article class="fc-card${mostrandoVerso ? " fc-card--verso" : " fc-card--frente"}${animarEntrada ? " fc-card--entra" : ""}${mostrandoVerso && !animarEntrada ? " fc-card--vira" : ""}" id="fc-card" aria-live="polite">
          <div class="fc-card__tags">
            <span class="fc-etiqueta fc-etiqueta--${classeEtiqueta}">${etiqueta}</span>
            ${area ? `<span class="fc-card__area">${escapeHtml(area)}</span>` : ""}
            ${card.fonteQuestao || card.banca ? `<span class="fc-card__fonte">${escapeHtml(card.fonteQuestao || card.banca)}</span>` : ""}
          </div>
          <div class="fc-card__tema">${temaDoCard ? escapeHtml(temaDoCard.titulo) : ""}</div>
          <div class="fc-card__corpo">
            ${card.imagem ? renderImagemEstudo(card.imagem) : ""}
            <p class="fc-card__frente${textoLongo ? " fc-card__frente--longo" : ""}${mostrandoVerso ? " fc-card__frente--pequena" : ""}">${frente}</p>
            ${
              mostrandoVerso
                ? `<div class="fc-card__verso">
              <div class="fc-card__rotulo">Resposta</div>
              ${card.verso ? `<p class="${textoLongo ? "fc-card__frente--longo" : card.verso.length > 110 ? "fc-card__verso--longo" : ""}">${escapeHtml(card.verso)}</p>` : ""}
              ${temaDoCard ? `<a class="fc-card__resumo" href="#/residencia/conteudo/${encodeURIComponent(card.temaId)}" target="_blank" rel="noopener">Ver no resumo ↗</a>` : ""}
            </div>`
                : `<div class="fc-card__toque">Toque para ver a resposta</div>`
            }
          </div>
          <div class="fc-card__selo fc-card__selo--errei" aria-hidden="true">Errei</div>
          <div class="fc-card__selo fc-card__selo--bom" aria-hidden="true">Bom</div>
        </article>

        <div class="fc-acoes">
          ${
            mostrandoVerso
              ? `<div class="fc-respostas">
            ${RESPOSTAS.map((r) => {
              const prox = jaContou ? null : proximoEstado(estadoCard, r, card.id);
              const quando = r === "errei" ? "agora" : jaContou ? "ok" : rotuloIntervalo(prox.interval);
              return `<button class="fc-resp fc-resp--${r}" id="btn-${r}" data-resposta="${r}">
                <span class="fc-resp__quando">${quando}</span>
                <span class="fc-resp__rotulo">${BOTOES[r].rotulo}</span>
                <kbd>${BOTOES[r].tecla}</kbd>
              </button>`;
            }).join("")}
          </div>`
              : `<button class="btn btn--primary fc-mostrar" id="btn-mostrar">Mostrar resposta <kbd>espaço</kbd></button>`
          }
        </div>
        <p class="fc-dica">${mostrandoVerso ? "Deslize o card: esquerda = Errei · direita = Bom" : "Toque no card para virar"}</p>
      </div>
    `;
    animarEntrada = false;

    container.querySelector("#btn-mostrar")?.addEventListener("click", mostrar);
    container.querySelectorAll("[data-resposta]").forEach((b) => b.addEventListener("click", () => avaliar(b.dataset.resposta)));
    container.querySelector("#btn-encerrar").addEventListener("click", encerrar);
    container.querySelector("#btn-desfazer").addEventListener("click", desfazer);
    ligarToque(container.querySelector("#fc-card"));
  }

  function encerrar() {
    estado = "resumo";
    montar();
  }

  function mostrar() {
    if (estado !== "revisando" || mostrandoVerso) return;
    mostrandoVerso = true;
    montarRevisao();
  }

  function ligarToque(el) {
    let x0 = null;
    let y0 = null;
    let arrastando = false;
    el.addEventListener(
      "touchstart",
      (e) => {
        x0 = e.touches[0].clientX;
        y0 = e.touches[0].clientY;
        arrastando = false;
      },
      { passive: true }
    );
    el.addEventListener(
      "touchmove",
      (e) => {
        if (x0 === null || !mostrandoVerso) return;
        const dx = e.touches[0].clientX - x0;
        const dy = e.touches[0].clientY - y0;
        if (!arrastando && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) arrastando = true;
        if (!arrastando) return;
        el.style.transition = "none";
        el.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`;
        el.classList.toggle("is-errei", dx < -40);
        el.classList.toggle("is-bom", dx > 40);
      },
      { passive: true }
    );
    el.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      el.style.transition = "";
      if (mostrandoVerso && Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        el.style.transform = `translateX(${dx < 0 ? -120 : 120}vw) rotate(${dx < 0 ? -12 : 12}deg)`;
        setTimeout(() => avaliar(dx < 0 ? "errei" : "bom"), 160);
      } else {
        el.style.transform = "";
        el.classList.remove("is-errei", "is-bom");
      }
    });
    el.addEventListener("click", (e) => {
      if (e.target.closest("a, button")) return;
      mostrar();
    });
  }

  function aoTeclar(e) {
    if (!container.isConnected || estado !== "revisando") {
      document.removeEventListener("keydown", aoTeclar);
      return;
    }
    if (e.target.closest?.("input, select, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!mostrandoVerso && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      mostrar();
    } else if (mostrandoVerso && ["1", "2", "3", "4"].includes(e.key)) {
      e.preventDefault();
      avaliar(RESPOSTAS[Number(e.key) - 1]);
    } else if (mostrandoVerso && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      avaliar("bom");
    } else if (e.key === "z" || e.key === "Z" || e.key === "Backspace") {
      e.preventDefault();
      desfazer();
    } else if (e.key === "Escape") {
      encerrar();
    }
  }

  function ligarTeclado() {
    document.removeEventListener("keydown", aoTeclar);
    document.addEventListener("keydown", aoTeclar);
  }

  let ocupado = false;
  async function avaliar(resposta) {
    if (ocupado || estado !== "revisando" || !mostrandoVerso) return;
    ocupado = true;
    try {
      const item = fila[indiceAtual];
      const passo = { fila: [...fila], indice: indiceAtual, cardId: item.card.id, anterior: null, resposta, contou: false, erroNovo: false };
      // Só a primeira resposta da sessão conta para o intervalo; o card errado
      // volta algumas posições depois até a pessoa lembrar.
      if (!jaAvaliados.has(item.card.id)) {
        const { anterior } = await registrarRevisaoFlashcard(item.card.id, resposta);
        passo.anterior = anterior;
        passo.contou = true;
        jaAvaliados.add(item.card.id);
        resultado[resposta] += 1;
        if (resposta === "errei" && !errados.has(item.card.id)) {
          errados.set(item.card.id, item.card);
          passo.erroNovo = true;
        }
      }
      if (resposta === "errei") fila.splice(Math.min(fila.length, indiceAtual + 1 + VOLTA_DEPOIS_DE), 0, { ...item, repeticao: true });
      historico.push(passo);
      indiceAtual += 1;
      mostrandoVerso = false;
      animarEntrada = true;
      if (indiceAtual >= fila.length) estado = "resumo";
      await montar();
    } finally {
      ocupado = false;
    }
  }

  async function desfazer() {
    if (ocupado || !historico.length) return;
    ocupado = true;
    try {
      const passo = historico.pop();
      if (passo.contou) {
        await desfazerRevisaoFlashcard(passo.cardId, passo.anterior);
        jaAvaliados.delete(passo.cardId);
        resultado[passo.resposta] -= 1;
        if (passo.erroNovo) errados.delete(passo.cardId);
      }
      fila = passo.fila;
      indiceAtual = passo.indice;
      mostrandoVerso = true;
      animarEntrada = true;
      estado = "revisando";
      ligarTeclado();
      await montar();
    } finally {
      ocupado = false;
    }
  }

  async function montarResumo() {
    document.removeEventListener("keydown", aoTeclar);
    const respondidos = RESPOSTAS.reduce((s, k) => s + resultado[k], 0);
    const lembrados = respondidos - resultado.errei;
    const pct = respondidos ? Math.round((lembrados / respondidos) * 100) : 0;
    const duracao = Math.max(0, Math.round((Date.now() - inicioSessao) / 1000));
    const tempo = duracao >= 60 ? `${Math.round(duracao / 60)} min` : `${duracao} s`;
    const temas = await fetchJsonCached("data/temas.json");
    const { itens, revisoes, novos } = await getFilaRevisao({
      temaId: temaIdFiltro || undefined,
      baralho,
      categorias: temaIdFiltro ? null : categoriasDaArea(temas),
      temaIdsCurso: focoCurso?.temaIdsCurso,
      temaIdsPrioritarios: focoCurso?.temaIdsSemana,
    });
    const amanha = previsaoProximosDias(itens, 1)[0];
    const aindaHoje = revisoes.length + Math.min(novos.length, novosPorSessao);

    container.innerHTML = `
      <div class="main__container fc-fim">
        <div class="page-header">
          <div class="page-header__eyebrow">Residência — Flashcards</div>
          <h1>${respondidos ? "Sessão concluída" : "Sessão encerrada"}</h1>
        </div>
        <section class="card fc-fim__hero">
          <div class="fc-fim__pct" style="--pct:${pct}">
            <span><b>${pct}%</b><small>lembrados</small></span>
          </div>
          <div class="fc-fim__info">
            <p><b>${plural(respondidos, "card respondido", "cards respondidos")}</b> em ${tempo}.</p>
            <p>${amanha ? `Amanhã: ${plural(amanha, "revisão", "revisões")}.` : "Nada marcado para amanhã ainda."}</p>
          </div>
        </section>
        <div class="fc-fim__resps">
          ${RESPOSTAS.map((r) => `<div class="fc-fim__resp fc-fim__resp--${r}"><b>${resultado[r]}</b><span>${BOTOES[r].rotulo}</span></div>`).join("")}
        </div>
        ${
          errados.size
            ? `<details class="card fc-painel" open>
          <summary><strong>Cards que você errou</strong> <span class="badge badge--danger">${errados.size}</span> <span class="fc-painel__dica">voltam amanhã</span></summary>
          <ul class="fc-errados">
            ${[...errados.values()]
              .map(
                (c) => `<li>
              <span class="fc-errados__frente">${c.tipo === "lacuna" ? renderLacuna(c.frente, true) : escapeHtml(c.frente)}</span>
              ${c.verso ? `<span class="fc-errados__verso">${escapeHtml(c.verso)}</span>` : ""}
              ${temaPorId.get(c.temaId) ? `<a href="#/residencia/conteudo/${encodeURIComponent(c.temaId)}" class="fc-errados__tema">${escapeHtml(temaPorId.get(c.temaId).titulo)} ↗</a>` : ""}
            </li>`
              )
              .join("")}
          </ul>
        </details>`
            : ""
        }
        <div class="btn-row fc-fim__botoes">
          ${aindaHoje ? `<button class="btn btn--primary" id="btn-continuar">Continuar: mais ${plural(aindaHoje, "card", "cards")}</button>` : ""}
          <button class="btn ${aindaHoje ? "btn--secondary" : "btn--primary"}" id="btn-voltar">Voltar aos baralhos</button>
        </div>
      </div>
    `;
    container.querySelector("#btn-voltar").addEventListener("click", () => {
      estado = "config";
      montar();
    });
    container.querySelector("#btn-continuar")?.addEventListener("click", async () => {
      estado = "config";
      await montar();
      container.querySelector("#btn-revisar")?.click();
    });
  }

  await montar();
}
