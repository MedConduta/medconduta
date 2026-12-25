// Gera app/hospital/three.js (three.js reduzido e minificado).
// Uso: cd ferramentas/hospital3d && npm i --no-save three@0.188.0 esbuild && node gerar-three.mjs
import { build } from "esbuild";
await build({
  entryPoints: ["three-entrada.js"],
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2020",
  outfile: "../../app/hospital/three.js",
  legalComments: "eof",
  banner: { js: "/* three.js r188 (MIT, three.js authors) — pacote reduzido para o Hospital 3D. Não editar: gerado por ferramentas/hospital3d/gerar-three.mjs */" },
});
