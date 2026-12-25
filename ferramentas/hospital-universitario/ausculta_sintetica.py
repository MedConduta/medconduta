"""Gera os sons de ausculta SIMULADOS (sem gravação livre confiável disponível).

Cada som é montado a partir do que os livros de semiologia descrevem: bulhas como
oscilações amortecidas de baixa frequência, sopros como ruído filtrado com a forma
(crescendo, decrescendo, em platô) e a fase do ciclo de cada lesão, e ruídos
respiratórios como ruído filtrado com a fase inspiratória e expiratória. Na tela,
todos aparecem marcados como "Simulação".

Uso (da raiz do repositório): python ferramentas/hospital-universitario/ausculta_sintetica.py
Precisa de numpy e do ffmpeg no PATH. Saída: app/hospital/ausculta/sim-*.mp3
"""
import os
import subprocess
import wave

import numpy as np

SR = 22050
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
SAIDA = os.path.join(RAIZ, "app", "hospital", "ausculta")
rng = np.random.default_rng(7)


def t_(dur):
    return np.arange(int(dur * SR)) / SR


def bulha(freqs, dur, decai, amp=1.0):
    """Oscilação amortecida: soma de senoides de baixa frequência com decaimento exponencial."""
    t = t_(dur)
    s = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * a for f, a in freqs)
    env = (1 - np.exp(-t / 0.004)) * np.exp(-t / decai)
    return amp * s * env


def ruido_filtrado(dur, lo, hi):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    y = np.fft.irfft(X, n)
    return y / (np.abs(y).max() + 1e-9)


def poe(trilha, som, inicio):
    i = int(inicio * SR)
    j = min(len(trilha), i + len(som))
    if i < len(trilha):
        trilha[i:j] += som[: j - i]


def B1(amp=1.0):
    return bulha([(45, 1), (70, .7), (100, .35)], .12, .03, amp)


def B2(amp=.8):
    return bulha([(60, 1), (95, .8), (140, .4)], .09, .02, amp)


def coracao(dur, fc, fn):
    """fn(trilha, inicio_do_ciclo, periodo, k) desenha cada ciclo."""
    tr = np.zeros(int(dur * SR))
    per = 60 / fc
    k = 0
    c = 0.15
    while c < dur - per * .2:
        fn(tr, c, per, k)
        c += per * rng.uniform(.985, 1.015)
        k += 1
    return tr


def fundo(tr, nivel=.015):
    return tr + nivel * ruido_filtrado(len(tr) / SR, 20, 400)


# ───────────── coração ─────────────
def b3(tr, c, per, k):
    poe(tr, B1(), c)
    poe(tr, B2(), c + .30)
    poe(tr, bulha([(28, 1), (38, .6)], .1, .035, .55), c + .30 + .15)


def b4(tr, c, per, k):
    poe(tr, bulha([(25, 1), (35, .6)], .09, .03, .5), c - .09)
    poe(tr, B1(), c)
    poe(tr, B2(), c + .30)


def desd_fisiologico(tr, c, per, k):
    # respiração de ~4 s: na inspiração o P2 se afasta do A2 (até ~60 ms); na expiração fica único
    fase = np.sin(2 * np.pi * (c / 4.0))
    sep = max(0.0, fase) * .06
    poe(tr, B1(), c)
    poe(tr, B2(.75), c + .30)
    if sep > .015:
        poe(tr, bulha([(70, 1), (110, .6)], .08, .018, .55), c + .30 + sep)


def desd_fixo(tr, c, per, k):
    poe(tr, B1(), c)
    poe(tr, B2(.75), c + .30)
    poe(tr, bulha([(70, 1), (110, .6)], .08, .018, .6), c + .30 + .05)


def estenose_mitral(tr, c, per, k):
    poe(tr, B1(1.3), c)  # B1 hiperfonética
    poe(tr, B2(), c + .30)
    os_ = c + .30 + .08
    poe(tr, bulha([(180, 1), (260, .5)], .04, .008, .7), os_)  # estalido de abertura
    d = per - .30 - .08 - .02
    t = t_(d)
    env = np.exp(-t / .18) * .8 + np.clip((t - (d - .18)) / .18, 0, 1) * 1.0  # ruflar + reforço pré-sistólico
    poe(tr, .35 * ruido_filtrado(d, 35, 140) * env, os_ + .03)


def insuf_aortica(tr, c, per, k):
    poe(tr, B1(), c)
    poe(tr, B2(.7), c + .30)
    d = per - .30 - .06
    t = t_(d)
    env = np.exp(-t / .22)  # decrescendo, aspirativo, alta frequência
    poe(tr, .28 * ruido_filtrado(d, 250, 700) * env, c + .32)


