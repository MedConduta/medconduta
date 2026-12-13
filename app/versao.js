/**
 * MedConduta — novo login a cada versão nova do site.
 *
 * A versão do site é o CACHE_VERSION do sw.js (sobe a cada publicação). Quando
 * a pessoa entra, guardamos a versão em que ela entrou. Se o app abrir numa
 * versão diferente, a sessão é encerrada e ela precisa entrar de novo — assim
 * todo mundo passa a usar o código novo, sem aba presa na versão antiga.
 *
 * Antes de encerrar, as respostas que ainda estão na fila local (db.js) são
 * enviadas. O que não der para enviar (sem internet, por exemplo) continua
 * guardado no aparelho, na fila do e-mail, e sai sozinho depois do novo login.
 */

import { sair } from "./auth.js";
import { sincronizarPendentes } from "./db.js";

const CHAVE_VERSAO = "medconduta:versao_login";
const AGUARDANDO = "aguardando";
const CHAVE_AVISO = "medconduta:aviso_versao";

/** Pergunta ao service worker que controla a página qual versão ele serve. */
export function versaoEmUso(timeoutMs = 1500) {
  const sw = typeof navigator !== "undefined" && navigator.serviceWorker?.controller;
  if (!sw) return Promise.resolve(null);
  return new Promise((resolve) => {
    const canal = new MessageChannel();
    const t = setTimeout(() => resolve(null), timeoutMs);
    canal.port1.onmessage = (e) => {
      clearTimeout(t);
      resolve(e.data?.versao || null);
    };
    try {
      sw.postMessage({ tipo: "versao" }, [canal.port2]);
    } catch {
      clearTimeout(t);
      resolve(null);
    }
  });
}

/** Chamado logo depois de um login bem-sucedido. */
export function marcarLoginFeito() {
  localStorage.setItem(CHAVE_VERSAO, AGUARDANDO);
  localStorage.removeItem(CHAVE_AVISO);
}

/**
 * Confere se a sessão foi aberta nesta versão do site. Devolve true se a
 * sessão foi encerrada (a página precisa mostrar o login de novo).
 */
export async function exigirLoginSeVersaoNova() {
  const versao = await versaoEmUso();
  // Sem service worker ativo (primeira visita, Ctrl+Shift+R): não dá para
  // saber a versão — segue normal e confere na próxima abertura.
  if (!versao) return false;

  const salva = localStorage.getItem(CHAVE_VERSAO);
  if (salva === versao) return false;
  if (salva === AGUARDANDO) {
    localStorage.setItem(CHAVE_VERSAO, versao);
    return false;
  }

  // Versão nova (ou sessão de antes deste controle): envia a fila e sai.
  await Promise.race([
    sincronizarPendentes().catch(() => {}),
    new Promise((r) => setTimeout(r, 8000)),
  ]);
  localStorage.removeItem(CHAVE_VERSAO);
  localStorage.setItem(CHAVE_AVISO, "1");
  await sair();
  return true;
}

/** Mensagem para a tela de login quando a sessão caiu por versão nova. */
export function avisoDeVersaoNova() {
  return localStorage.getItem(CHAVE_AVISO) === "1"
    ? "O MedConduta foi atualizado. Entre de novo para usar a versão nova — seu progresso está salvo."
    : "";
}
