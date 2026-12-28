/** MedConduta — utilitários compartilhados. */

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Texto curto (legenda/fonte de imagem) com formatação inline segura: escapa
 * tudo e devolve só as tags simples, sem atributos (<b>, <i>, <em>, <strong>,
 * <sub>, <sup>). Entidades já escritas no dado (&gt;, &amp;) são decodificadas
 * antes para não aparecerem literalmente.
 */
const TAGS_INLINE = /&lt;(\/?)(b|i|em|strong|sub|sup)&gt;/gi;

function decodeEntidades(str = "") {
  return String(str)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

export function escapeHtmlInline(str = "") {
  return escapeHtml(decodeEntidades(str)).replace(TAGS_INLINE, (_, fecha, tag) => `<${fecha}${tag.toLowerCase()}>`);
}

/** Versão em texto puro (sem tags), para atributos como alt. */
export function textoSemTags(str = "") {
  return decodeEntidades(str).replace(/<\/?(b|i|em|strong|sub|sup)>/gi, "");
}

/**
 * Renderiza uma imagem de estudo (ECG, radiografia etc.) com legenda e fonte.
 * `imagem` é o objeto opcional {url, legenda, fonte} usado em secoes de
 * data/temas.json e em questões do banco (data/questoes/). Carregamento é lazy
 * (não entra no precache do Service Worker) para não pesar o app inteiro.
 */
export function renderImagemEstudo(imagem) {
  if (!imagem?.url) return "";
  return `
    <figure class="imagem-estudo">
      <button type="button" class="imagem-estudo__zoom" data-zoom-src="${escapeHtml(imagem.url)}" aria-label="Ampliar imagem">
        <img src="${escapeHtml(imagem.url)}" alt="${escapeHtml(textoSemTags(imagem.legenda || ""))}" loading="lazy" />
      </button>
      <figcaption>
        ${escapeHtmlInline(imagem.legenda || "")}
        ${imagem.fonte ? `<span class="imagem-estudo__fonte">${escapeHtmlInline(imagem.fonte)}</span>` : ""}
      </figcaption>
    </figure>
  `;
}

/**
 * Renderiza as imagens de uma questão (campo opcional `imagens` de
 * data/questoes/<especialidade>.json: lista de caminhos, ex. "imagens/questoes/sespe/2024-q026-1.webp").
 * Cada imagem é um botão: tocar abre a visualização ampliada (ver instalarZoomImagens).
 */
export function renderImagensQuestao(imagens) {
  if (!Array.isArray(imagens) || !imagens.length) return "";
  const total = imagens.length;
  return `
    <div class="questao-imagens">
      ${imagens
        .map((url, i) => {
          const alt = total > 1 ? `Imagem ${i + 1} de ${total} da questão` : "Imagem da questão";
          return `
        <button type="button" class="questao-imagem" data-zoom-src="${escapeHtml(url)}" aria-label="${alt} — tocar para ampliar">
          ${total > 1 ? `<span class="questao-imagem__num" aria-hidden="true">${i + 1}</span>` : ""}
          <img src="${escapeHtml(url)}" alt="${alt}" loading="lazy" />
        </button>`;
        })
        .join("")}
    </div>
  `;
}

/**
 * Liga (uma vez, por delegação) o zoom das imagens de questão: tocar na
 * imagem abre em tela cheia; dentro dela, tocar alterna entre "caber na tela"
 * e tamanho ampliado (com rolagem). Fecha com o botão, Esc ou tocando fora.
 */
export function instalarZoomImagens() {
  if (document.body.dataset.zoomImagens) return;
  document.body.dataset.zoomImagens = "1";

  let overlay = null;
  let origem = null;

  function fechar() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.body.classList.remove("zoom-imagem-aberto");
    origem?.focus();
  }

  function abrir(src, alt, botao) {
    fechar();
    origem = botao;
    overlay = document.createElement("div");
    overlay.className = "zoom-imagem";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Imagem ampliada");
    overlay.innerHTML = `
      <button type="button" class="zoom-imagem__fechar" aria-label="Fechar">✕</button>
      <div class="zoom-imagem__area">
        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" />
      </div>
      <p class="zoom-imagem__dica">Toque na imagem para ampliar · toque fora para fechar</p>
    `;
    const img = overlay.querySelector("img");
    overlay.addEventListener("click", (e) => {
      if (e.target === img) {
        // ampliar = dobrar a largura em que a imagem está sendo exibida
        const ampliar = !overlay.classList.contains("is-ampliada");
        img.style.width = ampliar ? `${img.clientWidth * 2}px` : "";
        overlay.classList.toggle("is-ampliada", ampliar);
        return;
      }
      fechar();
    });
    document.body.appendChild(overlay);
    document.body.classList.add("zoom-imagem-aberto");
    overlay.querySelector(".zoom-imagem__fechar").focus();
  }

  document.addEventListener("click", (e) => {
    const botao = e.target.closest("[data-zoom-src]");
    if (!botao) return;
    abrir(botao.dataset.zoomSrc, botao.querySelector("img")?.alt || "", botao);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && overlay) fechar();
  });
}

