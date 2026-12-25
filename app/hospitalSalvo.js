/**
 * Progresso do Hospital Universitário salvo sozinho na conta.
 *
 * O jogo (app/hospital/universitario.html, na mesma origem) grava o progresso no
 * localStorage do aparelho: "medconduta.hu.v1" (temas, erros, revisões, personagem,
 * ajustes) e "medconduta.hu.plantao" (o plantão de 12 horas do dia). Esta camada:
 *  - ao abrir a aba, traz da conta a versão mais nova (outro aparelho) antes de o jogo
 *    carregar; se a deste aparelho for mais nova (ou a conta ainda não tiver nada), envia
 *    a deste aparelho, assim o progresso de quem já jogava não se perde;
 *  - enquanto o jogo está aberto, a cada mudança envia uma cópia para a conta
 *    (store "hospital", registro "estado"), pela mesma fila do resto da plataforma,
 *    que guarda no aparelho na hora e reenvia se a internet cair.
 * Fica num store próprio: nunca mexe nas respostas e estatísticas da plataforma.
 */
import { getItem, setItem } from "./db.js";
import { getEmail } from "./auth.js";

export const CHAVES_HOSPITAL = ["medconduta.hu.v1", "medconduta.hu.plantao"];
const META = "medconduta.hu.salvo"; // { email, ts }: de quem é o progresso deste aparelho e quando mudou
const STORE = "hospital";
const ID = "estado";
const ESPERA_MS = 2500;

function lerMeta() {
  try {
    return JSON.parse(localStorage.getItem(META) || "null") || {};
  } catch {
    return {};
  }
}

function gravarMeta(meta) {
  try {
    localStorage.setItem(META, JSON.stringify(meta));
  } catch {
    /* sem espaço: segue */
  }
}

function dadosLocais() {
  const dados = {};
  for (const k of CHAVES_HOSPITAL) dados[k] = localStorage.getItem(k);
  return dados;
}

function temAlgoLocal() {
  return CHAVES_HOSPITAL.some((k) => localStorage.getItem(k) !== null);
}

function aplicar(dados) {
  for (const k of CHAVES_HOSPITAL) {
    const v = dados ? dados[k] : null;
    try {
      if (v === null || v === undefined) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* sem espaço: fica a versão do aparelho */
    }
  }
}

const ehObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/** Junta dois valores do salvo sem perder nada: objetos somam as chaves, números ficam com o maior. */
function juntarValor(conta, aparelho) {
  if (ehObjeto(conta) && ehObjeto(aparelho)) {
    const r = { ...conta };
    for (const k of Object.keys(aparelho)) r[k] = k in conta ? juntarValor(conta[k], aparelho[k]) : aparelho[k];
    return r;
  }
  if (Array.isArray(conta) && Array.isArray(aparelho)) {
    const vistos = new Set(conta.map((x) => JSON.stringify(x)));
    return [...conta, ...aparelho.filter((x) => !vistos.has(JSON.stringify(x)))];
  }
  if (typeof conta === "number" && typeof aparelho === "number") return Math.max(conta, aparelho);
  return conta === undefined || conta === null ? aparelho : conta;
}

// personagem, nome, ajustes e onde a pessoa parou ficam como estão na conta
const DA_CONTA = new Set(["av", "nome", "cfg", "volta", "viu"]);

