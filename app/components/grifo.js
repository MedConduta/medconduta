/**
 * Grifo colorido nas questões (amarelo, vermelho, verde e azul).
 *
 * Nada vem grifado: a pessoa toca no marca-texto do card, escolhe a cor e
 * grifa o que quiser — tocando numa palavra (grifa a palavra inteira) ou
 * arrastando/selecionando um trecho. Tocar de novo numa palavra já grifada
 * com a mesma cor tira o grifo; a borracha apaga. O caso que motivou: grifar
 * "INCORRETA", "EXCETO", "FALSA" no enunciado para não marcar a certa quando
 * a questão pede a errada.
 *
 * Enquanto o modo grifo está ligado, tocar numa alternativa grifa o texto
 * dela e NÃO conta como resposta. A tesourinha continua funcionando.
 *
 * Os grifos ficam salvos por questão no store "grifos" (sincroniza entre
 * celular, tablet e computador pela conta), em posições de caractere do
 * texto do enunciado ("e") e de cada alternativa ("a0", "a1"...).
 */

import { getAll, setItem, removeItem } from "../db.js";

const STORE = "grifos";
const CORES = [
  { id: "amarelo", nome: "Amarelo" },
  { id: "vermelho", nome: "Vermelho" },
  { id: "verde", nome: "Verde" },
  { id: "azul", nome: "Azul" },
];
const ESPERA_SALVAR_MS = 800;
const ICONE =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 11-5 5v3h3l5-5"/><path d="m14 6 4 4-6 6-4-4z"/><path d="M4 22h16" stroke="#f5c400" stroke-width="3"/></svg>';
const ICONE_BORRACHA =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 21-4-4 11-11 7 7-8 8z"/><path d="M7 21h13"/><path d="m9 11 7 7"/></svg>';

// ---------- Dados salvos ----------

let cachePromessa = null;
const grifosPorQuestao = new Map(); // qid -> { e: [[ini, fim, cor]], a0: [...] }
const timersSalvar = new Map();

function carregarGrifos() {
  if (!cachePromessa) {
    cachePromessa = getAll(STORE)
      .then((lista) => {
        for (const r of lista || []) if (r?.id && r.marcas) grifosPorQuestao.set(r.id, r.marcas);
      })
      .catch(() => {});
  }
  return cachePromessa;
}

function salvarDepois(qid) {
  clearTimeout(timersSalvar.get(qid));
  timersSalvar.set(
    qid,
    setTimeout(() => {
      timersSalvar.delete(qid);
      const marcas = grifosPorQuestao.get(qid) || {};
      const vazio = !Object.values(marcas).some((runs) => runs?.length);
      const promessa = vazio ? removeItem(STORE, qid) : setItem(STORE, { id: qid, marcas, atualizadoEm: new Date().toISOString() });
      promessa.catch(() => {});
    }, ESPERA_SALVAR_MS)
  );
}

// ---------- Texto e posições ----------

function nosDeTexto(alvo) {
  const nos = [];
  const walker = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) nos.push(walker.currentNode);
  return nos;
}

/** Posição (em caracteres do texto do alvo) de um ponto (nó, offset) do DOM. */
function posicaoDe(alvo, no, offset) {
  const r = document.createRange();
  r.setStart(alvo, 0);
  try {
    r.setEnd(no, offset);
  } catch {
    return 0;
  }
  return r.toString().length;
}

/** Ponto do DOM (nó de texto, offset) para uma posição do texto do alvo. */
function pontoDe(alvo, pos) {
  let resto = pos;
  const nos = nosDeTexto(alvo);
  for (const no of nos) {
    if (resto <= no.data.length) return [no, resto];
    resto -= no.data.length;
  }
  const ultimo = nos[nos.length - 1];
  return ultimo ? [ultimo, ultimo.data.length] : [alvo, 0];
}

function rangeDe(alvo, ini, fim) {
  const r = document.createRange();
  r.setStart(...pontoDe(alvo, ini));
  r.setEnd(...pontoDe(alvo, fim));
  return r;
}

