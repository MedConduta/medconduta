"""Tons de pele a mais para os personagens Rocketbox: escurece a pele das texturas de cor (rosto e corpo).

Uso: python rocketbox_tons.py <pasta rb com os FBX/TGA> <pasta de saída tex>
A cor de referência da pele de cada boneco sai do próprio rosto; o tom novo é a pele real de outro boneco do
elenco (moreno: Male_Adult_04; negro: Male_Adult_12). A troca vale só para pixels com cor de pele (distância
na cor), então roupa branca, azul ou verde e o cabelo ficam como estão.
Gera <parte>_<tom>_c1024.webp e _c512.webp (p = moreno, n = negro).
"""
import glob, os, sys
import numpy as np
from PIL import Image

TONS = {"p": ("Male_Adult_04", "m006"), "n": ("Male_Adult_12", "m007")}
# bonecos de pele clara que ganham as versões morena e negra (roupa sem cor de pele)
BONECOS = ["Medical_Male_01", "Medical_Male_03", "Medical_Male_04", "Medical_Male_02", "Medical_Female_01",
           "Medical_Female_02", "Medical_Female_03", "Female_Adult_08", "Female_Adult_17", "Male_Adult_06"]


def lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def rgb(L):
    fy = (L[..., 0] + 16) / 116
    fx, fz = fy + L[..., 1] / 500, fy - L[..., 2] / 200
    inv = lambda f: np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787)
    xyz = np.stack([inv(fx), inv(fy), inv(fz)], -1) * np.array([0.95047, 1.0, 1.08883])
    M = np.array([[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.2040, 1.0570]])
    c = np.clip(xyz @ M.T, 0, 1)
    c = np.where(c > 0.0031308, 1.055 * c ** (1 / 2.4) - 0.055, 12.92 * c)
    return np.clip(c * 255, 0, 255)


def pele(path):
    """Cor de pele típica do rosto (mediana dos pixels cor de pele)."""
    a = np.asarray(Image.open(path).convert("RGB").resize((256, 256)), dtype=np.float64)
    hsv = np.asarray(Image.fromarray(a.astype(np.uint8)).convert("HSV"), dtype=np.float64) / 255
    h, s, v = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
    m = (h > 4) & (h < 45) & (s > 0.15) & (s < 0.7) & (v > 0.2)
    return np.median(lab(a[m]), 0)


def troca(path, ref, alvo):
    im = Image.open(path)
    al = im.split()[-1] if im.mode == "RGBA" else None
    a = np.asarray(im.convert("RGB"), dtype=np.float64)
    L = lab(a)
    d = np.sqrt(((L[..., 0] - ref[0]) * 0.45) ** 2 + (L[..., 1] - ref[1]) ** 2 + (L[..., 2] - ref[2]) ** 2)
    croma = np.hypot(L[..., 1], L[..., 2])
    w = np.clip((34 - d) / 16, 0, 1) * np.clip((croma - 6) / 6, 0, 1)
    N = L.copy()
    N[..., 0] = L[..., 0] * (alvo[0] / ref[0])
    N[..., 1] = L[..., 1] + (alvo[1] - ref[1])
    N[..., 2] = L[..., 2] + (alvo[2] - ref[2])
    out = rgb(L + (N - L) * w[..., None]).astype(np.uint8)
    o = Image.fromarray(out)
    if al is not None:
        o = Image.merge("RGBA", (*o.split(), al))
    return o


def main(rb, saida):
    alvos = {t: pele(glob.glob(os.path.join(rb, b, p + "_head_color*.tga"))[0]) for t, (b, p) in TONS.items()}
    for b in BONECOS:
        cab = glob.glob(os.path.join(rb, b, "*_head_color*.tga"))[0]
        pre = os.path.basename(cab).split("_head")[0]
        ref = pele(cab)
        for parte in ("head", "body"):
            src = glob.glob(os.path.join(rb, b, f"{pre}_{parte}_color*.tga"))[0]
            for t, alvo in alvos.items():
                im = troca(src, ref, alvo)
                for s in (1024, 512):
                    im.resize((s, s), Image.LANCZOS).save(os.path.join(saida, f"{pre}_{parte}_{t}_c{s}.webp"), quality=86, method=6)
        print(b, pre, np.round(ref, 1))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
