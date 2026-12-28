import { escapeHtml, escapeHtmlInline, renderImagensQuestao } from "../utils.js";
import {
  TAMANHOS_DISPONIVEIS,
  TAMANHO_PADRAO,
  MIN_POR_QUESTAO,
  selecionarQuestoesSimulado,
  selecionarQuestoesSimuladoEstrategico,
  listarProvasCompletas,
  selecionarProvaCompleta,
  registrarResultadoSimulado,
  getHistoricoSimulados,
} from "../simulados.js";
import { carregarFavoritos, alternarFavorito } from "../favoritos.js";
import { icon } from "../components/icons.js";
import { ligarGrifo } from "../components/grifo.js";
import { renderSeloNivel } from "../bancoQuestoes.js";
import { renderSeletorMotivoErro, ligarSeletorMotivoErro, registrarMotivoErro } from "../motivoErro.js";
import { getEmail } from "../auth.js";

// Simulado em andamento fica guardado no aparelho: sair da tela, dar F5 ou a
// versão nova do site pedir login de novo não perde as respostas marcadas.
// O relógio fica parado enquanto a pessoa está fora do simulado.
const chaveAndamento = () => `medconduta:simulado-andamento:${getEmail() || "anonimo"}`;

function lerAndamento() {
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveAndamento()) || "null");
    return salvo?.questoes?.length ? salvo : null;
  } catch {
    return null;
  }
}

function apagarAndamento() {
  try {
    localStorage.removeItem(chaveAndamento());
  } catch {
    /* sem espaço ou modo privado: nada a apagar */
  }
}

/** " · R+ Cirurgia" para provas de R+; nada para R1/acesso direto (o padrão). */
function rotuloRMais(prova) {
  return prova && prova.startsWith("R+") ? ` · ${escapeHtml(prova.replace(" — ", " "))}` : "";
}