/** Junta o progresso da conta com o de um aparelho que nunca sincronizou (temas, missões, erros, revisões). */
export function juntarDados(conta, aparelho) {
  const ler = (d, k) => {
    try {
      return JSON.parse(d[k] || "null");
    } catch {
      return null;
    }
  };
  const c = ler(conta, CHAVES_HOSPITAL[0]);
  const a = ler(aparelho, CHAVES_HOSPITAL[0]);
  let salvo = c || a;
  if (c && a) {
    salvo = { ...c };
    for (const k of Object.keys(a)) if (!DA_CONTA.has(k)) salvo[k] = k in c ? juntarValor(c[k], a[k]) : a[k];
  }
  // plantão: fica o do dia mais recente e, no mesmo dia, o que atendeu mais pacientes
  const pc = ler(conta, CHAVES_HOSPITAL[1]);
  const pa = ler(aparelho, CHAVES_HOSPITAL[1]);
  // o dia vem como "2026-12-9": compara como data, não como texto
  const dia = (p) => {
    const [a, m, d] = String(p.dia || "").split("-").map(Number);
    return a ? a * 10000 + (m || 0) * 100 + (d || 0) : 0;
  };
  const maisNovo = (x, y) => dia(x) > dia(y) || (dia(x) === dia(y) && (x.n || 0) > (y.n || 0));
  const plantao = !pc ? pa : !pa ? pc : maisNovo(pa, pc) ? pa : pc;
  return {
    [CHAVES_HOSPITAL[0]]: salvo ? JSON.stringify(salvo) : null,
    [CHAVES_HOSPITAL[1]]: plantao ? JSON.stringify(plantao) : null,
  };
}

/** Envia o progresso deste aparelho para a conta (fica na fila se estiver sem internet). */
export async function enviarSalvo() {
  const email = getEmail();
  if (!email) return;
  const meta = lerMeta();
  const ts = meta.ts || Date.now();
  gravarMeta({ email: email.toLowerCase(), ts });
  await setItem(STORE, { id: ID, ts, dados: dadosLocais() }).catch(() => {});
}

/**
 * Chamar antes de abrir o jogo: deixa no aparelho a versão mais nova do progresso.
 * Não espera mais que alguns segundos pela conta; sem resposta, abre com a do aparelho.
 */
export async function prepararSalvo() {
  const email = (getEmail() || "").toLowerCase();
  if (!email) return;
  let meta = lerMeta();
  // progresso de outra conta neste aparelho não vai para esta conta
  if (meta.email && meta.email !== email) {
    aplicar(null);
    meta = {};
    gravarMeta(meta);
  }
  const remoto = await Promise.race([
    getItem(STORE, ID).catch(() => undefined),
    new Promise((ok) => setTimeout(() => ok(undefined), 4000)),
  ]);
  if (remoto === undefined) return; // conta não respondeu: segue com o do aparelho
  // aparelho usado antes do salvamento na conta (tem progresso, mas nunca sincronizou): junta os dois
  if (remoto && remoto.ts && !meta.ts && temAlgoLocal()) {
    aplicar(juntarDados(remoto.dados || {}, dadosLocais()));
    gravarMeta({ email, ts: Date.now() });
    await enviarSalvo();
    return;
  }
  if (remoto && remoto.ts && remoto.ts > (meta.ts || 0)) {
    aplicar(remoto.dados);
    gravarMeta({ email, ts: remoto.ts });
    return;
  }
  if (temAlgoLocal() && (!remoto || !remoto.ts || (meta.ts || 0) > remoto.ts || !meta.ts)) {
    if (!meta.ts) gravarMeta({ email, ts: Date.now() });
    await enviarSalvo();
  }
}

/** Enquanto o jogo está aberto, envia cada mudança para a conta. Devolve a função de parar. */
export function vigiarSalvo() {
  let espera = null;
  const enviarJa = () => {
    if (espera === null) return;
    clearTimeout(espera);
    espera = null;
    enviarSalvo();
  };
  const aoMudar = (e) => {
    if (e.storageArea !== localStorage) return;
    if (e.key !== null && !CHAVES_HOSPITAL.includes(e.key)) return;
    const email = (getEmail() || "").toLowerCase();
    gravarMeta({ email, ts: Date.now() });
    clearTimeout(espera);
    espera = setTimeout(enviarJa, ESPERA_MS);
  };
  const aoEsconder = () => {
    if (document.visibilityState === "hidden") enviarJa();
  };
  window.addEventListener("storage", aoMudar);
  document.addEventListener("visibilitychange", aoEsconder);
  window.addEventListener("pagehide", enviarJa);
  return () => {
    enviarJa();
    window.removeEventListener("storage", aoMudar);
    document.removeEventListener("visibilitychange", aoEsconder);
    window.removeEventListener("pagehide", enviarJa);
  };
}
