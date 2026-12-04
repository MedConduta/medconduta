/**
 * MedConduta — estudar questões sem internet.
 *
 * "Baixar para offline" guarda no aparelho (Cache Storage, cache próprio que
 * sobrevive às atualizações do app) o arquivo completo das especialidades
 * escolhidas e todas as imagens das questões delas. O service worker (sw.js)
 * usa esse cache quando a rede falha. As respostas dadas offline já ficam na
 * fila local de db.js e sobem sozinhas quando a internet volta.
 */
import { carregarIndiceBanco } from "./bancoQuestoes.js";
import { escapeHtml } from "./utils.js";

export const CACHE_OFFLINE = "medconduta-offline";
const BASE = "data/questoes/";
const CHAVE_LISTA = "medconduta:offline:especialidades";
const PARALELO = 6;

function lerLista() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_LISTA) || "{}") || {};
  } catch {
    return {};
  }
}

function gravarLista(lista) {
  try {
    localStorage.setItem(CHAVE_LISTA, JSON.stringify(lista));
  } catch {
    /* sem localStorage: o cache existe, só não lembramos a lista */
  }
}

export function offlineDisponivel() {
  return typeof caches !== "undefined" && "serviceWorker" in navigator;
}

/** { [especialidade]: { arquivo, questoes, imagens, em } } */
export function especialidadesBaixadas() {
  return lerLista();
}

async function guardar(cache, url) {
  const res = await fetch(url, { cache: "reload" });
  if (!res.ok) throw new Error(`Falha ao baixar ${url}: ${res.status}`);
  await cache.put(url, res.clone());
  return res;
}

/**
 * Baixa as especialidades pedidas (nomes como em registros.especialidade).
 * onProgresso({ feito, total, etapa }) é chamado ao longo do download.
 */
export async function baixarEspecialidades(especialidades, onProgresso = () => {}) {
  const { registros } = await carregarIndiceBanco();
  const arquivoPorEsp = new Map();
  for (const r of registros) if (especialidades.includes(r.especialidade)) arquivoPorEsp.set(r.especialidade, r.arquivo);

  navigator.storage?.persist?.().catch(() => {});
  const cache = await caches.open(CACHE_OFFLINE);
  const lista = lerLista();

  // 1) arquivos de questões (e o índice, que o app abre primeiro)
  const urlsArquivos = [`${BASE}indice.json`, ...[...arquivoPorEsp.values()].map((a) => `${BASE}${a}`)];
  let feito = 0;
  const imagensPorEsp = new Map();
  onProgresso({ feito, total: urlsArquivos.length, etapa: "questões" });
  await guardar(cache, urlsArquivos[0]);
  for (const [esp, arquivo] of arquivoPorEsp) {
    const res = await guardar(cache, `${BASE}${arquivo}`);
    const questoes = await res.json();
    const imagens = new Set();
    for (const q of questoes) for (const url of q.imagens || []) if (!/^https?:/i.test(url)) imagens.add(url);
    imagensPorEsp.set(esp, { arquivo, questoes: questoes.length, imagens: [...imagens] });
    onProgresso({ feito: ++feito, total: urlsArquivos.length, etapa: "questões" });
  }

  // 2) imagens das questões (pula as que já estão no cache)
  const todasImagens = [...new Set([...imagensPorEsp.values()].flatMap((v) => v.imagens))];
  const faltando = [];
  for (const url of todasImagens) if (!(await cache.match(url))) faltando.push(url);
  let feitas = 0;
  let falhas = 0;
  onProgresso({ feito: 0, total: faltando.length, etapa: "imagens" });
  const fila = [...faltando];
  await Promise.all(
    Array.from({ length: PARALELO }, async () => {
      while (fila.length) {
        const url = fila.shift();
        try {
          await guardar(cache, url);
        } catch {
          falhas++;
        }
        onProgresso({ feito: ++feitas, total: faltando.length, etapa: "imagens" });
      }
    })
  );

  const em = new Date().toISOString();
  for (const [esp, v] of imagensPorEsp) lista[esp] = { arquivo: v.arquivo, questoes: v.questoes, imagens: v.imagens.length, em };
  gravarLista(lista);
  return { falhas };
}

/** Apaga tudo o que foi baixado para offline. */
export async function removerOffline() {
  await caches.delete(CACHE_OFFLINE);
  gravarLista({});
}

function formatarMB(bytes) {
  return `${(bytes / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} MB`;
}