export async function renderSimulados(container) {
  let estado = "config"; // config | rodando | resultado
  let tamanhoEscolhido = TAMANHO_PADRAO;
  let tipoEscolhido = "completo"; // completo | estrategico | prova
  let provaEscolhida = null; // chave da prova real (instituição|edição|prova) no tipo "prova"
  let provaAtual = null; // { instituicao, edicao, anuladas } da prova em andamento
  let categoriasEstrategicas = [];
  let questoes = [];
  const respostasPorQuestaoId = new Map();
  let indiceAtual = 0;
  let segundosRestantes = 0;
  let iniciadoEm = null;
  let intervalId = null;
  let resultado = null;
  let finalizando = false;

  function salvarAndamento() {
    if (estado !== "rodando" || !questoes.length) return;
    try {
      localStorage.setItem(
        chaveAndamento(),
        JSON.stringify({
          tipoEscolhido,
          tamanhoEscolhido,
          provaAtual,
          categoriasEstrategicas,
          questoes,
          respostas: [...respostasPorQuestaoId.entries()],
          indiceAtual,
          segundosRestantes,
          iniciadoEm,
          salvoEm: new Date().toISOString(),
        })
      );
    } catch {
      /* armazenamento cheio: segue sem guardar */
    }
  }

  function retomar(salvo) {
    tipoEscolhido = salvo.tipoEscolhido || "completo";
    tamanhoEscolhido = salvo.tamanhoEscolhido || salvo.questoes.length;
    provaAtual = salvo.provaAtual || null;
    categoriasEstrategicas = salvo.categoriasEstrategicas || [];
    questoes = salvo.questoes;
    respostasPorQuestaoId.clear();
    for (const [id, i] of salvo.respostas || []) respostasPorQuestaoId.set(id, i);
    indiceAtual = Math.min(Math.max(0, salvo.indiceAtual || 0), questoes.length - 1);
    segundosRestantes = Math.max(1, salvo.segundosRestantes || 1);
    iniciadoEm = salvo.iniciadoEm || new Date().toISOString();
    estado = "rodando";
    finalizando = false;
    window.addEventListener("hashchange", limparTimer);
    intervalId = setInterval(tick, 1000);
    montar();
  }

  function limparTimer() {
    salvarAndamento();
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
    window.removeEventListener("hashchange", limparTimer);
  }

  async function montar() {
    if (estado === "config") {
      const [historico, provas] = await Promise.all([getHistoricoSimulados(), listarProvasCompletas().catch(() => [])]);
      if (!provaEscolhida && provas.length) provaEscolhida = provas[0].chave;
      const andamento = lerAndamento();
      container.innerHTML = `
        <div class="main__container">
          <div class="page-header">
            <div class="page-header__eyebrow">Residência — Simulados</div>
            <h1>Prova simulada</h1>
            <p class="page-header__desc">Questões na proporção de incidência das áreas na prova real, com tempo cronometrado e feedback só no final.</p>
          </div>
          ${
            andamento
              ? `<div class="card" id="simulado-andamento" style="margin-bottom:24px;border-color:var(--color-accent);">
            <h3 style="margin-bottom:6px;">Simulado em andamento</h3>
            <p style="color:var(--color-text-secondary);font-size:var(--fs-sm);margin-bottom:12px;">${andamento.respostas?.length || 0} de ${andamento.questoes.length} respondidas · ${formatarTempo(andamento.segundosRestantes)} restantes. O relógio ficou parado enquanto você estava fora.</p>
            <div style="display:flex;gap:12px;flex-wrap:wrap;">
              <button type="button" class="btn btn--primary" id="btn-continuar-simulado">Continuar simulado</button>
              <button type="button" class="btn btn--secondary" id="btn-descartar-simulado">Descartar</button>
            </div>
          </div>`
              : ""
          }

          <div class="card" style="margin-bottom:24px;">
            <div class="field">
              <label for="simulado-tipo">Tipo de simulado</label>
              <select id="simulado-tipo">
                <option value="completo" ${tipoEscolhido === "completo" ? "selected" : ""}>Completo — proporcional à prova real</option>
                <option value="estrategico" ${tipoEscolhido === "estrategico" ? "selected" : ""}>Estratégico — só seus maiores gargalos agora</option>
                <option value="prova" ${tipoEscolhido === "prova" ? "selected" : ""}>Prova completa — refazer uma prova real, na ordem</option>
              </select>
            </div>
            ${
              tipoEscolhido === "prova"
                ? provas.length
                  ? `<div class="field">
              <label for="simulado-prova">Prova</label>
              <select id="simulado-prova">
                ${provas
                  .map((p) => `<option value="${escapeHtml(p.chave)}" ${p.chave === provaEscolhida ? "selected" : ""}>${escapeHtml(p.instituicao)} ${escapeHtml(p.edicao)}${rotuloRMais(p.prova)} — ${p.total - p.anuladas} questões${p.anuladas ? ` (${p.anuladas} anulada${p.anuladas > 1 ? "s" : ""} fora)` : ""} · ~${formatarDuracaoAprox((p.total - p.anuladas) * MIN_POR_QUESTAO)}</option>`)
                  .join("")}
              </select>
            </div>`
                  : `<p style="color:var(--color-text-secondary);margin-bottom:12px;">Nenhuma prova completa disponível ainda. As provas aparecem aqui conforme forem importadas com a numeração original.</p>`
                : ""
            }
            <div class="field" ${tipoEscolhido === "prova" ? "hidden" : ""}>
              <label for="simulado-tamanho">Número de questões</label>
              <select id="simulado-tamanho">
                ${TAMANHOS_DISPONIVEIS.map((t) => `<option value="${t}" ${t === tamanhoEscolhido ? "selected" : ""}>${t} questões (~${formatarDuracaoAprox(t * MIN_POR_QUESTAO)})</option>`).join("")}
              </select>
            </div>
            <button class="btn btn--primary" id="btn-iniciar" ${tipoEscolhido === "prova" && !provas.length ? "disabled" : ""}>Iniciar simulado</button>
          </div>

          ${renderHistorico(historico)}
        </div>
      `;
      container.querySelector("#simulado-tipo").addEventListener("change", (e) => {
        tipoEscolhido = e.target.value;
        montar();
      });
      container.querySelector("#simulado-prova")?.addEventListener("change", (e) => {
        provaEscolhida = e.target.value;
      });
      container.querySelector("#simulado-tamanho").addEventListener("change", (e) => {
        tamanhoEscolhido = Number(e.target.value);
      });
      container.querySelector("#btn-iniciar").addEventListener("click", iniciarSimulado);
      container.querySelector("#btn-continuar-simulado")?.addEventListener("click", () => retomar(andamento));
      container.querySelector("#btn-descartar-simulado")?.addEventListener("click", () => {
        if (!confirm("Descartar o simulado em andamento? As respostas marcadas nele serão perdidas.")) return;
        apagarAndamento();
        montar();
      });
      return;
    }

    if (estado === "rodando") {
      renderProva();
      return;
    }

    await renderResultado();
  }

  async function iniciarSimulado() {
    container.innerHTML = `<div class="main__container"><div class="empty-state">Montando seu simulado...</div></div>`;
    provaAtual = null;
    if (tipoEscolhido === "prova") {
      const { questoes: daProva, anuladas } = await selecionarProvaCompleta(provaEscolhida);
      questoes = daProva;
      categoriasEstrategicas = [];
      const [instituicao, edicao, prova] = provaEscolhida.split("|");
      provaAtual = { instituicao, edicao, prova, anuladas };
      tamanhoEscolhido = questoes.length;
    } else if (tipoEscolhido === "estrategico") {
      const resultado = await selecionarQuestoesSimuladoEstrategico(tamanhoEscolhido);
      questoes = resultado.questoes;
      categoriasEstrategicas = resultado.categorias;
    } else {
      questoes = await selecionarQuestoesSimulado(tamanhoEscolhido);
      categoriasEstrategicas = [];
    }
    respostasPorQuestaoId.clear();
    indiceAtual = 0;
    segundosRestantes = Math.round(tamanhoEscolhido * MIN_POR_QUESTAO * 60);
    iniciadoEm = new Date().toISOString();
    estado = "rodando";
    finalizando = false;
    if (!questoes.length) {
      estado = "config";
      container.innerHTML = `<div class="main__container"><div class="empty-state"><h2>Não foi possível montar o simulado</h2><p>Verifique sua conexão e tente novamente.</p><button type="button" class="btn btn--primary" id="btn-voltar-config" style="margin-top:16px;">Voltar</button></div></div>`;
      container.querySelector("#btn-voltar-config").addEventListener("click", () => montar());
      return;
    }
    salvarAndamento();
    window.addEventListener("hashchange", limparTimer);
    intervalId = setInterval(tick, 1000);
    await montar();
  }

  function tick() {
    segundosRestantes -= 1;
    const timerEl = container.querySelector("#simulado-timer");
    if (timerEl) timerEl.textContent = formatarTempo(segundosRestantes);
    if (segundosRestantes % 10 === 0) salvarAndamento();
    if (segundosRestantes <= 0) finalizar();
  }

  function renderProva() {
    salvarAndamento();
    const questao = questoes[indiceAtual];
    const respondida = respostasPorQuestaoId.get(questao.id);

    container.innerHTML = `
      <div class="main__container">
        <div class="page-header">
          <div class="page-header__eyebrow">${
            provaAtual
              ? `Prova completa ${escapeHtml(provaAtual.instituicao)} ${escapeHtml(provaAtual.edicao)}${rotuloRMais(provaAtual.prova)} — Questão ${questao.numero} (${indiceAtual + 1} de ${questoes.length})`
              : `Simulado — Questão ${indiceAtual + 1} de ${questoes.length}`
          }</div>
          <h1 id="simulado-timer" style="font-variant-numeric:tabular-nums;">${formatarTempo(segundosRestantes)}</h1>
          ${provaAtual?.anuladas.length ? `<p style="color:var(--color-text-secondary);font-size:var(--fs-sm);margin-top:4px;">Anuladas pela banca (fora da correção): ${provaAtual.anuladas.join(", ")}</p>` : ""}
          ${categoriasEstrategicas.length ? `<p style="color:var(--color-text-secondary);font-size:var(--fs-sm);margin-top:4px;">🎯 Estratégico — foco em: ${categoriasEstrategicas.map(escapeHtml).join(", ")}</p>` : ""}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px;">
          ${questoes
            .map((q, i) => {
              const marcada = respostasPorQuestaoId.has(q.id);
              const atual = i === indiceAtual;
              return `<button class="btn ${atual ? "btn--primary" : "btn--secondary"}" data-nav="${i}" style="min-width:36px;padding:6px;${marcada && !atual ? "border-color:var(--color-accent);" : ""}">${provaAtual ? q.numero : i + 1}</button>`;
            })
            .join("")}
        </div>

        <div class="card" id="simulado-questao-card" style="margin-bottom:24px;">
          <div class="list-card__top">
            <span class="badge badge--accent">${escapeHtml(questao.tema)}</span>
            <span class="badge-grupo"><span class="badge">${escapeHtml(questao.banca)} · ${questao.ano ?? "s/ ano"}</span>${renderSeloNivel(questao)}</span>
          </div>
          <p class="enunciado-texto" style="font-weight:500;margin:12px 0;">${escapeHtmlInline(questao.enunciado)}</p>
          ${renderImagensQuestao(questao.imagens)}
          <div class="opcoes">
            ${questao.alternativas
              .map(
                (alt, i) => `
              <button class="question-option${respondida === i ? " is-selected" : ""}" data-i="${i}" style="${respondida === i ? "border-color:var(--color-accent);background:var(--color-accent-soft);" : ""}">
                <span class="question-option__letter">${String.fromCharCode(65 + i)}</span>
                <span>${escapeHtmlInline(alt)}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>

        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:space-between;">
          <div style="display:flex;gap:12px;">
            <button class="btn btn--secondary" id="btn-anterior" ${indiceAtual === 0 ? "disabled" : ""}>Anterior</button>
            <button class="btn btn--secondary" id="btn-proxima" ${indiceAtual === questoes.length - 1 ? "disabled" : ""}>Próxima</button>
          </div>
          <button class="btn btn--primary" id="btn-finalizar">Finalizar simulado</button>
        </div>
        <p style="color:var(--color-text-secondary);font-size:var(--fs-sm);margin-top:12px;">${respostasPorQuestaoId.size}/${questoes.length} respondidas até agora.</p>
      </div>
    `;

    ligarGrifo(container.querySelector("#simulado-questao-card"), questao.id);
    container.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        indiceAtual = Number(btn.dataset.nav);
        renderProva();
      });
    });
    container.querySelectorAll(".question-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        respostasPorQuestaoId.set(questao.id, Number(btn.dataset.i));
        renderProva();
      });
    });
    container.querySelector("#btn-anterior")?.addEventListener("click", () => {
      indiceAtual -= 1;
      renderProva();
    });
    container.querySelector("#btn-proxima")?.addEventListener("click", () => {
      indiceAtual += 1;
      renderProva();
    });
    container.querySelector("#btn-finalizar").addEventListener("click", () => {
      const faltam = questoes.length - respostasPorQuestaoId.size;
      if (faltam > 0 && !confirm(`Ainda ${faltam === 1 ? "falta 1 questão" : `faltam ${faltam} questões`} sem resposta. Finalizar mesmo assim?`)) return;
      finalizar();
    });
  }

  async function finalizar() {
    if (finalizando) return; // duplo clique ou fim do tempo junto com o clique
    finalizando = true;
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
    window.removeEventListener("hashchange", limparTimer);
    const duracaoUsadaMin = Math.round(tamanhoEscolhido * MIN_POR_QUESTAO - segundosRestantes / 60);
    resultado = await registrarResultadoSimulado({
      questoes,
      respostasPorQuestaoId,
      iniciadoEm,
      duracaoUsadaMin: Math.max(0, duracaoUsadaMin),
    });
    apagarAndamento();
    estado = "resultado";
    await montar();
  }

  async function renderResultado() {
    const favoritos = await carregarFavoritos();
    container.innerHTML = `
      <div class="main__container">
        <div class="page-header">
          <div class="page-header__eyebrow">Residência — Simulados</div>
          <h1>Resultado do simulado</h1>
          ${categoriasEstrategicas.length ? `<p style="color:var(--color-text-secondary);font-size:var(--fs-sm);margin-top:4px;">🎯 Simulado estratégico — foco em: ${categoriasEstrategicas.map(escapeHtml).join(", ")}</p>` : ""}
        </div>

        <div class="card" style="margin-bottom:24px;text-align:center;">
          <div style="font-size:48px;font-weight:700;line-height:1;color:var(--color-accent);">${resultado.percentual}%</div>
          <div class="list-card__title" style="margin-top:4px;">${resultado.acertos} de ${resultado.tamanho} questões</div>
          <p style="color:var(--color-text-secondary);font-size:var(--fs-sm);margin-top:8px;">${formatarDuracaoAprox(resultado.duracaoUsadaMin)} usados de ~${formatarDuracaoAprox(resultado.tamanho * MIN_POR_QUESTAO)} disponíveis.</p>
        </div>

        <h3>Desempenho por área</h3>
        <div class="plan-queue">
          ${resultado.porCategoria
            .sort((a, b) => b.total - a.total)
            .map(
              (c) => `
            <div class="plan-item">
              <span class="plan-item__duration">${Math.round((c.acertos / c.total) * 100)}%</span>
              <span>${escapeHtml(c.categoria)} — ${c.acertos}/${c.total}</span>
            </div>`
            )
            .join("")}
        </div>

        <h3 style="margin-top:24px;">Revisão questão a questão</h3>
        <div class="plan-queue">
          ${questoes
            .map((questao, i) => {
              const escolhida = respostasPorQuestaoId.get(questao.id);
              const acertou = escolhida === questao.correta;
              return `
            <div class="card">
              <div class="list-card__top">
                <span class="badge badge--accent">${escapeHtml(questao.tema)}</span>
                <strong style="color:${acertou ? "var(--color-success)" : "var(--color-danger)"};">${i + 1}. ${acertou ? "Correto" : escolhida === undefined ? "Não respondida" : "Incorreto"}</strong>
                <button type="button" class="favorito-btn ${favoritos.has(questao.id) ? "is-ativo" : ""}" data-favorito-id="${questao.id}" style="margin-left:auto;" title="${favoritos.has(questao.id) ? "Remover dos favoritos" : "Marcar pra revisar depois"}" aria-pressed="${favoritos.has(questao.id)}">
                  ${icon("bookmark", { size: 18 })}
                </button>
              </div>
              <p class="enunciado-texto" style="font-weight:500;margin:12px 0;">${escapeHtmlInline(questao.enunciado)}</p>
              ${renderImagensQuestao(questao.imagens)}
              <div class="opcoes">
                ${questao.alternativas
                  .map((alt, ai) => {
                    let estilo = "";
                    if (ai === questao.correta) estilo = "border-color:var(--color-success);background:var(--color-success-soft);";
                    else if (ai === escolhida) estilo = "border-color:var(--color-danger);background:var(--color-danger-soft);";
                    return `<div class="question-option is-disabled" style="${estilo}"><span class="question-option__letter">${String.fromCharCode(65 + ai)}</span><span>${escapeHtmlInline(alt)}</span></div>`;
                  })
                  .join("")}
              </div>
              <div class="explanation-box" style="margin-top:12px;">
                <div style="white-space:pre-line;">${escapeHtml(questao.comentario)}</div>
                ${!acertou ? renderSeletorMotivoErro() : ""}
              </div>
            </div>`;
            })
            .join("")}
        </div>

        <button class="btn btn--primary" id="btn-novo-simulado" style="margin-top:24px;">Novo simulado</button>
      </div>
    `;
    container.querySelector("#btn-novo-simulado").addEventListener("click", () => {
      estado = "config";
      montar();
    });
    container.querySelectorAll(".favorito-btn[data-favorito-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.favoritoId;
        const novoEstado = await alternarFavorito(id, favoritos.has(id));
        if (novoEstado) favoritos.add(id);
        else favoritos.delete(id);
        btn.classList.toggle("is-ativo", novoEstado);
        btn.setAttribute("aria-pressed", String(novoEstado));
        btn.title = novoEstado ? "Remover dos favoritos" : "Marcar pra revisar depois";
      });
    });
    container.querySelectorAll(".card").forEach((cardEl) => {
      const qid = cardEl.querySelector(".favorito-btn[data-favorito-id]")?.dataset.favoritoId;
      const respostaId = qid && resultado.respostaIdPorQuestaoId?.get(qid);
      if (respostaId) ligarSeletorMotivoErro(cardEl, (motivo) => registrarMotivoErro(respostaId, motivo));
    });
  }

  await montar();
}

function formatarTempo(segundosTotais) {
  const s = Math.max(0, segundosTotais);
  const horas = Math.floor(s / 3600);
  const min = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  const mm = String(min).padStart(2, "0");
  const ss = String(seg).padStart(2, "0");
  return horas > 0 ? `${horas}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "48 min", "1h36" ou "4h" — evita mostrar durações longas só em minutos (ex.: "240 min"). */
function formatarDuracaoAprox(minutosTotais) {
  const min = Math.round(minutosTotais);
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, "0")}`;
}

function renderHistorico(historico) {
  if (!historico.length) return "";
  return `
    <h3>Simulados anteriores</h3>
    <div class="plan-queue">
      ${historico
        .slice(0, 10)
        .map(
          (s) => `
        <div class="plan-item">
          <span class="plan-item__duration">${s.percentual}%</span>
          <span>${s.acertos}/${s.tamanho} questões — ${new Date(s.finalizadoEm).toLocaleDateString("pt-BR")}</span>
        </div>`
        )
        .join("")}
    </div>
  `;
}
