/**
 * MedConduta — Service Worker
 * Cache-first para o app shell inteiro. Requisições do mesmo domínio não
 * pré-cacheadas são armazenadas em runtime na primeira visita.
 */

const CACHE_VERSION = "medconduta-v382";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",

  "./styles/tokens.css",
  "./styles/base.css",
  "./styles/layout.css",
  "./styles/components.css",

  "./app/main.js",
  "./app/router.js",
  "./app/db.js",
  "./app/sm2.js",
  "./app/planner.js",
  "./app/curriculo.js",
  "./app/revisaoCurso.js",
  "./app/pausaCurso.js",
  "./app/cargaCurso.js",
  "./app/prioridadeProva.js",
  "./app/flashcards.js",
  "./app/favoritos.js",
  "./app/anotacoes.js",
  "./app/motivoErro.js",
  "./app/backup.js",
  "./app/theme.js",
  "./app/utils.js",
  "./app/ai.js",
  "./app/rag.js",
  "./app/areas.js",
  "./app/iaConteudo.js",
  "./app/questoesIndex.js",
  "./app/bancoQuestoes.js",

  "./app/components/sidebar.js",
  "./app/components/flowchart.js",
  "./app/components/icons.js",
  "./app/components/streak.js",
  "./app/components/statTile.js",
  "./app/components/topbar.js",
  "./app/components/celebracaoFoco.js",
  "./app/components/busca.js",
  "./app/components/editorAnotacao.js",
  "./app/components/grifo.js",

  "./app/views/conteudo.js",
  "./app/views/assistente.js",
  "./app/views/questoes.js",
  "./app/views/planejador.js",
  "./app/views/curso.js",
  "./app/views/flashcards.js",
  "./app/views/admin.js",
  "./app/views/conta.js",
  "./app/views/inicio.js",
  "./app/views/revisar.js",
  "./app/revisarHoje.js",
  "./app/focoCurso.js",
  "./app/ultimaAtividade.js",
  "./app/barraRolagem.js",
  "./app/arrastarRolagem.js",
  "./app/versao.js",
  // demais módulos: o main.js importa todos de uma vez, então o app só abre
  // sem internet se todos estiverem no cache
  "./app/auth.js",
  "./app/constancia.js",
  "./app/cronograma.js",
  "./app/erros.js",
  "./app/evolucao.js",
  "./app/foco.js",
  "./app/iaCache.js",
  "./app/metaDiaria.js",
  "./app/modo.js",
  "./app/offline.js",
  "./app/planejamentoSemanal.js",
  "./app/prontidao.js",
  "./app/relatorioSemanal.js",
  "./app/reportarQuestao.js",
  "./app/revisaoAltoRendimento.js",
  "./app/simulados.js",
  "./app/views/analiseDesempenho.js",
  "./app/views/cronograma.js",
  "./app/views/erros.js",
  "./app/views/foco.js",
  "./app/views/login.js",
  "./app/views/planejamentoSemanal.js",
  "./app/views/prontidao.js",
  "./app/views/relatorioSemanal.js",
  "./app/views/revisaoAltoRendimento.js",
  "./app/views/simulados.js",

  "./data/temas.json",
  "./data/fluxogramas.json",
  // banco de questões: só o índice leve; os arquivos por especialidade entram no cache
  // quando a pessoa abre uma questão daquela especialidade (ver fetch abaixo)
  "./data/questoes/indice.json",
  "./data/curriculo.json",
  "./data/videoaulas.json",
  "./data/flashcards.json",

  "./icons/icon.svg",
  "./icons/icon-maskable.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        // Busca cada arquivo ignorando o cache HTTP do navegador (`cache: "reload"`).
        // cache.addAll() usa fetch() padrão, que pode servir uma versão antiga do
        // disco do navegador mesmo com CACHE_VERSION novo — resultando num Worker
        // "atualizado" que na prática guarda código desatualizado.
        Promise.all(
          PRECACHE_URLS.map((url) =>
            fetch(url, { cache: "reload" }).then((res) => {
              if (!res.ok) throw new Error(`Falha ao pré-cachear ${url}: ${res.status}`);
              return cache.put(url, res);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

// Cache das questões baixadas para estudar offline (ver app/offline.js). Tem
// nome fixo e sobrevive às trocas de versão do app.
const CACHE_OFFLINE = "medconduta-offline";

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION && k !== CACHE_OFFLINE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// A página pergunta qual versão está em uso para exigir novo login a cada
// versão nova (ver app/versao.js).
self.addEventListener("message", (event) => {
  if (event.data?.tipo === "versao" && event.ports[0]) {
    event.ports[0].postMessage({ versao: CACHE_VERSION });
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1) cache da versão atual; 2) rede (e guarda); 3) sem rede: o que foi
  // baixado para offline. O cache offline só entra sem rede, para nunca
  // servir questão desatualizada quando há internet.
  event.respondWith(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.match(request))
      .then((cached) => {
        if (cached) return cached;

        return fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const clone = response.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() =>
            caches
              .open(CACHE_OFFLINE)
              .then((cache) => cache.match(request, { ignoreSearch: true }))
              .then((offline) => {
                if (offline) return offline;
                if (request.mode === "navigate") return caches.match("./index.html");
                return new Response("", { status: 504, statusText: "Offline" });
              })
          );
      })
  );
});