/** Palavra do alvo sob o ponto tocado: [ini, fim] ou null. */
function palavraNoPonto(alvo, x, y) {
  const texto = alvo.textContent;
  const re = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
  let m;
  while ((m = re.exec(texto))) {
    const ini = m.index;
    const fim = ini + m[0].length;
    for (const ret of rangeDe(alvo, ini, fim).getClientRects()) {
      if (x >= ret.left - 2 && x <= ret.right + 2 && y >= ret.top - 2 && y <= ret.bottom + 2) return [ini, fim];
    }
  }
  return null;
}

// ---------- Aplicar grifos ----------

function corNaPosicao(runs, pos) {
  for (const [ini, fim, cor] of runs) if (pos >= ini && pos < fim) return cor;
  return null;
}

/** Pinta [ini, fim) com `cor` (null apaga) e devolve os trechos já compactados. */
function pintar(runs, tamanho, ini, fim, cor) {
  const cores = new Array(tamanho).fill(null);
  for (const [a, b, c] of runs) for (let i = Math.max(0, a); i < Math.min(tamanho, b); i++) cores[i] = c;
  for (let i = Math.max(0, ini); i < Math.min(tamanho, fim); i++) cores[i] = cor;
  const novos = [];
  for (let i = 0; i < tamanho; i++) {
    if (!cores[i]) continue;
    const ultimo = novos[novos.length - 1];
    if (ultimo && ultimo[1] === i && ultimo[2] === cores[i]) ultimo[1] = i + 1;
    else novos.push([i, i + 1, cores[i]]);
  }
  return novos;
}

function desenhar(alvo, runs) {
  alvo.querySelectorAll("mark.grifo").forEach((m) => m.replaceWith(...m.childNodes));
  alvo.normalize();
  if (!runs?.length) return;
  let pos = 0;
  for (const no of nosDeTexto(alvo)) {
    const iniNo = pos;
    const fimNo = pos + no.data.length;
    pos = fimNo;
    const trechos = runs.filter(([a, b]) => a < fimNo && b > iniNo);
    if (!trechos.length) continue;
    const frag = document.createDocumentFragment();
    let cursor = iniNo;
    for (const [a, b, cor] of trechos) {
      const ini = Math.max(a, iniNo);
      const fim = Math.min(b, fimNo);
      if (ini > cursor) frag.append(no.data.slice(cursor - iniNo, ini - iniNo));
      const mark = document.createElement("mark");
      mark.className = `grifo grifo--${cor}`;
      mark.textContent = no.data.slice(ini - iniNo, fim - iniNo);
      frag.append(mark);
      cursor = fim;
    }
    if (cursor < fimNo) frag.append(no.data.slice(cursor - iniNo));
    no.replaceWith(frag);
  }
}

// ---------- Interface ----------

/** Botão do marca-texto para o cabeçalho do card (ao lado do favorito/reportar). */
export function renderBotaoGrifo(qid) {
  return `<button type="button" class="grifo-btn" data-grifo-id="${qid}" title="Grifar trechos da questão" aria-label="Grifar trechos da questão" aria-pressed="false">${ICONE}</button>`;
}

function alvosDoCard(cardEl) {
  const alvos = [];
  const enunciado = cardEl.querySelector(".enunciado-texto");
  if (enunciado) alvos.push({ chave: "e", el: enunciado });
  cardEl.querySelectorAll(".question-option").forEach((opcao) => {
    const texto = opcao.querySelector(".question-option__texto") || opcao.querySelector("span:not(.question-option__letter)");
    if (texto) alvos.push({ chave: `a${opcao.dataset.i}`, el: texto, opcao });
  });
  return alvos;
}

/**
 * Liga o grifo num card de questão. `cardEl` precisa conter o botão de
 * renderBotaoGrifo, o `.enunciado-texto` e as `.question-option`.
 * `barraDepoisDe` é o elemento após o qual a barra de cores aparece.
 */