export async function fetchJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Falha ao carregar ${path}: ${res.status}`);
  return res.json();
}

const jsonCache = new Map();
export async function fetchJsonCached(path) {
  if (jsonCache.has(path)) return jsonCache.get(path);
  const data = await fetchJson(path);
  jsonCache.set(path, data);
  return data;
}

export function formatDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function slugify(str) {
  const normalized = String(str).normalize("NFD");
  let stripped = "";
  for (const ch of normalized) {
    const code = ch.codePointAt(0);
    if (code >= 0x0300 && code <= 0x036f) continue;
    stripped += ch;
  }
  return stripped
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function uniq(arr) {
  return [...new Set(arr)];
}

const SIMBOLOS_LATEX = {
  alpha: "α", beta: "β", gamma: "γ", Gamma: "Γ", delta: "δ", Delta: "Δ",
  epsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", Theta: "Θ", iota: "ι",
  kappa: "κ", lambda: "λ", Lambda: "Λ", mu: "μ", nu: "ν", xi: "ξ",
  pi: "π", Pi: "Π", rho: "ρ", sigma: "σ", Sigma: "Σ", tau: "τ",
  phi: "φ", Phi: "Φ", chi: "χ", psi: "ψ", omega: "ω", Omega: "Ω",
  times: "×", div: "÷", pm: "±", mp: "∓", cdot: "·", sqrt: "√",
  leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", approx: "≈", equiv: "≡",
  rightarrow: "→", to: "→", leftarrow: "←", infty: "∞", circ: "°", degree: "°",
};

/**
 * Sanitiza resíduos de notação LaTeX que a IA às vezes gera (ex.: "$\beta$-hCG")
 * mesmo com instrução em contrário — o app não tem renderizador de LaTeX/MathJax,
 * então isso apareceria literal na tela. Remove os delimitadores de matemática
 * ($...$, \(...\), \[...\]) e converte comandos de símbolo (\beta, \times, \geq...)
 * no caractere Unicode equivalente; comandos desconhecidos são deixados como estão.
 */
export function limparNotacaoMatematica(texto) {
  if (typeof texto !== "string" || (!texto.includes("\\") && !texto.includes("$"))) return texto;
  return texto
    .replace(/\$\$([\s\S]+?)\$\$/g, "$1")
    .replace(/\\\[([\s\S]+?)\\\]/g, "$1")
    .replace(/\\\(([\s\S]+?)\\\)/g, "$1")
    .replace(/\$([^$\n]+?)\$/g, "$1")
    .replace(/\\([A-Za-z]+)(\{\})?/g, (match, comando) => SIMBOLOS_LATEX[comando] ?? match)
    .replace(/\{\}/g, "");
}

function aplicarMarkdownInline(texto) {
  return texto
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

/**
 * Conversor de Markdown simples para HTML — cobre o subconjunto que respostas
 * de IA costumam usar (negrito, itálico, código inline, listas, títulos).
 * O texto já sai escapado (seguro contra HTML injetado pela resposta do
 * modelo); não use um parser de Markdown completo aqui de propósito, para
 * manter o app leve e sem dependências externas.
 */
export function renderMarkdown(texto) {
  const linhas = escapeHtml(texto).split("\n");
  const blocos = [];
  let listaAtual = null;
  // Linhas soltas de um mesmo parágrafo (sem linha em branco entre elas) são
  // acumuladas aqui e só viram <p> quando o parágrafo fecha — juntar antes de
  // aplicar o markdown inline evita que um **negrito**/*itálico* que a IA
  // quebrou em duas linhas (quebra de linha "solta" no meio da frase) fique
  // com os asteriscos literais, já que cada linha isolada nunca fecha o par.
  let paragrafoAtual = [];

  function fecharLista() {
    if (listaAtual) {
      const itens = listaAtual.itens.map((i) => `<li>${i}</li>`).join("");
      blocos.push(`<${listaAtual.tipo}>${itens}</${listaAtual.tipo}>`);
      listaAtual = null;
    }
  }

  function fecharParagrafo() {
    if (paragrafoAtual.length) {
      blocos.push(`<p>${aplicarMarkdownInline(paragrafoAtual.join(" "))}</p>`);
      paragrafoAtual = [];
    }
  }

  for (const linhaRaw of linhas) {
    const linha = linhaRaw.trim();

    if (/^-{3,}$/.test(linha) || /^\*{3,}$/.test(linha)) {
      fecharParagrafo();
      fecharLista();
      blocos.push("<hr>");
      continue;
    }

    const marcadorLista = linha.match(/^[*-]\s+(.*)/);
    const marcadorNumerado = linha.match(/^\d+[.)]\s+(.*)/);
    const cabecalho = linha.match(/^(#{1,4})\s+(.*)/);

    if (marcadorLista) {
      fecharParagrafo();
      if (!listaAtual || listaAtual.tipo !== "ul") {
        fecharLista();
        listaAtual = { tipo: "ul", itens: [] };
      }
      listaAtual.itens.push(aplicarMarkdownInline(marcadorLista[1]));
      continue;
    }
    if (marcadorNumerado) {
      fecharParagrafo();
      if (!listaAtual || listaAtual.tipo !== "ol") {
        fecharLista();
        listaAtual = { tipo: "ol", itens: [] };
      }
      listaAtual.itens.push(aplicarMarkdownInline(marcadorNumerado[1]));
      continue;
    }
    fecharLista();

    if (!linha) {
      fecharParagrafo();
      continue;
    }
    if (cabecalho) {
      fecharParagrafo();
      blocos.push(`<h4 class="ia-markdown-titulo">${aplicarMarkdownInline(cabecalho[2])}</h4>`);
      continue;
    }
    paragrafoAtual.push(linha);
  }
  fecharLista();
  fecharParagrafo();

  return blocos.join("");
}
