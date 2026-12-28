import { escapeHtml, escapeHtmlInline, textoSemTags, renderImagensQuestao } from "../utils.js";
import { setItem } from "../db.js";
import { getQuestoesEmRevisao, registrarResultadoQuestao } from "../erros.js";
import { diasAteVencer } from "../sm2.js";
import { renderSeletorMotivoErro, ligarSeletorMotivoErro, registrarMotivoErro } from "../motivoErro.js";
import { renderBotaoReportar, ligarBotaoReportar } from "../reportarQuestao.js";
import { ligarGrifo } from "../components/grifo.js";
import { renderSeloNivel } from "../bancoQuestoes.js";

const POR_LOTE = 10;

export async function renderErros(container) {
  await renderTela(container);
}

async function renderTela(container) {
  const { vencidas, proximas, total } = await getQuestoesEmRevisao();
  const todas = [...vencidas, ...proximas];
  const errosR1 = todas.filter(({ questao }) => questao.nivel === "R1").length;
  const errosRMais = todas.filter(({ questao }) => questao.nivel === "R+").length;

  if (!total) {
    container.innerHTML = `
      <div class="main__container">
        <div class="page-header">
          <div class="page-header__eyebrow">Residência — Meus Erros</div>
          <h1>Revisão de erros</h1>
        </div>
        <div class="empty-state">
          <h2>Nenhum erro registrado ainda ✓</h2>
          <p>Toda questão que você errar aparece aqui para revisão espaçada, até você dominá-la de verdade.</p>
          <a class="btn btn--primary" href="#/residencia/questoes" style="margin-top:12px;">Resolver questões</a>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="main__container">
      <div class="page-header">
        <div class="page-header__eyebrow">Residência — Meus Erros</div>
        <h1>Revisão de erros</h1>
        <p class="page-header__desc">Toda questão que você erra entra numa fila de revisão espaçada: erre de novo e ela volta rápido; acerte e o intervalo cresce, até sumir da fila.</p>
      </div>
      <div class="stat-row">
        <div class="stat-tile"><div class="stat-tile__value">${vencidas.length}</div><div class="stat-tile__label">Para revisar agora</div></div>
        <div class="stat-tile"><div class="stat-tile__value">${total}</div><div class="stat-tile__label">Questões já erradas</div></div>
        <div class="stat-tile" title="Erros em provas de acesso direto, o nível da sua prova"><div class="stat-tile__value">${errosR1}</div><div class="stat-tile__label">Erradas de R1</div></div>
        <div class="stat-tile" title="Erros em provas para especialista (com pré-requisito)"><div class="stat-tile__value">${errosRMais}</div><div class="stat-tile__label">Erradas de R+</div></div>
      </div>
      ${
        vencidas.length
          ? `<div id="erros-lista" class="plan-queue"></div>`
          : `<div class="empty-state"><h2>Tudo revisado por hoje ✓</h2><p>Nenhuma questão errada vencida agora. Volte mais tarde.</p></div>`
      }
      ${proximas.length ? renderProximas(proximas) : ""}
    </div>
  `;

  if (!vencidas.length) return;

  const listaEl = container.querySelector("#erros-lista");
  // Muitas questões vencidas de uma vez deixavam a página enorme e pesada no
  // celular: mostra de 10 em 10, com botão para carregar mais.
  let mostradas = 0;
  function mostrarMais() {
    const lote = vencidas.slice(mostradas, mostradas + POR_LOTE);
    mostradas += lote.length;
    listaEl.querySelector(".erros-mais")?.remove();
    listaEl.insertAdjacentHTML("beforeend", renderCards(lote));
    lote.forEach(({ questao }) => ligarCard(listaEl.querySelector(`.opcoes[data-qid="${CSS.escape(questao.id)}"]`)));
    const faltam = vencidas.length - mostradas;
    if (faltam > 0) {
      listaEl.insertAdjacentHTML(
        "beforeend",
        `<button type="button" class="btn btn--secondary erros-mais" style="align-self:center;">Mostrar mais ${Math.min(POR_LOTE, faltam)} (faltam ${faltam})</button>`
      );
      listaEl.querySelector(".erros-mais").addEventListener("click", mostrarMais);
    }
  }

  const renderCards = (lote) => lote
    .map(
      ({ questao }) => `
      <div class="card">
        <div class="list-card__top" style="justify-content:space-between;">
          <span style="display:flex;flex-wrap:wrap;gap:6px;">
            <span class="badge badge--accent">${escapeHtml(questao.tema)}</span>
            <span class="badge-grupo"><span class="badge">${escapeHtml(questao.banca)} · ${questao.ano ?? "s/ ano"}</span>${renderSeloNivel(questao)}</span>
          </span>
          <span class="card-acoes">${renderBotaoReportar(questao.id)}</span>
        </div>
        <p class="enunciado-texto" style="font-weight:500;margin:12px 0;">${escapeHtmlInline(questao.enunciado)}</p>
        ${renderImagensQuestao(questao.imagens)}
        <div class="opcoes" data-qid="${questao.id}">
          ${questao.alternativas
            .map(
              (alt, i) => `
            <button class="question-option" data-i="${i}">
              <span class="question-option__letter">${String.fromCharCode(65 + i)}</span>
              <span>${escapeHtmlInline(alt)}</span>
            </button>`
            )
            .join("")}
        </div>
        <div class="resultado" data-qid="${questao.id}"></div>
      </div>`
    )
    .join("");

  function ligarCard(opcoesEl) {
    if (!opcoesEl) return;
    const qid = opcoesEl.dataset.qid;
    const item = vencidas.find((i) => i.questao.id === qid);
    const questao = item.questao;
    const exibidoEm = Date.now();
    const cardEl = opcoesEl.closest(".card");
    ligarBotaoReportar(cardEl, cardEl.querySelector(".list-card__top"), questao);
    ligarGrifo(cardEl, questao.id);

    opcoesEl.querySelectorAll(".question-option").forEach((btn) => {
      btn.addEventListener("click", async () => {
        // Já respondida: um segundo toque não pode gravar outra resposta nem mexer no intervalo.
        if (btn.classList.contains("is-disabled")) return;
        const escolhida = Number(btn.dataset.i);
        const acertou = escolhida === questao.correta;
        opcoesEl.querySelectorAll(".question-option").forEach((b, i) => {
          b.classList.add("is-disabled");
          if (i === questao.correta) b.classList.add("is-correct");
          if (i === escolhida && !acertou) b.classList.add("is-incorrect");
        });
        const resultadoEl = listaEl.querySelector(`.resultado[data-qid="${qid}"]`);
        const letraCorreta = String.fromCharCode(65 + questao.correta);
        resultadoEl.innerHTML = `
          <div class="explanation-box explanation-box--${acertou ? "correta" : "incorreta"}">
            <strong style="color:${acertou ? "var(--color-success)" : "var(--color-danger)"}">${
          acertou ? "✓ Correta! Intervalo de revisão aumentou." : `✕ Incorreta — gabarito ${letraCorreta}. Volta para revisão em breve.`
        }</strong>
            <p style="margin-top:8px;white-space:pre-line;">${escapeHtml(questao.comentario)}</p>
            ${!acertou ? renderSeletorMotivoErro() : ""}
          </div>
        `;
        const respostaId = `${questao.id}-${Date.now()}`;
        await setItem("respostas", {
          id: respostaId,
          questaoId: questao.id,
          temaId: questao.temaId,
          tema: questao.tema,
          categoria: questao.categoria,
          banca: questao.banca,
          ano: questao.ano,
          acertou,
          tempoMs: Date.now() - exibidoEm,
          origemRevisaoErro: true,
          respondidoEm: new Date().toISOString(),
        });
        if (!acertou) ligarSeletorMotivoErro(resultadoEl, (motivo) => registrarMotivoErro(respostaId, motivo));
        await registrarResultadoQuestao(questao.id, acertou);
      });
    });
  }

  mostrarMais();
}

function renderProximas(proximas) {
  return `
    <div class="card" style="margin-top:24px;">
      <h3>Próximas revisões de erro</h3>
      <div class="plan-queue">
        ${proximas
          .slice(0, 8)
          .map(({ questao, estado }) => {
            const texto = textoSemTags(questao.enunciado);
            const resumo = texto.length > 80 ? `${texto.slice(0, 80)}…` : texto;
            return `
          <div class="plan-item">
            <span class="plan-item__duration">em ${diasAteVencer(estado)}d</span>
            <span>${escapeHtml(questao.tema)} — ${escapeHtml(resumo)}</span>
          </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
}
