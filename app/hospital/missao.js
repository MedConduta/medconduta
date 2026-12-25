/**
 * Hospital 3D — missão de um tema (Camada 4).
 *
 * Ordem: Ver (leio um cartão curto) → Lembrar (o negrito some e eu tento
 * lembrar) → Inspecionar (uma informação foi trocada de propósito e eu acho o
 * erro) → Decidir (respondo uma questão e vejo o porquê). O que eu errar volta
 * no fim. No final ganho de 1 a 3 estrelas.
 *
 * Os cartões e questões vêm da plataforma; a frase "trocada" do Inspecionar é
 * montada pelo jogo e sempre dita como alterada de propósito.
 */
import { textoCartao, partesOcultaveis, significado } from "./glossario.js";
import { origemQuestao, embaralhar } from "./conteudo.js";
import { registrarMissao, registrarQuestao, diasEntre, hoje } from "./progresso.js";
import { som } from "./sons.js";

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LETRAS = "ABCDE";
const NOMES = { ver: "Ver", lembrar: "Lembrar", inspecionar: "Inspecionar", decidir: "Decidir" };

export function estrelasPorNota(acertos, total) {
  if (!total) return 2;
  const n = acertos / total;
  return n >= 0.85 ? 3 : n >= 0.6 ? 2 : 1;
}

function temOculto(c) {
  return partesOcultaveis(c.texto).some((p) => p.oculto);
}

/** Monta a frase alterada: troca um trecho escondível por um de outro cartão. */
export function montarInspecao(cartoes) {
  const cands = embaralhar(cartoes.filter(temOculto));
  if (cands.length < 3) return null;
  const tres = cands.slice(0, 3);
  const numero = (t) => /\d/.test(t);
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const alvoI = (tentativa + Math.floor(Math.random() * 3)) % 3;
    const partes = partesOcultaveis(tres[alvoI].texto);
    const ocultos = partes.filter((p) => p.oculto);
    const trocado = ocultos[Math.floor(Math.random() * ocultos.length)];
    const doadores = tres
      .filter((_, i) => i !== alvoI)
      .flatMap((c) => partesOcultaveis(c.texto).filter((p) => p.oculto))
      .filter((p) => numero(p.texto) === numero(trocado.texto) && p.texto.trim().toLowerCase() !== trocado.texto.trim().toLowerCase())
      .filter((p) => !tres[alvoI].texto.toLowerCase().includes(p.texto.toLowerCase()));
    if (!doadores.length) continue;
    const novo = doadores[Math.floor(Math.random() * doadores.length)].texto;
    const alterado = partes.map((p) => (p === trocado ? { texto: novo, oculto: true, trocado: true } : p));
    return {
      frases: tres.map((c, i) => (i === alvoI ? alterado : partesOcultaveis(c.texto))),
      alvo: alvoI,
      original: partes,
      certo: trocado.texto,
      errado: novo,
    };
  }
  return null;
}

/** Desenha uma questão comentada. aoResponder(acertou) é chamado uma vez. */
export function desenharQuestao(el, q, { aoResponder, rotuloContinuar = "Continuar", aoContinuar, modoProva = false } = {}) {
  const origem = origemQuestao(q);
  el.innerHTML = `
    <p class="hosp-origem hosp-origem--${origem.tipo}">${escapar(origem.texto)}</p>
    <p class="hosp-enunciado">${escapar(q.enunciado).replace(/\n/g, "<br>")}</p>
    <div class="hosp-alts">${q.alternativas
      .map((a, i) => `<button type="button" class="hosp-alt" data-i="${i}"><b>${LETRAS[i]}</b><span>${escapar(a)}</span></button>`)
      .join("")}</div>
    <div class="hosp-porque" hidden></div>`;
  const porque = el.querySelector(".hosp-porque");
  el.querySelector(".hosp-alts").addEventListener("click", (e) => {
    const b = e.target.closest(".hosp-alt");
    if (!b || el.dataset.respondida) return;
    el.dataset.respondida = "1";
    const i = Number(b.dataset.i);
    const acertou = i === q.gabarito;
    if (modoProva) {
      b.classList.add("is-marcada");
      aoResponder?.(acertou, i);
      return;
    }
    el.querySelectorAll(".hosp-alt").forEach((x, k) => {
      x.disabled = true;
      if (k === q.gabarito) x.classList.add("is-certa");
      else if (k === i) x.classList.add("is-errada");
    });
    (acertou ? som.acerto : som.erro)();
    porque.hidden = false;
    porque.innerHTML = `<strong>${acertou ? "Acertou!" : `Resposta certa: ${LETRAS[q.gabarito]}`}</strong>
      <p>${escapar(q.comentario).replace(/\n/g, "<br>")}</p>
      ${aoContinuar ? `<button type="button" class="hosp-primario" data-continuar>${rotuloContinuar}</button>` : ""}`;
    porque.querySelector("[data-continuar]")?.addEventListener("click", aoContinuar);
    porque.scrollIntoView({ block: "nearest", behavior: "smooth" });
    aoResponder?.(acertou, i);
  });
}