/**
 * Painel "Estudar offline" da tela de Questões.
 * especialidadesSemana: especialidades dos temas da semana do Curso (pode ser vazio).
 * especialidadeAtual: a do filtro aberto agora (opcional).
 */
export function renderPainelOffline(el, { especialidadesSemana = [], semana = null, especialidadeAtual = null, todasEspecialidades = [] }) {
  if (!el || !offlineDisponivel()) return;

  let baixando = false;

  async function render(mensagem = "") {
    const baixadas = especialidadesBaixadas();
    const nomesBaixados = Object.keys(baixadas).sort((a, b) => a.localeCompare(b, "pt-BR"));
    const semanaFalta = especialidadesSemana.filter((e) => !baixadas[e]);
    let uso = "";
    try {
      const est = await navigator.storage?.estimate?.();
      if (est?.usage && nomesBaixados.length) uso = ` · ${formatarMB(est.usage)} usados no aparelho`;
    } catch {
      /* sem estimativa */
    }
    const opcoes = todasEspecialidades
      .filter((e) => !baixadas[e])
      .map((e) => `<option value="${escapeHtml(e)}" ${e === especialidadeAtual ? "selected" : ""}>${escapeHtml(e)}</option>`)
      .join("");

    el.innerHTML = `
      <div class="card offline-painel">
        <h3 style="margin-bottom:4px;">Estudar offline</h3>
        <p class="page-header__desc" style="margin-top:0;">Baixe as questões (com imagens) para responder sem internet. As respostas ficam guardadas no aparelho e sobem sozinhas quando a conexão voltar.</p>
        ${
          nomesBaixados.length
            ? `<p style="font-size:var(--fs-sm);margin:8px 0;"><strong>Já no aparelho:</strong> ${nomesBaixados
                .map((e) => `${escapeHtml(e)} (${baixadas[e].questoes.toLocaleString("pt-BR")})`)
                .join(" · ")}${uso}</p>`
            : ""
        }
        <div class="offline-painel__acoes">
          ${
            especialidadesSemana.length && semanaFalta.length
              ? `<button type="button" class="btn btn--primary" data-offline-semana>Baixar a semana ${semana ?? ""} do Curso (${escapeHtml(semanaFalta.join(", "))})</button>`
              : especialidadesSemana.length
                ? `<span class="badge" style="color:var(--color-success);border-color:var(--color-success-soft);">✓ Semana ${semana ?? ""} do Curso disponível offline</span>`
                : ""
          }
          ${
            opcoes
              ? `<span class="offline-painel__outra">
                  <select data-offline-select aria-label="Especialidade para baixar">${opcoes}</select>
                  <button type="button" class="btn btn--secondary" data-offline-uma>Baixar</button>
                </span>`
              : ""
          }
          ${nomesBaixados.length ? `<button type="button" class="btn btn--ghost" data-offline-remover>Apagar downloads</button>` : ""}
        </div>
        <p class="offline-painel__status" role="status" style="font-size:var(--fs-sm);margin-top:8px;">${escapeHtml(mensagem)}</p>
      </div>`;

    el.querySelector("[data-offline-semana]")?.addEventListener("click", () => baixar(semanaFalta));
    el.querySelector("[data-offline-uma]")?.addEventListener("click", () => {
      const esp = el.querySelector("[data-offline-select]")?.value;
      if (esp) baixar([esp]);
    });
    el.querySelector("[data-offline-remover]")?.addEventListener("click", async () => {
      if (!confirm("Apagar as questões baixadas deste aparelho? Suas respostas não são afetadas.")) return;
      await removerOffline();
      render("Downloads apagados.");
    });
  }

  async function baixar(especialidades) {
    if (baixando) return;
    baixando = true;
    el.querySelectorAll("button, select").forEach((b) => (b.disabled = true));
    const statusEl = el.querySelector(".offline-painel__status");
    try {
      const { falhas } = await baixarEspecialidades(especialidades, ({ feito, total, etapa }) => {
        if (statusEl) statusEl.textContent = `Baixando ${etapa}… ${feito}/${total}`;
      });
      baixando = false;
      render(
        falhas
          ? `Pronto, mas ${falhas} imagem(ns) não baixaram. Toque em baixar de novo com internet para completar.`
          : "Pronto! Essas questões agora abrem sem internet."
      );
    } catch {
      baixando = false;
      render("Não foi possível baixar agora. Confira a internet e tente de novo.");
    }
  }

  render();
}
