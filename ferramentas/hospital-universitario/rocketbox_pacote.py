"""Monta app/hospital/gente/pacote.js e copia as texturas dos personagens Rocketbox.

Uso: python rocketbox_pacote.py <pasta convertida>
A pasta convertida tem av/*.json (malhas e esqueletos), cl/*.json (animações) e tex/*.webp, gerados a partir
dos FBX do Microsoft Rocketbox (MIT) por um conversor no navegador (three.js FBXLoader + meshoptimizer):
posições em int16 (cm*100), normais int8, uv uint16, 4 ossos por vértice, índice reduzido (~35%) para longe,
animações a 12 quadros/s com o fim emendado no começo.
"""
import json, os, shutil, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
DEST = os.path.join(RAIZ, "app", "hospital", "gente")

# papel -> [(boneco, luminância da pele na mesma escala dos tons do jogo: 0,80 clara ... 0,32 escura)]
# rocketbox_tons.py gera, para alguns bonecos de pele clara, as versões morena (p, ~0,50) e negra (n, ~0,34)
TONS = {"Medical_Male_01", "Medical_Male_03", "Medical_Male_04", "Medical_Male_02", "Medical_Female_01", "Medical_Female_02",
        "Medical_Female_03", "Female_Adult_08", "Female_Adult_17", "Male_Adult_06"}
ELENCO = {
    "medM": [("Medical_Male_01", .76), ("Medical_Male_03", .78)],
    "medF": [("Medical_Female_02", .77)],
    "enfF": [("Medical_Female_01", .74), ("Medical_Female_01", .74), ("Medical_Female_03", .75)],
    "enfM": [("Medical_Male_04", .74), ("Medical_Male_04", .74), ("Medical_Male_02", .75)],
    "cirM": [("Medical_Male_04", .74)],
    "cirF": [("Medical_Female_01", .74)],
    "samuM": [("Medical_Male_02", .75)],
    "samuF": [("Medical_Female_03", .75)],
    "visF": [("Female_Adult_01", .80), ("Female_Adult_05", .74), ("Female_Adult_08", .76), ("Female_Adult_09", .75),
             ("Female_Adult_11", .62), ("Female_Adult_12", .77), ("Female_Adult_17", .79)],
    "visM": [("Male_Adult_04", .50), ("Male_Adult_05", .70), ("Male_Adult_06", .77), ("Male_Adult_12", .34),
             ("Male_Adult_14", .76), ("Male_Adult_18", .33)],
    "recF": [("Business_Female_02", .78), ("Business_Female_01", .40)],  # recepção: tailleur, sem jaleco
    "recM": [("Business_Male_02", .76)],
    "criM": [("Male_Child_02", .34)],
    "criF": [("Female_Child_01", .80)],
}


def main(src):
    av, cl = {}, {}
    usados = sorted({b for L in ELENCO.values() for b, _ in L})
    for b in usados:
        d = json.load(open(os.path.join(src, "av", b + ".json"), encoding="utf-8"))
        d.pop("umin", None), d.pop("umax", None)
        av[b] = d
    for f in sorted(os.listdir(os.path.join(src, "cl"))):
        if f.endswith(".json"):
            d = json.load(open(os.path.join(src, "cl", f), encoding="utf-8"))
            cl[d["nome"]] = d
    os.makedirs(os.path.join(DEST, "tex"), exist_ok=True)
    for f in os.listdir(os.path.join(DEST, "tex")):
        os.remove(os.path.join(DEST, "tex", f))
    n = atlas(src, av)
    pk = {"av": av, "cl": cl, "nrm": 1, "elenco": {k: [[b, l] for b, l in L] + [[b, lt, t] for b, _ in L if b in TONS for t, lt in (("p", .50), ("n", .34))] for k, L in ELENCO.items()}}
    js = "/* Personagens: Microsoft Rocketbox (MIT). Gerado por ferramentas/hospital-universitario/rocketbox_pacote.py */\nwindow.__rbPack=" + json.dumps(pk, separators=(",", ":")) + ";\n"
    open(os.path.join(DEST, "pacote.js"), "w", encoding="utf-8").write(js)
    print(f"pacote.js {len(js) // 1024} KB, {len(av)} bonecos, {len(cl)} animações, texturas {n // 1024} KB")


# cada boneco vira uma textura só (2x2: rosto | corpo / cabelo | acessório), para ser desenhado de uma vez
TILE = {"head": (0, 0), "body": (1, 0), "opacity": (0, 1), "stetoskop": (1, 1), "protection": (1, 1), "glasses": (1, 1)}


def atlas(src, av):
    from PIL import Image
    tot = 0
    for b, d in av.items():
        mats = [p["mat"] for p in d["parts"]]
        for tom in [None] + (["p", "n"] if b in TONS else []):
            for suf, t in (("_c512", 512), ("_c1024", 1024)):
                im = Image.new("RGBA", (2 * t, 2 * t), (0, 0, 0, 0))
                for m in mats:
                    k = m.split("_", 1)[1]
                    nome = m + ("_" + tom if tom and k in ("head", "body") else "") + suf
                    x, y = TILE[k]
                    f = os.path.join(src, "tex", nome + ".webp")
                    if not os.path.exists(f):  # óculos: a cor vem de <mat>_opacity
                        f = os.path.join(src, "tex", m + "_opacity" + suf + ".webp")
                    im.paste(Image.open(f).convert("RGBA"), (x * t, y * t))
                o = os.path.join(DEST, "tex", b + ("_" + tom if tom else "") + "_a" + str(2 * t) + ".webp")
                im.save(o, quality=86, method=6)
                tot += os.path.getsize(o)
        im = Image.new("RGB", (1024, 1024), (128, 128, 255))
        for m in mats:
            k = m.split("_", 1)[1]
            f = os.path.join(src, "tex", m + "_n512.webp")
            if os.path.exists(f):
                x, y = TILE[k]
                im.paste(Image.open(f).convert("RGB"), (x * 512, y * 512))
        o = os.path.join(DEST, "tex", b + "_n1024.webp")
        im.save(o, quality=90, method=6)
        tot += os.path.getsize(o)
    return tot


if __name__ == "__main__":
    main(sys.argv[1])