def insuf_mitral(tr, c, per, k):
    poe(tr, B1(.8), c)
    d = .30
    t = t_(d)
    env = np.clip(t / .02, 0, 1) * np.clip((d - t) / .02, 0, 1)  # holossistólico, em platô
    poe(tr, .3 * ruido_filtrado(d, 150, 500) * env, c + .02)
    poe(tr, B2(.6), c + .32)


def atrito_pericardico(tr, c, per, k):
    def raspa(d, amp):
        t = t_(d)
        grao = (rng.random(len(t)) < .08).astype(float)
        grao = np.convolve(grao, np.hanning(40), "same")
        env = np.sin(np.pi * t / d)
        return amp * ruido_filtrado(d, 150, 900) * env * (.4 + grao)
    poe(tr, B1(.6), c)
    poe(tr, B2(.5), c + .30)
    poe(tr, raspa(.12, .45), c - .13)  # sístole atrial
    poe(tr, raspa(.16, .55), c + .08)  # sístole ventricular
    poe(tr, raspa(.12, .4), c + .38)  # enchimento diastólico rápido


# ───────────── pulmão ─────────────
def respiracao(dur, insp=1.3, exp=2.0, amp_i=1.0, amp_e=.45, lo=100, hi=900):
    base = ruido_filtrado(dur, lo, hi)
    env = np.zeros(len(base))
    tt = t_(dur)
    ciclo = insp + exp + .4
    for i, t in enumerate(tt):
        x = t % ciclo
        if x < insp:
            env[i] = amp_i * np.sin(np.pi * x / insp) ** .7
        elif x < insp + exp:
            env[i] = amp_e * np.sin(np.pi * (x - insp) / exp) ** 1.2
    return base * env * .25, ciclo, insp, exp


def tonal(dur, f0, harm, jitter=.02, amp=1.0):
    t = t_(dur)
    f = f0 * (1 + jitter * np.sin(2 * np.pi * 5.3 * t) + jitter * .5 * rng.standard_normal(len(t)).cumsum() / SR)
    fase = 2 * np.pi * np.cumsum(f) / SR
    return amp * sum(np.sin(fase * (h + 1)) / (h + 1) ** 1.3 for h in range(harm))


def roncos(dur):
    base, ciclo, insp, exp = respiracao(dur)
    tt = t_(dur)
    s = tonal(dur, 140, 6, .04, .35)
    env = np.array([(np.sin(np.pi * ((t % ciclo) - insp) / exp) if insp < t % ciclo < insp + exp else
                     .4 * np.sin(np.pi * (t % ciclo) / insp) if t % ciclo < insp else 0) for t in tt])
    return base + s * env * .6


def estridor(dur):
    base, ciclo, insp, exp = respiracao(dur, insp=1.0, exp=1.8)
    tt = t_(dur)
    s = tonal(dur, 720, 4, .015, .4)
    env = np.array([np.sin(np.pi * (t % ciclo) / insp) ** .5 if t % ciclo < insp else 0 for t in tt])
    return base + s * env * .7


def atrito_pleural(dur):
    base, ciclo, insp, exp = respiracao(dur)
    tt = t_(dur)
    out = base.copy()
    for k in range(int(dur / ciclo) + 1):
        for ini in (k * ciclo + insp * .55, k * ciclo + insp + .05):  # fim da inspiração e início da expiração
            n = 9
            for j in range(n):
                d = .03
                t = t_(d)
                clique = ruido_filtrado(d, 200, 1200) * np.exp(-t / .008) * .35
                poe(out, clique, ini + j * .045 + rng.uniform(0, .01))
    return out


def grava(nome, sinal):
    os.makedirs(SAIDA, exist_ok=True)
    s = sinal / (np.abs(sinal).max() + 1e-9) * .89
    tmp = os.path.join(SAIDA, nome + ".wav")
    with wave.open(tmp, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((s * 32767).astype(np.int16).tobytes())
    mp3 = os.path.join(SAIDA, nome + ".mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ac", "1", "-b:a", "48k", mp3], check=True)
    os.remove(tmp)
    print(nome, os.path.getsize(mp3) // 1024, "KB")


def main():
    for nome, fn in [("sim-b3", b3), ("sim-b4", b4), ("sim-desdobramento-fisiologico", desd_fisiologico),
                     ("sim-desdobramento-fixo", desd_fixo), ("sim-estenose-mitral", estenose_mitral),
                     ("sim-insuficiencia-aortica", insuf_aortica), ("sim-insuficiencia-mitral", insuf_mitral),
                     ("sim-atrito-pericardico", atrito_pericardico)]:
        dur = 12 if "fisiologico" in nome else 8
        grava(nome, fundo(coracao(dur, 72, fn)))
    grava("sim-roncos", roncos(10))
    grava("sim-estridor", estridor(9))
    grava("sim-atrito-pleural", atrito_pleural(10))


if __name__ == "__main__":
    main()
