/**
 * Hospital 3D — sons leves (Camada 7), gerados na hora pelo navegador, sem
 * arquivos de áudio. Podem ser desligados nos Ajustes.
 */
let ctx = null;
let ligado = true;

export function ligarSons(sim) {
  ligado = Boolean(sim);
}

function audio() {
  if (!ligado) return null;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    return null;
  }
  return ctx;
}

function nota(freq, inicio, duracao, volume = 0.08, tipo = "sine") {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = tipo;
  o.frequency.value = freq;
  const t0 = a.currentTime + inicio;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duracao);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + duracao + 0.05);
}

export const som = {
  toque: () => nota(880, 0, 0.08, 0.04),
  acerto: () => {
    nota(660, 0, 0.14);
    nota(990, 0.1, 0.2);
  },
  erro: () => {
    nota(330, 0, 0.18, 0.07, "triangle");
    nota(247, 0.14, 0.24, 0.07, "triangle");
  },
  festa: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.11, 0.3, 0.07)),
  elevador: () => {
    nota(1175, 0, 0.5, 0.05);
    nota(880, 0.25, 0.7, 0.05);
  },
  monitor: () => nota(1000, 0, 0.07, 0.025, "square"),
};
