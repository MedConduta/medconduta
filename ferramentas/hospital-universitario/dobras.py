"""Dobras de tecido pintadas na textura da camiseta (peças teeF e teeC do pessoas2.js).

A textura original da camiseta é quase lisa, e com a iluminação suave o tronco parecia um balão.
Aqui cada texel da camiseta no atlas recebe a posição 3D do ponto da malha que ele cobre (rasterizando os
triângulos no espaço UV), e um sombreado que depende dessa posição: sombra nas laterais e nas axilas,
pregas horizontais na cintura, pregas diagonais que descem das axilas, vincos na manga e a barra.
Como o tecido é tingido pela cor da roupa (cor do vértice), as dobras valem para qualquer cor.

Uso no montar.py:  novo = dobras.aplica(novo)
"""
import base64
import io
import re

import numpy as np
from PIL import Image

PECAS = ("teeF", "teeC")
PREFIXO = 'atlas:"data:image/webp;base64,'


def _malha(cab, raw, nome):
    k = cab.find(nome + ":{n:")
    seg = cab[k:k + 400]
    n = int(re.search(r"n:(\d+)", seg).group(1))
    po = int(re.search(r",p:(\d+)", seg).group(1))
    uo = int(re.search(r",u:(\d+)", seg).group(1))
    ni, io_ = map(int, re.search(r"i:\[\[(\d+),(\d+)\]", seg).groups())
    p = np.frombuffer(raw, np.int16, n * 3, po).reshape(-1, 3) / 1e4
    u = np.frombuffer(raw, np.uint16, n * 2, uo).reshape(-1, 2) / 65535 * 2048
    tri = np.frombuffer(raw, np.uint16, ni, io_).reshape(-1, 3)
    return p, u, tri


def _sobe(y, c, w):
    t = np.clip((y - c) / w, -1, 1)
    return (1 - t * t) ** 2


def _liso(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _sombra(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    a = np.abs(x)
    manga = (a > .185) & (y > 1.24)
    tronco = ~manga
    f = np.ones(len(P))
    lado = _liso(.10, .17, a) * tronco
    # laterais e axilas mais escuras (o tecido vira para dentro e recebe menos luz)
    f -= .13 * lado * (y < 1.4)
    f -= .12 * _sobe(y, 1.31, .07) * _liso(.12, .175, a) * tronco
    # pregas horizontais na cintura, mais fortes perto dos lados
    onda = np.sin((y - .95) * 2 * np.pi / .042 + 9 * a + 2.5 * np.sin(x * 37 + z * 23))
    f -= .14 * np.clip(onda, 0, 1) ** 2 * _sobe(y, 1.07, .14) * _liso(.05, .16, a) * tronco
    # pregas diagonais que descem das axilas em direção ao centro (frente e costas)
    d = (1.34 - y) * .8 + (.17 - a)
    dobra = np.sin(d * 2 * np.pi / .055)
    f -= .12 * np.clip(dobra, 0, 1) ** 3 * _sobe(y, 1.2, .14) * _liso(.04, .14, a) * tronco
    # leve sombra sob o peito
    f -= .05 * _sobe(y, 1.24, .03) * tronco
    # vincos na manga, perto da axila, e a barra dobrada da manga
    vinco = np.sin(y * 2 * np.pi / .05 + 40 * z + 25 * x)
    f -= .05 * np.clip(vinco, 0, 1) ** 3 * manga * _liso(1.28, 1.38, y)
    f -= .06 * manga * (y < 1.29)
    # barra da camiseta
    f -= .07 * (y < .955) * tronco
    return np.clip(f, .6, 1.04)


def aplica(js):
    i = js.find(',b:"')
    j = js.find('"', i + 4)
    raw = base64.b64decode(js[i + 4:j])
    cab = js[:i]
    a0 = js.find(PREFIXO) + len(PREFIXO)
    a1 = js.find('"', a0)
    atlas = np.array(Image.open(io.BytesIO(base64.b64decode(js[a0:a1]))).convert("RGBA")).astype(np.float32)
    H, W = atlas.shape[:2]
    fator = np.ones((H, W), np.float32)
    feito = np.zeros((H, W), bool)
    for nome in PECAS:
        p, u, tri = _malha(cab, raw, nome)
        for t in tri:
            A, B, C = u[t]
            x0, x1 = int(np.floor(min(A[0], B[0], C[0]))) - 1, int(np.ceil(max(A[0], B[0], C[0]))) + 1
            y0, y1 = int(np.floor(min(A[1], B[1], C[1]))) - 1, int(np.ceil(max(A[1], B[1], C[1]))) + 1
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
            den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
            if abs(den) < 1e-9:
                continue
            l1 = ((B[1] - C[1]) * (gx - C[0]) + (C[0] - B[0]) * (gy - C[1])) / den
            l2 = ((C[1] - A[1]) * (gx - C[0]) + (A[0] - C[0]) * (gy - C[1])) / den
            l3 = 1 - l1 - l2
            e = -.08  # um pouco além da borda, para a costura não mostrar o texel vizinho
            m = (l1 >= e) & (l2 >= e) & (l3 >= e)
            if not m.any():
                continue
            P = l1[m, None] * p[t[0]] + l2[m, None] * p[t[1]] + l3[m, None] * p[t[2]]
            yy = gy[m].astype(int)
            xx = gx[m].astype(int)
            ok = (yy >= 0) & (yy < H) & (xx >= 0) & (xx < W)
            fator[yy[ok], xx[ok]] = _sombra(P[ok])
            feito[yy[ok], xx[ok]] = True
    atlas[..., :3] *= fator[..., None]
    img = Image.fromarray(np.clip(atlas, 0, 255).astype(np.uint8), "RGBA")
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=92, method=6)
    novo = base64.b64encode(buf.getvalue()).decode()
    return js[:a0] + novo + js[a1:], int(feito.sum())
