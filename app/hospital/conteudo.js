/**
 * Hospital 3D — conteúdo das salas (Camada 3).
 *
 * O conteúdo fica fora do jogo, em data/hospital/: um arquivo por sala e um
 * índice leve. Tudo é gerado a partir dos temas, flashcards e questões da
 * plataforma (ferramentas/hospital3d/gerar_conteudo.py). Cada tema usa o
 * código fixo do temas.json, então dá para acrescentar temas sem perder o
 * progresso.
 */
const BASE = "data/hospital/";
const cache = new Map();

function baixar(caminho) {
  if (!cache.has(caminho)) {
    const p = fetch(BASE + caminho)
      .then((r) => {
        if (!r.ok) throw new Error(`Falha ao carregar ${caminho}: ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        cache.delete(caminho);
        throw e;
      });
    cache.set(caminho, p);
  }
  return cache.get(caminho);
}

/** Lista leve de todos os temas: {id, titulo, sala, prioridade, categoria}. */
export async function carregarIndice() {
  return (await baixar("indice.json")).temas;
}

/** Pacote completo de uma sala: {sala, temas: [...]}. */
export async function carregarSala(codigo) {
  return baixar(`${codigo}.json`);
}

export async function carregarTema(sala, temaId) {
  const pacote = await carregarSala(sala);
  return pacote.temas.find((t) => t.id === temaId) || null;
}

/**
 * Rótulo honesto da origem da questão: prova real só quando a instituição e o
 * ano estão no banco; as criadas pela plataforma são ditas como criadas.
 */
export function origemQuestao(q) {
  if (q.real) return { tipo: "real", texto: `Prova real · ${q.instituicao} ${q.ano}` };
  if (q.criada) return { tipo: "criada", texto: "Criada pela plataforma (não é de prova)" };
  return { tipo: "banco", texto: "Questão de banco (prova de origem não informada)" };
}

/** Embaralha uma cópia (Fisher-Yates). */
export function embaralhar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
