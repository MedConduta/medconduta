/**
 * Hospital 3D — siglas explicadas na hora (Camada 3: "nenhum termo difícil
 * sem explicação"). Só siglas de significado único e consagrado; tocar na
 * sigla sublinhada mostra o significado.
 */
export const GLOSSARIO = {
  PA: "pressão arterial",
  PAS: "pressão arterial sistólica",
  PAD: "pressão arterial diastólica",
  PAM: "pressão arterial média",
  FC: "frequência cardíaca",
  FR: "frequência respiratória",
  SpO2: "saturação de oxigênio medida pelo oxímetro",
  IAM: "infarto agudo do miocárdio",
  AVC: "acidente vascular cerebral",
  TEP: "tromboembolismo pulmonar",
  TVP: "trombose venosa profunda",
  IC: "insuficiência cardíaca",
  ECG: "eletrocardiograma",
  RCP: "reanimação cardiopulmonar",
  PCR: "parada cardiorrespiratória (ou proteína C reativa, conforme o contexto)",
  DPOC: "doença pulmonar obstrutiva crônica",
  DM: "diabetes mellitus",
  HAS: "hipertensão arterial sistêmica",
  DRC: "doença renal crônica",
  TFG: "taxa de filtração glomerular",
  IRA: "insuficiência renal aguda (lesão renal aguda)",
  ITU: "infecção do trato urinário",
  PAC: "pneumonia adquirida na comunidade",
  HIV: "vírus da imunodeficiência humana",
  IST: "infecção sexualmente transmissível",
  ISTs: "infecções sexualmente transmissíveis",
  TB: "tuberculose",
  SUS: "Sistema Único de Saúde",
  UBS: "Unidade Básica de Saúde",
  ESF: "Estratégia Saúde da Família",
  ACS: "agente comunitário de saúde",
  UTI: "unidade de terapia intensiva",
  IOT: "intubação orotraqueal",
  VM: "ventilação mecânica",
  TC: "tomografia computadorizada",
  RM: "ressonância magnética",
  USG: "ultrassonografia",
  RX: "radiografia (raio-X)",
  IMC: "índice de massa corporal",
  HbA1c: "hemoglobina glicada (média da glicose dos últimos meses)",
  TOTG: "teste oral de tolerância à glicose",
  IG: "idade gestacional",
  DUM: "data da última menstruação",
  RN: "recém-nascido",
  RNPT: "recém-nascido pré-termo",
  TCE: "traumatismo cranioencefálico",
  ATLS: "protocolo de atendimento inicial ao politraumatizado",
  ASA: "classificação de risco anestésico da Sociedade Americana de Anestesiologistas",
  IECA: "inibidor da enzima conversora de angiotensina",
  BRA: "bloqueador do receptor de angiotensina",
  AINE: "anti-inflamatório não esteroide",
  AINEs: "anti-inflamatórios não esteroides",
  EV: "endovenoso (na veia)",
  VO: "via oral",
  LCR: "líquido cefalorraquidiano (líquor)",
  EPI: "equipamento de proteção individual",
  EPIs: "equipamentos de proteção individual",
};

const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const RE = new RegExp(`(^|[^\\wÀ-ú])(${Object.keys(GLOSSARIO).sort((a, b) => b.length - a.length).join("|")})(?=$|[^\\wÀ-ú])`, "g");

/**
 * Texto do cartão em HTML seguro: **negrito** vira <b>, siglas viram botões
 * que mostram o significado. `ocultar` troca os trechos marcados por lacunas.
 */
export function textoCartao(texto, { ocultar = false, marcas = null } = {}) {
  const partes = marcas || partesOcultaveis(texto);
  let html = "";
  for (const p of partes) {
    if (p.oculto) {
      html += ocultar
        ? `<span class="hosp-lacuna" aria-label="trecho escondido">${"▁".repeat(Math.min(12, Math.max(4, p.texto.length)))}</span>`
        : `<b class="hosp-revelado">${siglas(escapar(p.texto))}</b>`;
    } else html += siglas(escapar(p.texto));
  }
  return html;
}

function siglas(html) {
  return html.replace(RE, (m, antes, sigla) => `${antes}<button type="button" class="hosp-sigla" data-sigla="${sigla}">${sigla}</button>`);
}

/**
 * Divide o texto em trechos; os escondíveis são o que está em **negrito** ou,
 * se não houver negrito, os números com unidade.
 */
export function partesOcultaveis(texto) {
  const partes = [];
  if (texto.includes("**")) {
    texto.split(/\*\*/).forEach((t, i) => t && partes.push({ texto: t, oculto: i % 2 === 1 }));
    return partes;
  }
  const re = /([<>≥≤]=?\s?)?\d+(?:[.,]\d+)?(?:\s?[–-]\s?\d+(?:[.,]\d+)?)?\s?(?:%|mmHg|mg\/dL|mg|mL\/kg|mL|kg|g\/dL|g|h|horas|dias|semanas|meses|anos|min|minutos|°C|UI)?/g;
  let ultimo = 0;
  for (const m of texto.matchAll(re)) {
    if (!/\d/.test(m[0])) continue;
    if (m.index > ultimo) partes.push({ texto: texto.slice(ultimo, m.index), oculto: false });
    partes.push({ texto: m[0].trim(), oculto: true });
    ultimo = m.index + m[0].length;
    if (m[0].endsWith(" ")) partes.push({ texto: " ", oculto: false });
  }
  if (ultimo < texto.length) partes.push({ texto: texto.slice(ultimo), oculto: false });
  return partes;
}

export function significado(sigla) {
  return GLOSSARIO[sigla] || null;
}
