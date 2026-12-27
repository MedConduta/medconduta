/**
 * Grifo colorido nas questões (amarelo, vermelho, verde e azul).
 *
 * Nada vem grifado e não há botão: a pessoa seleciona uma palavra ou um
 * trecho (toque longo no celular, arrastar no computador) e, junto da
 * seleção, aparecem bolinhas flutuantes com as cores e a borracha. O caso
 * que motivou: grifar "INCORRETA", "EXCETO", "FALSA" no enunciado para não
 * marcar a certa quando a questão pede a errada.
 *
 * Selecionar texto de uma alternativa não conta como resposta. A tesourinha
 * continua funcionando.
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

// ---------- Aplicar grifos ----------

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

// ---------- Interface: bolinhas flutuantes sobre a seleção ----------

const cards = new Set(); // { cardEl, qid, alvos, redesenhar }
let popup = null;
let selecaoAtual = null; // { card, range }
let interagindoAte = 0;
let timerSelecao = null;
let timerEsconder = null;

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

function cardDaSelecao() {
  const sel = document.getSelection();
  if (!sel?.rangeCount || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!range.toString().trim()) return null;
  for (const card of cards) {
    if (!card.cardEl.isConnected) {
      cards.delete(card);
      continue;
    }
    if (card.alvos.some((a) => range.intersectsNode(a.el))) return { card, range: range.cloneRange() };
  }
  return null;
}

function criarPopup() {
  popup = document.createElement("div");
  popup.className = "grifo-flutuante";
  popup.setAttribute("role", "toolbar");
  popup.setAttribute("aria-label", "Grifar trecho selecionado");
  popup.innerHTML =
    CORES.map((c) => `<button type="button" class="grifo-cor grifo-cor--${c.id}" data-cor="${c.id}" title="${c.nome}" aria-label="Grifar em ${c.nome.toLowerCase()}"></button>`).join("") +
    `<button type="button" class="grifo-cor grifo-cor--borracha" data-cor="borracha" title="Apagar grifo" aria-label="Apagar grifo">${ICONE_BORRACHA}</button>`;
  // O toque nas bolinhas não pode desfazer a seleção antes do clique chegar.
  popup.addEventListener("pointerdown", (e) => {
    interagindoAte = Date.now() + 1200;
    e.preventDefault();
  });
  popup.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cor]");
    if (!btn || !selecaoAtual) return;
    const { card, range } = selecaoAtual;
    card.aplicarSelecao(range, btn.dataset.cor);
    document.getSelection()?.removeAllRanges();
    esconder();
  });
  document.body.appendChild(popup);
}

function posicionar() {
  if (!popup || !selecaoAtual) return;
  const rects = [...selecaoAtual.range.getClientRects()].filter((r) => r.width || r.height);
  if (!rects.length) return esconder();
  const primeiro = rects[0];
  const ultimo = rects[rects.length - 1];
  const largura = popup.offsetWidth;
  const altura = popup.offsetHeight;
  // No celular o menu do próprio sistema (Copiar, Compartilhar) fica em cima da seleção: as bolinhas vão embaixo.
  const toque = window.matchMedia?.("(pointer: coarse)").matches;
  let top = toque ? ultimo.bottom + 10 : primeiro.top - altura - 8;
  if (!toque && top < 8) top = ultimo.bottom + 8;
  if (toque && top + altura > window.innerHeight - 8) top = primeiro.top - altura - 60;
  const centro = toque ? (ultimo.left + ultimo.right) / 2 : (primeiro.left + primeiro.right) / 2;
  const left = Math.min(window.innerWidth - largura - 8, Math.max(8, centro - largura / 2));
  popup.style.top = `${Math.round(top)}px`;
  popup.style.left = `${Math.round(left)}px`;
}

function mostrar(info) {
  clearTimeout(timerEsconder);
  selecaoAtual = info;
  if (!popup) criarPopup();
  popup.classList.add("is-visivel");
  posicionar();
}

function esconder() {
  clearTimeout(timerEsconder);
  selecaoAtual = null;
  popup?.classList.remove("is-visivel");
}

function aoMudarSelecao() {
  clearTimeout(timerSelecao);
  timerSelecao = setTimeout(() => {
    const info = cardDaSelecao();
    if (info) return mostrar(info);
    if (!selecaoAtual) return;
    // Seleção sumiu: espera um instante, porque no Android tocar na bolinha desfaz a seleção antes do clique.
    clearTimeout(timerEsconder);
    timerEsconder = setTimeout(() => {
      if (Date.now() < interagindoAte) return;
      if (!cardDaSelecao()) esconder();
    }, 500);
  }, 150);
}

let instalado = false;
function instalarGlobal() {
  if (instalado) return;
  instalado = true;
  document.addEventListener("selectionchange", aoMudarSelecao);
  window.addEventListener("scroll", posicionar, { passive: true, capture: true });
  window.addEventListener("resize", posicionar);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") esconder();
  });
}

/**
 * Liga o grifo num card de questão (precisa conter `.enunciado-texto` e as
 * `.question-option`). Nada aparece até a pessoa selecionar um trecho.
 */