/**
 * Abre a missão de `tema` dentro de `el`. Chama aoReagir("acerto"|"erro")
 * para a equipe reagir no 3D e aoFim({estrelas, proxima}) no final.
 */
export function abrirMissao(el, { tema, sala, responsavel, aoReagir, aoFim, aoFechar }) {
  const comOculto = tema.cartoes.filter(temOculto);
  const base = comOculto.length >= 2 ? comOculto : tema.cartoes;
  const ver = embaralhar(base).slice(0, 2);
  if (!ver.length && tema.resumo) ver.push({ secao: "Resumo", texto: tema.resumo.slice(0, 300) });
  const inspecao = montarInspecao(tema.cartoes);
  const questoes = embaralhar(tema.questoes).slice(0, 2);

  const passos = [
    ...ver.map((c) => ({ tipo: "ver", cartao: c })),
    ...ver.filter(temOculto).map((c) => ({ tipo: "lembrar", cartao: c })),
    ...(inspecao ? [{ tipo: "inspecionar", inspecao }] : []),
    ...questoes.map((q) => ({ tipo: "decidir", q })),
  ];
  const tipos = [...new Set(passos.map((p) => p.tipo))];
  let i = 0;
  let acertos = 0;
  let pontuados = 0;
  let errou = false;
  const repescagem = [];
  let naRepescagem = false;

  function cabecalho(p) {
    const etapa = tipos.indexOf(p.tipo);
    return `
      <div class="hosp-missao__topo">
        <button type="button" class="hosp-fechar" data-fechar aria-label="Fechar missão">✕</button>
        <div>
          <p class="hosp-missao__tema">${escapar(tema.titulo)}</p>
          <ol class="hosp-etapas">${tipos
            .map((t, k) => `<li class="${k < etapa ? "is-feita" : k === etapa ? "is-atual" : ""}">${NOMES[t]}</li>`)
            .join("")}</ol>
        </div>
      </div>
      ${naRepescagem ? '<p class="hosp-repescagem">Revendo o que você errou</p>' : ""}`;
  }

  function pontuar(acertou) {
    if (naRepescagem) return;
    pontuados += 1;
    if (acertou) acertos += 1;
    else errou = true;
  }

  function proximo() {
    i += 1;
    if (i >= passos.length && !naRepescagem && repescagem.length) {
      naRepescagem = true;
      passos.push(...repescagem);
    }
    if (i >= passos.length) return terminar();
    desenhar();
  }

  function desenhar() {
    const p = passos[i];
    el.scrollTop = 0;
    if (p.tipo === "ver") {
      el.innerHTML = `${cabecalho(p)}
        <div class="hosp-cartao"><p class="hosp-cartao__secao">${escapar(p.cartao.secao)}</p>
          <p class="hosp-cartao__texto">${textoCartao(p.cartao.texto)}</p></div>
        <p class="hosp-ajuda">Leia com calma. Toque numa sigla sublinhada para ver o que ela quer dizer.</p>
        <button type="button" class="hosp-primario" data-ok>Entendi</button>`;
      el.querySelector("[data-ok]").addEventListener("click", proximo);
    } else if (p.tipo === "lembrar") {
      el.innerHTML = `${cabecalho(p)}
        <div class="hosp-cartao"><p class="hosp-cartao__secao">Tente lembrar o que falta</p>
          <p class="hosp-cartao__texto" data-texto>${textoCartao(p.cartao.texto, { ocultar: true })}</p></div>
        <button type="button" class="hosp-primario" data-mostrar>Mostrar</button>
        <div class="hosp-duplo" hidden>
          <button type="button" class="hosp-secundario" data-nao>Não lembrei</button>
          <button type="button" class="hosp-primario" data-sim>Lembrei</button>
        </div>`;
      el.querySelector("[data-mostrar]").addEventListener("click", (e) => {
        el.querySelector("[data-texto]").innerHTML = textoCartao(p.cartao.texto);
        e.target.hidden = true;
        el.querySelector(".hosp-duplo").hidden = false;
      });
      el.querySelector("[data-sim]").addEventListener("click", () => {
        pontuar(true);
        som.acerto();
        aoReagir?.("acerto");
        proximo();
      });
      el.querySelector("[data-nao]").addEventListener("click", () => {
        pontuar(false);
        if (!naRepescagem) repescagem.push({ ...p });
        som.erro();
        aoReagir?.("erro");
        proximo();
      });
    } else if (p.tipo === "inspecionar") {
      const { frases, alvo, original, certo, errado } = p.inspecao;
      el.innerHTML = `${cabecalho(p)}
        <p class="hosp-pergunta">Uma destas frases foi <b>trocada de propósito</b>. Qual está errada?</p>
        <div class="hosp-frases">${frases
          .map((f, k) => `<button type="button" class="hosp-frase" data-k="${k}">${textoCartao("", { marcas: f.map((x) => ({ ...x, oculto: false })) })}</button>`)
          .join("")}</div>
        <div class="hosp-porque" hidden></div>`;
      el.querySelector(".hosp-frases").addEventListener("click", (e) => {
        const b = e.target.closest(".hosp-frase");
        if (!b || el.dataset.inspecionado) return;
        el.dataset.inspecionado = "1";
        const k = Number(b.dataset.k);
        const acertou = k === alvo;
        pontuar(acertou);
        if (!acertou && !naRepescagem) repescagem.push({ ...p });
        (acertou ? som.acerto : som.erro)();
        aoReagir?.(acertou ? "acerto" : "erro");
        el.querySelectorAll(".hosp-frase").forEach((x, n) => {
          x.disabled = true;
          if (n === alvo) x.classList.add("is-errada");
        });
        const porque = el.querySelector(".hosp-porque");
        porque.hidden = false;
        porque.innerHTML = `<strong>${acertou ? "Achou o erro!" : "A frase trocada era a marcada em vermelho."}</strong>
          <p>Trocamos <s>${escapar(errado)}</s> por engano. O certo é:</p>
          <p class="hosp-cartao__texto">${textoCartao("", { marcas: original })}</p>
          <button type="button" class="hosp-primario" data-continuar>Continuar</button>`;
        porque.querySelector("[data-continuar]").addEventListener("click", () => {
          delete el.dataset.inspecionado;
          proximo();
        });
      });
    } else if (p.tipo === "decidir") {
      el.innerHTML = `${cabecalho(p)}<div class="hosp-questao"></div>`;
      desenharQuestao(el.querySelector(".hosp-questao"), p.q, {
        aoResponder: (acertou) => {
          pontuar(acertou);
          registrarQuestao({ id: p.q.id, temaId: tema.id, sala }, acertou);
          if (!acertou && !naRepescagem) repescagem.push({ ...p });
          aoReagir?.(acertou ? "acerto" : "erro");
        },
        aoContinuar: proximo,
      });
    }
  }

  function terminar() {
    const estrelas = estrelasPorNota(acertos, pontuados);
    const { proxima } = registrarMissao({ temaId: tema.id, sala, estrelas, errou });
    const dias = diasEntre(hoje(), proxima);
    const [a, m, d] = proxima.split("-");
    if (estrelas === 3) som.festa();
    el.innerHTML = `
      <div class="hosp-fim">
        <p class="hosp-missao__tema">${escapar(tema.titulo)}</p>
        <p class="hosp-estrelas" aria-label="${estrelas} de 3 estrelas">${"★".repeat(estrelas)}<span>${"★".repeat(3 - estrelas)}</span></p>
        <p class="hosp-fim__fala"><b>${escapar(responsavel?.nome || "")}</b> ${escapar(
          estrelas >= 2 ? responsavel?.falas?.acerto || "Muito bem!" : responsavel?.falas?.erro || "Vamos de novo amanhã."
        )}</p>
        <p class="hosp-ajuda">Acertos na primeira tentativa: ${acertos} de ${pontuados}. Este tema volta para revisão ${
          dias <= 1 ? "amanhã" : `em ${dias} dias`
        } (${d}/${m}/${a}).</p>
        <button type="button" class="hosp-primario" data-fim>Continuar</button>
      </div>`;
    el.querySelector("[data-fim]").addEventListener("click", () => aoFim?.({ estrelas, proxima, temaId: tema.id }));
    aoReagir?.(estrelas === 3 ? "festa" : estrelas === 2 ? "acerto" : "erro", estrelas);
  }

  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-fechar]")) aoFechar?.();
    const s = e.target.closest(".hosp-sigla");
    if (s) {
      const sig = significado(s.dataset.sigla);
      s.classList.toggle("is-aberta");
      if (sig) s.setAttribute("data-significado", sig);
    }
  });

  if (!passos.length) {
    el.innerHTML = `<p>Este tema ainda não tem cartões nem questões aqui.</p><button type="button" class="hosp-primario" data-fechar>Voltar</button>`;
    return;
  }
  desenhar();
}