export function ligarGrifo(cardEl, qid, { barraDepoisDe } = {}) {
  const botao = cardEl?.querySelector(`.grifo-btn[data-grifo-id="${CSS.escape(qid)}"]`);
  if (!botao) return;
  const alvos = alvosDoCard(cardEl);
  let corAtiva = null; // null = modo desligado; "borracha" apaga
  let barra = null;
  let ultimaSelecao = null;

  const marcasDe = () => {
    if (!grifosPorQuestao.has(qid)) grifosPorQuestao.set(qid, {});
    return grifosPorQuestao.get(qid);
  };
  const redesenhar = () => {
    const marcas = grifosPorQuestao.get(qid) || {};
    for (const { chave, el } of alvos) desenhar(el, marcas[chave]);
    botao.classList.toggle("tem-grifo", Object.values(marcas).some((r) => r?.length));
  };

  carregarGrifos().then(() => {
    if (cardEl.isConnected) redesenhar();
  });
  if (grifosPorQuestao.has(qid)) redesenhar();

  function aplicar(alvo, ini, fim, cor) {
    if (fim <= ini) return;
    const marcas = marcasDe();
    const tamanho = alvo.el.textContent.length;
    marcas[alvo.chave] = pintar(marcas[alvo.chave] || [], tamanho, ini, fim, cor === "borracha" ? null : cor);
    if (!marcas[alvo.chave].length) delete marcas[alvo.chave];
    redesenhar();
    salvarDepois(qid);
  }

  /** Grifa a seleção atual (pode cruzar enunciado e alternativas). Devolve true se havia seleção. */
  function aplicarSelecao(range) {
    if (!range || range.collapsed) return false;
    let aplicou = false;
    for (const alvo of alvos) {
      if (!range.intersectsNode(alvo.el)) continue;
      const tamanho = alvo.el.textContent.length;
      let ini = alvo.el.contains(range.startContainer) ? posicaoDe(alvo.el, range.startContainer, range.startOffset) : 0;
      let fim = alvo.el.contains(range.endContainer) ? posicaoDe(alvo.el, range.endContainer, range.endOffset) : tamanho;
      if (fim > ini) {
        // Seleção pela metade de uma palavra pega a palavra inteira.
        const texto = alvo.el.textContent;
        const letra = /[\p{L}\p{N}]/u;
        while (ini > 0 && letra.test(texto[ini - 1]) && letra.test(texto[ini])) ini--;
        while (fim < tamanho && letra.test(texto[fim]) && letra.test(texto[fim - 1])) fim++;
        aplicar(alvo, ini, fim, corAtiva);
        aplicou = true;
      }
    }
    if (aplicou) {
      document.getSelection()?.removeAllRanges();
      ultimaSelecao = null;
    }
    return aplicou;
  }

  function selecaoNoCard() {
    const sel = document.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    return alvos.some((a) => range.intersectsNode(a.el)) ? range.cloneRange() : null;
  }

  // Tocar na cor pode desfazer a seleção (Android) antes do clique chegar; por
  // isso a última seleção vale por um instante depois de sumir, e não mais.
  let selecaoSumiuEm = 0;
  function aoMudarSelecao() {
    const r = selecaoNoCard();
    if (r) {
      ultimaSelecao = r;
      selecaoSumiuEm = 0;
    } else if (ultimaSelecao && !selecaoSumiuEm) selecaoSumiuEm = Date.now();
  }
  function selecaoRecente() {
    if (ultimaSelecao && selecaoSumiuEm && Date.now() - selecaoSumiuEm > 1500) ultimaSelecao = null;
    return ultimaSelecao;
  }

  function definirCor(cor) {
    corAtiva = cor;
    barra?.querySelectorAll("[data-cor]").forEach((b) => {
      const ativo = b.dataset.cor === cor;
      b.classList.toggle("is-ativa", ativo);
      b.setAttribute("aria-pressed", String(ativo));
    });
    // Escolher a cor com um trecho já selecionado (celular: toque longo) grifa o trecho na hora.
    aplicarSelecao(selecaoNoCard() || selecaoRecente());
  }

  function abrir() {
    if (barra) return;
    barra = document.createElement("div");
    barra.className = "grifo-barra";
    barra.innerHTML = `
      <span class="grifo-barra__rotulo">Grifar:</span>
      ${CORES.map((c) => `<button type="button" class="grifo-cor grifo-cor--${c.id}" data-cor="${c.id}" title="${c.nome}" aria-label="Grifar em ${c.nome.toLowerCase()}" aria-pressed="false"></button>`).join("")}
      <button type="button" class="grifo-cor grifo-cor--borracha" data-cor="borracha" title="Borracha" aria-label="Apagar grifo" aria-pressed="false">${ICONE_BORRACHA}</button>
      <button type="button" class="grifo-barra__limpar" data-limpar>Limpar</button>
      <button type="button" class="grifo-barra__pronto" data-pronto>Pronto</button>
      <span class="grifo-barra__dica">Toque na palavra ou selecione um trecho. Enquanto grifa, tocar na alternativa não marca resposta.</span>`;
    const ancora = barraDepoisDe || botao.closest(".card-acoes")?.parentElement;
    if (ancora && ancora.parentElement === cardEl) ancora.after(barra);
    else cardEl.prepend(barra);
    // Manter a seleção do texto ao tocar nas cores (o toque no botão costuma limpá-la).
    barra.addEventListener("pointerdown", (e) => {
      if (e.target.closest("[data-cor]")) e.preventDefault();
    });
    barra.addEventListener("click", (e) => {
      const corBtn = e.target.closest("[data-cor]");
      if (corBtn) return definirCor(corBtn.dataset.cor);
      if (e.target.closest("[data-pronto]")) return fechar();
      if (e.target.closest("[data-limpar]")) {
        grifosPorQuestao.set(qid, {});
        redesenhar();
        salvarDepois(qid);
      }
    });
    cardEl.classList.add("is-grifando");
    botao.classList.add("is-ativo");
    botao.setAttribute("aria-pressed", "true");
    document.addEventListener("selectionchange", aoMudarSelecao);
    definirCor("amarelo");
  }

  function fechar() {
    barra?.remove();
    barra = null;
    corAtiva = null;
    ultimaSelecao = null;
    cardEl.classList.remove("is-grifando");
    botao.classList.remove("is-ativo");
    botao.setAttribute("aria-pressed", "false");
    document.removeEventListener("selectionchange", aoMudarSelecao);
  }

  botao.addEventListener("click", () => (barra ? fechar() : abrir()));

  // Captura: no modo grifo, o toque no texto grifa e não chega ao botão da alternativa.
  cardEl.addEventListener(
    "click",
    (e) => {
      if (!corAtiva || !cardEl.isConnected) return;
      if (e.target.closest(".grifo-barra, .grifo-btn, .question-option__tesoura")) return;
      const alvo = alvos.find((a) => a.el.contains(e.target) || a.opcao?.contains(e.target));
      const selecao = selecaoNoCard();
      if (!alvo && !selecao) return;
      e.preventDefault();
      e.stopPropagation();
      if (aplicarSelecao(selecao) || !alvo) return;
      if (!alvo.el.contains(e.target)) return; // letra ou borda da alternativa
      const palavra = palavraNoPonto(alvo.el, e.clientX, e.clientY);
      if (!palavra) return;
      const [ini, fim] = palavra;
      const runs = marcasDe()[alvo.chave] || [];
      let todaNaCor = true;
      for (let i = ini; i < fim; i++) if (corNaPosicao(runs, i) !== corAtiva) todaNaCor = false;
      aplicar(alvo, ini, fim, corAtiva === "borracha" || todaNaCor ? null : corAtiva);
    },
    true
  );
}

export const _teste = { pintar };