export function ligarGrifo(cardEl, qid) {
  if (!cardEl || !qid) return;
  instalarGlobal();
  const alvos = alvosDoCard(cardEl);
  cardEl.classList.add("grifo-ativo");

  const marcasDe = () => {
    if (!grifosPorQuestao.has(qid)) grifosPorQuestao.set(qid, {});
    return grifosPorQuestao.get(qid);
  };
  const redesenhar = () => {
    const marcas = grifosPorQuestao.get(qid) || {};
    for (const { chave, el } of alvos) desenhar(el, marcas[chave]);
  };

  function aplicarSelecao(range, cor) {
    const marcas = marcasDe();
    for (const alvo of alvos) {
      if (!range.intersectsNode(alvo.el)) continue;
      const texto = alvo.el.textContent;
      const tamanho = texto.length;
      let ini = alvo.el.contains(range.startContainer) ? posicaoDe(alvo.el, range.startContainer, range.startOffset) : 0;
      let fim = alvo.el.contains(range.endContainer) ? posicaoDe(alvo.el, range.endContainer, range.endOffset) : tamanho;
      if (fim <= ini) continue;
      // Seleção pela metade de uma palavra pega a palavra inteira.
      const letra = /[\p{L}\p{N}]/u;
      while (ini > 0 && letra.test(texto[ini - 1]) && letra.test(texto[ini])) ini--;
      while (fim < tamanho && letra.test(texto[fim]) && letra.test(texto[fim - 1])) fim++;
      while (ini < fim && /\s/.test(texto[ini])) ini++;
      while (fim > ini && /\s/.test(texto[fim - 1])) fim--;
      if (fim <= ini) continue;
      marcas[alvo.chave] = pintar(marcas[alvo.chave] || [], tamanho, ini, fim, cor === "borracha" ? null : cor);
      if (!marcas[alvo.chave].length) delete marcas[alvo.chave];
    }
    redesenhar();
    salvarDepois(qid);
  }

  cards.add({ cardEl, qid, alvos, aplicarSelecao });

  carregarGrifos().then(() => {
    if (cardEl.isConnected) redesenhar();
  });
  if (grifosPorQuestao.has(qid)) redesenhar();

  // Terminar de selecionar um trecho dentro da alternativa (mouse) gera um clique:
  // com texto selecionado, esse clique não conta como resposta.
  cardEl.addEventListener(
    "click",
    (e) => {
      if (e.target.closest(".question-option__tesoura")) return;
      if (!e.target.closest(".question-option")) return;
      const sel = document.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed || !sel.toString().trim()) return;
      const range = sel.getRangeAt(0);
      if (!alvos.some((a) => range.intersectsNode(a.el))) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true
  );
}

export const _teste = { pintar };
