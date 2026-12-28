// Personagens realistas (Microsoft Rocketbox, licença MIT; ver app/hospital/CREDITOS-personagens.md).
// O pacote app/hospital/gente/pacote.js define window.__rbPack com as malhas, os esqueletos e as animações
// já convertidos (ferramentas fora do repositório: FBX -> JSON quantizado). Este módulo monta os bonecos.
//
// Animação: a pose de base vem de captura de movimento (parado, conversando, sentado). Por cima dela entram
// "ossos virtuais" com os mesmos nomes do boneco antigo (corpo, cabeca, be, cote, pe, joe...): a passada é
// procedural e qualquer código do jogo que gire u.be ou u.cote continua funcionando. No fim, os pés são
// presos ao chão (o quadril sobe e desce sozinho com o passo).
window.__huRB = function (u, ctx) {
  const PK = window.__rbPack;
  if (!PK || !PK.av || /[?&#]rb=0/.test(location.href)) return null;
  const D = ctx.dir || "gente/";
  const mob = ctx.mob != null ? ctx.mob : !!(window.matchMedia && matchMedia("(pointer:coarse)").matches);
  const Q = u.Quaternion, V3 = u.Vector3, M4 = u.Matrix4;
  const b64 = (s) => { const a = atob(s), o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a.charCodeAt(i); return o; };

  // ---------- texturas e materiais ----------
  const TX = {}, MT = {};
  function tx(n, srgb) {
    if (TX[n]) return TX[n];
    const t = new u.Texture();
    t.flipY = true; t.colorSpace = srgb ? "srgb" : ""; t.anisotropy = mob ? 4 : 8;
    const im = new Image();
    im.onload = () => { t.image = im; t.needsUpdate = true; };
    im.src = D + "tex/" + n + ".webp";
    return (TX[n] = t);
  }
  // um material por boneco (e tom de pele): rosto, corpo, cabelo e acessório estão na mesma textura
  // dois materiais por boneco: o corpo (opaco, mais barato) e o cabelo (com transparência recortada)
  function mat(id0, tom) {
    const h = id0.endsWith("#h"), id = h ? id0.slice(0, -2) : id0, k = id0 + (tom ? "_" + tom : "");
    if (MT[k]) return MT[k];
    const tk = id + (tom ? "_" + tom : "") + (mob ? "_a1024" : "_a2048");
    const m = new u.MeshStandardMaterial({ map: TXC[tk] || (TXC[tk] = tx(tk, 1)), roughness: h ? 0.75 : 0.62, metalness: 0, envMapIntensity: 0.75 });
    if (h) { m.alphaTest = 0.42; m.alphaToCoverage = true; m.side = u.DoubleSide; }
    if (!mob && PK.nrm && !h) m.normalMap = tx(id + "_n1024", 0);
    m.color.setScalar(ctx.bri || 1);
    m.name = "rb_" + k;
    return (MT[k] = m);
  }

  // ---------- malha e esqueleto (em metros) ----------
  const GC = {};
  function geo(id) {
    if (GC[id]) return GC[id];
    const d = PK.av[id], b = b64(d.bin), nv = d.nv, ni = d.nidx;
    let o = 0;
    const cut = (T, n, sz) => { const a = new T(b.buffer, o, n); o += n * sz; return a; };
    const pos = cut(Int16Array, nv * 3, 2), uv = cut(Uint16Array, nv * 2, 2), idx = cut(Uint16Array, ni, 2), nr = cut(Int8Array, nv * 3, 1), si = cut(Uint8Array, nv * 4, 1), sw = cut(Uint8Array, nv * 4, 1);
    const p = new Float32Array(nv * 3);
    let fy = 9, ty = -9;
    for (let i = 0; i < nv * 3; i++) p[i] = pos[i] * 1e-4;
    for (let i = 1; i < nv * 3; i += 3) { if (p[i] < fy) fy = p[i]; if (p[i] > ty) ty = p[i]; }
    // coordenadas de textura: cada parte vai para o seu quadrante do atlas 2x2
    const TL = { head: [0, 0], body: [1, 0], opacity: [0, 1], stetoskop: [1, 1], protection: [1, 1], glasses: [1, 1] }, feito = new Uint8Array(nv);
    for (const q of d.parts) {
      const [cx, cy] = TL[q.mat.split("_").slice(1).join("_")] || [1, 1];
      for (const [a0, n0] of [[q.a, q.n], [q.la, q.ln]])
        for (let j = a0; j < a0 + n0; j++) { const v = idx[j]; if (feito[v]) continue; feito[v] = 1; uv[v * 2] = Math.round((uv[v * 2] / 65535 + cx) * 32767.5); uv[v * 2 + 1] = Math.round((uv[v * 2 + 1] / 65535 + 1 - cy) * 32767.5); }
    }
    // índices reordenados: corpo primeiro, cabelo depois (malha completa e malha simplificada)
    const nIdx = new Uint16Array(ni); let w = 0;
    const junta = (lo) => { const st = w; let n0 = 0; for (const hh of [0, 1]) for (const q of d.parts) { if (/_(opacity|glasses)$/.test(q.mat) !== !!hh) continue; const a = lo ? q.la : q.a, n = lo ? q.ln : q.n; nIdx.set(idx.subarray(a, a + n), w); w += n; if (!hh) n0 += n; } return [st, n0, w - st - n0]; };
    const IF = junta(0), IL = junta(1);
    idx.set(nIdx.subarray(0, w));
    const at = { position: new u.BufferAttribute(p, 3), normal: new u.BufferAttribute(nr, 3, true), uv: new u.BufferAttribute(uv, 2, true), skinIndex: new u.BufferAttribute(si, 4), skinWeight: new u.BufferAttribute(sw, 4, true) };
    const ix = new u.BufferAttribute(idx, 1);
    const mk = (lo) => {
      const g = new u.BufferGeometry();
      for (const k in at) g.setAttribute(k, at[k]);
      g.setIndex(ix);
      const [a0, n0, n1] = lo ? IL : IF;
      // de longe, corpo e cabelo num desenho só (com o material do cabelo)
      if (lo) g.addGroup(a0, n0 + n1, 1); else { g.addGroup(a0, n0, 0); if (n1) g.addGroup(a0 + n0, n1, 1); }
      g.boundingSphere = new u.Sphere(new V3(0, 0.9, 0), 1.25);
      g.boundingBox = new u.Box3(new V3(-0.7, -0.1, -0.7), new V3(0.7, 1.95, 0.7));
      return g;
    };
    // o rosto não tem animação: os ossos dele passam para a cabeça (menos ossos, menos trabalho a cada quadro)
    const nm0 = {}; d.names.forEach((n, i) => (nm0[n.replace(/^Bip0\d_/, "")] = i));
    const H0 = nm0.Head, rosto = (i) => { for (let q = d.par[i]; q >= 0; q = d.par[q]) if (q === H0) return true; return false; };
    // dedos: a mão fica fixa na pose relaxada da captura de movimento e os ossos dos dedos também passam para a mão
    const dedo = (i) => /Finger/.test(d.names[i]), mao = (i) => { while (dedo(i)) i = d.par[i]; return i; };
    {
      const c = clip((/Female/.test(id) ? "f_" : "m_") + "idle_neutral_01"), f0 = 5;
      const iv = (i) => { const m = new M4().fromArray(d.inv, i * 16); m.elements[12] *= 0.01; m.elements[13] *= 0.01; m.elements[14] *= 0.01; return m; };
      const W = {}, K = {};
      for (let i = 0; i < d.names.length; i++) if (/_Hand$/.test(d.names[i])) W[i] = iv(i).invert();
      for (let falta = 1; falta;) {
        falta = 0;
        for (let i = 0; i < d.names.length; i++) {
          if (!dedo(i) || W[i] || !W[d.par[i]]) { if (dedo(i) && !W[i]) falta = 1; continue; }
          const r = d.rest[i], j = c ? c.bones.indexOf("Bip01_" + d.names[i].replace(/^Bip0\d_/, "")) : -1;
          const q = j < 0 ? new Q(r[3], r[4], r[5], r[6]) : new Q(c.q[(f0 * c.nb + j) * 4], c.q[(f0 * c.nb + j) * 4 + 1], c.q[(f0 * c.nb + j) * 4 + 2], c.q[(f0 * c.nb + j) * 4 + 3]);
          W[i] = W[d.par[i]].clone().multiply(new M4().compose(new V3(r[0] * 0.01, r[1] * 0.01, r[2] * 0.01), q.normalize(), new V3(1, 1, 1)));
          K[i] = W[i].clone().multiply(iv(i)).elements;
        }
      }
      for (let v = 0; v < nv; v++) {
        let tem = 0;
        for (let k = 0; k < 4; k++) if (sw[v * 4 + k] && dedo(si[v * 4 + k])) tem = 1;
        if (!tem) continue;
        const e = new Float32Array(16);
        for (let k = 0; k < 4; k++) {
          const w = sw[v * 4 + k] / 255, bi = si[v * 4 + k];
          if (!w) continue;
          if (dedo(bi)) for (let a = 0; a < 16; a++) e[a] += K[bi][a] * w;
          else { e[0] += w; e[5] += w; e[10] += w; e[15] += w; }
        }
        const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2];
        p[v * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[v * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[v * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const nx = nr[v * 3], ny = nr[v * 3 + 1], nz = nr[v * 3 + 2];
        let X = e[0] * nx + e[4] * ny + e[8] * nz, Y = e[1] * nx + e[5] * ny + e[9] * nz, Z = e[2] * nx + e[6] * ny + e[10] * nz;
        const l = 127 / (Math.hypot(X, Y, Z) || 1);
        nr[v * 3] = Math.round(X * l); nr[v * 3 + 1] = Math.round(Y * l); nr[v * 3 + 2] = Math.round(Z * l);
      }
    }
    const sob = (i) => rosto(i) || dedo(i);
    const kp = [], mapa = new Int16Array(d.names.length);
    d.names.forEach((n, i) => { if (!sob(i)) { mapa[i] = kp.length; kp.push(i); } });
    d.names.forEach((n, i) => { if (sob(i)) mapa[i] = mapa[rosto(i) ? H0 : mao(i)]; });
    for (let v = 0; v < nv * 4; v++) si[v] = mapa[si[v]];
    const names = kp.map((i) => d.names[i]), par0 = kp.map((i) => (d.par[i] < 0 ? -1 : mapa[d.par[i]]));
    const nb = names.length, inv = [];
    for (const i of kp) { const m = new M4().fromArray(d.inv, i * 16); m.elements[12] *= 0.01; m.elements[13] *= 0.01; m.elements[14] *= 0.01; inv.push(m); }
    const rest = kp.map((i) => { const r = d.rest[i]; return { p: new V3(r[0] * 0.01, r[1] * 0.01, r[2] * 0.01), q: new Q(r[3], r[4], r[5], r[6]).normalize() }; });
    const nm = {}; names.forEach((n, i) => (nm[n.replace(/^Bip0\d_/, "")] = i));
    nm.Bip01 = nb;
    const ip = nm.Pelvis;
    const rw = inv[ip].clone().invert().multiply(new M4().compose(rest[ip].p, rest[ip].q, new V3(1, 1, 1)).invert());
    const rp = new V3(), rq = new Q(), rs = new V3();
    rw.decompose(rp, rq, rs);
    rest.push({ p: rp, q: rq });
    inv.push(rw.clone().invert());
    const par = par0.map((x, i) => (i === ip ? nb : x));
    par.push(-1);
    // ordem pai antes de filho
    const ord = [], vis = new Uint8Array(nb + 1);
    const vai = (i) => { if (vis[i]) return; if (par[i] >= 0) vai(par[i]); vis[i] = 1; ord.push(i); };
    for (let i = 0; i <= nb; i++) vai(i);
    const wy = (n) => new V3().setFromMatrixPosition(inv[nm[n]].clone().invert()).y - fy;
    // parte de cima do corpo (para misturar a animação de conversa só nela)
    const cima = new Uint8Array(nb + 1);
    for (const i of ord) cima[i] = i === nm.Spine1 ? 1 : par[i] >= 0 ? cima[par[i]] : 0;
    const S = { id, nb, N: nb + 1, g: mk(0), gl: mk(1), mats: [id, id + "#h"], inv, rest, par, ord, nm, cima, fy, alt: ty - fy,
      hF: (wy("L_Foot") + wy("R_Foot")) / 2, hT: (wy("L_Toe0") + wy("R_Toe0")) / 2, fem: /Female/.test(id), cri: /Child/.test(id), clip: {} };
    return (GC[id] = S);
  }

  // ---------- animações ----------
  const CC = {};
  function clip(n) {
    if (CC[n]) return CC[n];
    const c = PK.cl[n];
    if (!c) return null;
    const b = b64(c.bin), nb = c.bones.length;
    return (CC[n] = { nome: n, dur: c.dur, fps: c.fps, nf: c.nf, bones: c.bones, nb, q: new Int16Array(b.buffer, 0, c.nf * nb * 4), r: c.temRaiz ? new Int16Array(b.buffer, c.nf * nb * 8, c.nf * 3) : null });
  }
  const _q = new Q(), _q2 = new Q(), _q3 = new Q(), _v = new V3(), _v2 = new V3();
  // liga os ossos da animação aos do boneco e acerta o rumo (a animação foi gravada virada para outro lado)
  function liga(c, S) {
    if (S.clip[c.nome]) return S.clip[c.nome];
    const m = c.bones.map((b) => { const k = S.nm[b.replace(/^Bip0\d_/, "")]; return b === "Bip01" ? S.nb : k == null ? -1 : k; });
    const jr = c.bones.indexOf("Bip01");
    let Y = new Q();
    if (jr >= 0) {
      const q0 = new Q(c.q[jr * 4] / 32767, c.q[jr * 4 + 1] / 32767, c.q[jr * 4 + 2] / 32767, c.q[jr * 4 + 3] / 32767).normalize();
      const rq = S.rest[S.nb].q;
      // o eixo do quadril que aponta para a frente: compara o rumo no plano do chão
      let best = 0, ang = 0;
      for (const ax of [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)]) {
        const a = ax.clone().applyQuaternion(rq), b = ax.clone().applyQuaternion(q0);
        const h = Math.hypot(a.x, a.z) * Math.hypot(b.x, b.z);
        if (h > best) { best = h; ang = Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z); }
      }
      Y.setFromAxisAngle(new V3(0, 1, 0), ang);
    }
    const r0 = c.r ? [c.r[0], c.r[1], c.r[2]] : [0, 0, 0];
    // de longe os dedos ficam parados (poupa metade do trabalho)
    const mc = m.map((i, j) => (/Finger/.test(c.bones[j]) ? -1 : i));
    return (S.clip[c.nome] = { m, mc, Y, r0, s: S.rest[S.nb].p.y / 0.9 });
  }
  // amostra a animação no tempo t: escreve rotações locais em out (N*4) e a posição da raiz em rp
  function samp(c, k, t, out, rp, S, core) {
    const d = c.dur;
    let x = (((t % d) + d) % d) * c.fps, f0 = x | 0;
    const a = x - f0;
    if (f0 >= c.nf - 1) f0 = c.nf - 1;
    const f1 = Math.min(c.nf - 1, f0 + 1), nb = c.nb, q = c.q, m = core ? k.mc : k.m;
    for (let j = 0; j < nb; j++) {
      const i = m[j];
      if (i < 0) continue;
      const o0 = (f0 * nb + j) * 4, o1 = (f1 * nb + j) * 4;
      let x1 = q[o1], y1 = q[o1 + 1], z1 = q[o1 + 2], w1 = q[o1 + 3];
      const x0 = q[o0], y0 = q[o0 + 1], z0 = q[o0 + 2], w0 = q[o0 + 3];
      if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
      let X = x0 + (x1 - x0) * a, Y = y0 + (y1 - y0) * a, Z = z0 + (z1 - z0) * a, W = w0 + (w1 - w0) * a;
      const l = 1 / (Math.hypot(X, Y, Z, W) || 1);
      X *= l; Y *= l; Z *= l; W *= l;
      if (i === S.nb) { _q.set(X, Y, Z, W).premultiply(k.Y); X = _q.x; Y = _q.y; Z = _q.z; W = _q.w; }
      const o = i * 4;
      out[o] = X; out[o + 1] = Y; out[o + 2] = Z; out[o + 3] = W;
    }
    const R = S.rest[S.nb].p;
    if (c.r) {
      const r = c.r, g0 = f0 * 3, g1 = f1 * 3;
      _v.set(r[g0] + (r[g1] - r[g0]) * a - k.r0[0], r[g0 + 1] + (r[g1 + 1] - r[g0 + 1]) * a - k.r0[1], r[g0 + 2] + (r[g1 + 2] - r[g0 + 2]) * a - k.r0[2]).multiplyScalar(0.001 * k.s).applyQuaternion(k.Y);
      rp.set(R.x + _v.x, R.y + _v.y, R.z + _v.z);
    } else rp.copy(R);
  }
  function mistura(A, B, w, N, mask) {
    if (w <= 0) return;
    for (let i = 0; i < N; i++) {
      if (mask && !mask[i]) continue;
      const o = i * 4;
      let x = B[o], y = B[o + 1], z = B[o + 2], ww = B[o + 3];
      if (A[o] * x + A[o + 1] * y + A[o + 2] * z + A[o + 3] * ww < 0) { x = -x; y = -y; z = -z; ww = -ww; }
      let X = A[o] + (x - A[o]) * w, Y = A[o + 1] + (y - A[o + 1]) * w, Z = A[o + 2] + (z - A[o + 2]) * w, W = A[o + 3] + (ww - A[o + 3]) * w;
      const l = 1 / (Math.hypot(X, Y, Z, W) || 1);
      A[o] = X * l; A[o + 1] = Y * l; A[o + 2] = Z * l; A[o + 3] = W * l;
    }
  }
  // rotações no espaço do boneco (pai antes do filho)
  function mundo(S, L, WQ) {
    for (const i of S.ord) {
      const p = S.par[i], o = i * 4;
      if (p < 0) { WQ[o] = L[o]; WQ[o + 1] = L[o + 1]; WQ[o + 2] = L[o + 2]; WQ[o + 3] = L[o + 3]; continue; }
      _q.fromArray(WQ, p * 4).multiply(_q2.fromArray(L, o)).toArray(WQ, o);
    }
  }

  // ossos virtuais (nomes do boneco antigo) -> ossos Rocketbox
  // (o boneco antigo chamava de "e" o lado do -x, que é o direito anatômico de quem olha para +z)
  const VB = { corpo: "Spine1", peito: "Spine2", cabeca: "Head", be: "R_UpperArm", cote: "R_Forearm", pue: "R_Hand", bd: "L_UpperArm", cotd: "L_Forearm", pud: "L_Hand", pe: "R_Thigh", joe: "R_Calf", toe: "R_Foot", pd: "L_Thigh", jod: "L_Calf", tod: "L_Foot", pelve: "Pelvis", pesc: "Neck" };
  const VN = Object.keys(VB);
  const _e = new u.Euler();

  function aplica(E, core) {
    window.__rbA = (window.__rbA || 0) + 1;
    const V = E.userData, R = V.rb, S = R.S, N = S.N, P = R.P, WQ = R.WQ;
    const G = V.rbG || 0, J = V.rbJ || 0, t = (V.rbT || 0) + R.off;
    if (R.sit) samp(R.sit, R.kSit, t, P, R.rp, S);
    else if (G < 0.999) samp(R.idle, R.kIdle, t, P, R.rp, S, core);
    if (R.sit && R.sitUp) { samp(R.sitUp, R.kSitUp, t * 0.9, R.T, R.rp2, S); mistura(P, R.T, 1, N, S.cima); }
    if (!R.sit && J > 0.002) { samp(R.talk, R.kTalk, t * 0.97, R.T, R.rp2, S, core); mistura(P, R.T, J, N, S.cima); }
    if (!R.sit && G > 0.001) {
      if (G >= 0.999) { P.set(R.base); R.rp.copy(R.rpB); } else { mistura(P, R.base, G, N); R.rp.lerp(R.rpB, G); }
    }
    mundo(S, P, WQ);
    // ossos virtuais: rotação no eixo do boneco, aplicada no referencial do pai
    for (let k = 0; k < VN.length; k++) {
      const vb = V[VN[k]];
      if (!vb) continue;
      const r = vb.rotation;
      if (r.x === 0 && r.y === 0 && r.z === 0) continue;
      const i = R.vi[k], p = S.par[i];
      _q.setFromEuler(_e.set(r.x, r.y, r.z, r.order));
      _q2.fromArray(WQ, p * 4);
      _q3.copy(_q2).invert().multiply(_q).multiply(_q2).multiply(_q.fromArray(P, i * 4)).toArray(P, i * 4);
    }
    const bs = R.bones;
    for (let i = 0; i < N; i++) bs[i].quaternion.fromArray(P, i * 4);
    const cp = V.corpo.position, rt = bs[S.nb].position;
    rt.set(R.rp.x + cp.x, R.rp.y + cp.y - V.hy, R.rp.z + cp.z);
    // pés no chão: acha o ponto mais baixo dos pés na pose nova e acerta a altura do quadril
    if (!R.sit && !V.rbSolto) {
      mundo(S, P, WQ);
      let mn = 9;
      for (const ch of R.pernas) {
        _v.copy(rt);
        for (let a = 1; a < ch.length; a++) {
          const i = ch[a];
          _v.add(_v2.copy(bs[i].position).applyQuaternion(_q.fromArray(WQ, S.par[i] * 4)));
          if (a === ch.length - 2) mn = Math.min(mn, _v.y - S.hF);
          if (a === ch.length - 1) mn = Math.min(mn, _v.y - S.hT);
        }
      }
      rt.y -= mn;
    }
    for (let i = 0; i < N; i++) bs[i].updateMatrix();
    V.malha.skeleton.rbSuj = 1;
  }

  // ---------- passada (por cima da pose de base) ----------
  const I = Math.max, TA = Math.sin, nA = Math.cos;
  const huSS = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const PEY = [[0.31, -0.11], [0.17, -0.18]]; // [homem, mulher]: [pé direito, pé esquerdo], deixa uns 6 graus para fora
  function anda(E, s, X, AA) {
    const V = E.userData;
    if (!V.rb) return ctx.old.anda(E, s, X, AA);
    V.v = (V.v || 0) + (s - (V.v || 0)) * Math.min(1, X * 6);
    const PA = V.v * (V.corre ? 4.3 : 1.4), G = Math.min(1, PA / 1.1), B = I(0, Math.min(1, (PA - 2) / 5.5)), am = Math.min(1, Math.sqrt(PA / 1.25));
    V.f += X * (PA < 1.4 ? 6 * Math.sqrt(PA / 1.4) : 6 + (PA - 1.4) * 0.7);
    const f = V.f, n = TA(f), j = nA(f);
    const J = (V.gk = (V.gk || 0) + ((V.gesto ? 1 : 0) - (V.gk || 0)) * Math.min(1, X * 3)), Jl = J * J * (3 - 2 * J);
    const yr = E.rotation.y;
    let dy = yr - (V.ry0 ?? yr);
    dy = Math.atan2(TA(dy), nA(dy)); V.ry0 = yr;
    V.gi = (V.gi || 0) + ((X > 0 ? dy / X : 0) - (V.gi || 0)) * Math.min(1, X * 5);
    // fora da tela: só avança o tempo (o passo é calculado de novo quando a pessoa voltar a aparecer)
    const fr = V.malha && V.malha.userData.fr;
    if (fr != null && CAM.fr - fr > 2) { V.rbT = (V.rbT || 0) + X; V.rbG = G; V.rbJ = Jl; V.rbD = 1; return; }
    const inc = Math.max(-0.1, Math.min(0.1, -V.gi * 0.045 * G));
    // pernas
    const o = (0.4 + 0.34 * B) * am, e = 0.2 * B, QA = (1 + 0.75 * B) * am, q = (0.1 + 0.2 * B) * am;
    const pe = n * o - e - I(0, -j) * 0.12 * G, pd = -n * o - e - I(0, j) * 0.12 * G,
      joe = Math.pow(I(0, -j), 1.3) * QA + I(0, j) * q, jod = Math.pow(I(0, j), 1.3) * QA + I(0, -j) * q;
    V.pe.rotation.set(pe, 0, 0); V.pd.rotation.set(pd, 0, 0); V.joe.rotation.set(joe, 0, 0); V.jod.rotation.set(jod, 0, 0);
    // tornozelo: pé apoiado plano, sai na ponta e chega de calcanhar
    const tor = (h, k, fa) => { const fl = -(h + k), st = huSS(-0.3, 0.3, nA(fa)); let a = fl * (0.55 + 0.45 * st); a += 0.5 * Math.pow(I(0, TA(fa - 0.3)), 6) - 0.26 * Math.pow(I(0, -TA(fa + 0.25)), 6); return Math.max(-0.5, Math.min(0.75, a)) * G; };
    // pés menos abertos: a pose de base deixa a ponta dos pés virada para fora (15 a 30 graus); gira o tornozelo para dentro
    const PY = window.__peY || PEY[V.fem ? 1 : 0];
    V.toe.rotation.set(tor(pe, joe, f), PY[0] * G, 0); V.tod.rotation.set(tor(pd, jod, f + Math.PI), PY[1] * G, 0);
    // quadril gira com a perna que vai à frente; tronco inclina e o peito gira ao contrário
    const hy = n * (0.1 + 0.05 * B) * G, hz = -n * 0.03 * G + inc;
    V.pelve.rotation.set(0, hy, -n * 0.025 * G);
    V.corpo.position.set(-j * 0.01 * G * (1 - B), V.hy, 0);
    V.corpo.rotation.set((0.04 + 0.12 * B) * G, 0, hz + n * 0.02 * G);
    const px = (0.02 + 0.06 * B) * G, py = -hy * 1.7;
    V.peito.rotation.set(px, py, n * 0.012 * G);
    // braços contra as pernas, com leve atraso; o cotovelo dobra mais quando o braço vai à frente
    const na = TA(f - 0.28), ca = -na * (0.3 + 0.3 * B) * am * G, fe = I(0, na) * am * G, fd = I(0, -na) * am * G;
    V.be.rotation.set(ca, 0, 0.03 * G); V.bd.rotation.set(-ca, 0, -0.03 * G);
    V.cote.rotation.set(-((0.05 + 1.15 * B) * G + 0.3 * fe), 0, 0); V.cotd.rotation.set(-((0.05 + 1.15 * B) * G + 0.3 * fd), 0, 0);
    const pv = nA(f - 0.28) * 0.14 * am * G;
    V.pue.rotation.set(-pv, 0, 0); V.pud.rotation.set(pv, 0, 0);
    // cabeça estável: desfaz o giro do tronco; "olha" vira a cabeça para quem fala
    const OA = V.olha == null ? 0 : Math.max(-1, Math.min(1, V.olha));
    V.ok = (V.ok || 0) + ((V.olha == null ? 0 : 1) - (V.ok || 0)) * Math.min(1, X * 4);
    V.oy = (V.oy || 0) + (OA - (V.oy || 0)) * Math.min(1, X * 5);
    const cy = -(hy + py) * 0.85 * (1 - V.ok) + V.oy * V.ok;
    V.pesc.rotation.set(0, cy * 0.35, 0);
    V.cabeca.rotation.set(-(0.03 + 0.1 * B) * G - px * 0.7, cy * 0.65, -hz * 0.4);
    V.rbT = (V.rbT || 0) + X; V.rbG = G; V.rbJ = Jl; V.rbD = 1;
  }

  // ---------- elenco ----------
  // cada papel tem uma lista de bonecos; dentro dela escolhe o tom de pele mais próximo do pedido
  const C = PK.elenco || {};
  const lum = (h) => { const c = new u.Color(h); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };
  const ALE = (a) => a[(Math.random() * a.length) | 0];
  function escolhe(o) {
    if (o.rb) return o.rb;
    const fem = o.fem != null ? !!o.fem : Math.random() < 0.5;
    let papel;
    if (o.idade === "cri") papel = fem ? "criF" : "criM";
    else if (o.mascara || o.touca) papel = fem ? "cirF" : "cirM";
    else if (o.jaleco || !o.npc) papel = fem ? "medF" : "medM"; // o jogador é o interno de jaleco
    else if (o.esteto || o.prancheta) papel = fem ? "enfF" : "enfM";
    else if (o.tipo === "recepcao") papel = fem ? "recF" : "recM";
    else if (o.tipo === "visita" || o.visita) papel = fem ? "visF" : "visM";
    else if (o.npc && o.uni && !o.jaleco && o.tipo !== "visita" && o.tipo != null) papel = fem ? "enfF" : "enfM";
    else papel = o.npc ? (fem ? "enfF" : "enfM") : fem ? "visF" : "visM";
    const L = (C[papel] || []).filter((x) => PK.av[x[0]]);
    if (!L.length) return null;
    if (o.pele) {
      const alvo = lum(o.pele);
      let best = null, bd = 9;
      for (const x of L) { const d = Math.abs(x[1] - alvo) + Math.random() * 0.04; if (d < bd) { bd = d; best = x; } }
      return best[0] + (best[2] ? "|" + best[2] : "");
    }
    const x = ALE(L);
    return x[0] + (x[2] ? "|" + x[2] : "");
  }

  const CAM = { cam: null, fr: 0 }, TXC = {};
  const IDLE = ["idle_neutral_01", "idle_look_around_01", "idle_breathe_01", "idle_neutral_01"];
  function avatar(o = {}) {
    if (/rba=0/.test(location.href)) return ctx.old.avatar(o);
    window.__rbV = (window.__rbV || 0) + 1;
    const esc = escolhe(o);
    if (!esc) return ctx.old.avatar(o);
    const [id, tom] = esc.split("|");
    const S = geo(id), N = S.N;
    const mesh = new u.SkinnedMesh(S.g, [mat(id, tom), mat(id + "#h", tom)]);
    const bones = [];
    for (let i = 0; i < N; i++) { const b = new u.Bone(); b.name = i === S.nb ? "Bip01" : "b" + i; b.position.copy(S.rest[i].p); b.quaternion.copy(S.rest[i].q); bones.push(b); }
    for (let i = 0; i < N; i++) { if (S.par[i] >= 0) bones[S.par[i]].add(bones[i]); bones[i].matrixAutoUpdate = false; bones[i].updateMatrix(); }
    mesh.add(bones[S.nb]);
    mesh.bind(new u.Skeleton(bones, S.inv), new M4());
    mesh.boundingSphere = S.g.boundingSphere.clone();
    mesh.boundingBox = S.g.boundingBox.clone();
    mesh.castShadow = mesh.receiveShadow = false;
    // só reenvia os ossos para a placa de vídeo quando a pose mudou
    { const sk = mesh.skeleton, up = sk.update; sk.rbSuj = 1; sk.update = function () { if (this.rbSuj) { this.rbSuj = 0; up.call(this); } }; }
    // a câmera e o quadro em que o boneco foi desenhado (para não animar quem está fora da tela)
    mesh.onBeforeRender = function (r, s, cam) { CAM.cam = cam; CAM.fr = r.info.render.frame; this.userData.fr = CAM.fr; };
    const g = new u.Group();
    g.add(mesh);
    const pf = S.fem ? "f_" : "m_";
    const idle = clip(pf + (o.celular ? "cell_phone_textmessage" : ALE(IDLE))) || clip(pf + "idle_neutral_01");
    const base = clip(pf + "idle_neutral_01"), talk = clip(pf + "gestic_talk_neutral_01");
    const R = { S, bones, P: new Float32Array(N * 4), T: new Float32Array(N * 4), WQ: new Float32Array(N * 4), base: new Float32Array(N * 4), rp: new V3(), rp2: new V3(), rpB: new V3(),
      idle, kIdle: liga(idle, S), talk, kTalk: liga(talk, S), off: Math.random() * 30, vi: VN.map((k) => S.nm[VB[k]]),
      pernas: [["Bip01", "Pelvis", "Spine", "L_Thigh", "L_Calf", "L_Foot", "L_Toe0"], ["Bip01", "Pelvis", "Spine", "R_Thigh", "R_Calf", "R_Foot", "R_Toe0"]].map((c) => c.map((n) => S.nm[n])) };
    for (let i = 0; i < N; i++) S.rest[i].q.toArray(R.base, i * 4);
    R.P.set(R.base); R.T.set(R.base);
    samp(base, liga(base, S), 0.4, R.base, R.rpB, S);
    const ud = { fem: S.fem, f: Math.random() * 6, seed: Math.random() * 50, pr: !!o.prancheta, visita: o.tipo === "visita", malha: mesh, rb: R, rbId: id, hy: R.rpB.y, oz: [0, 0, 0] };
    for (const k of VN) ud[k] = new u.Object3D();
    ud.olhos = new u.Object3D();
    ud.corpo.position.set(0, ud.hy, 0);
    g.userData = ud;
    if (o.h) g.scale.setScalar(o.h);
    const umw = g.updateMatrixWorld;
    g.updateMatrixWorld = function (f) {
      const V = this.userData;
      if (V.rbD) {
        let vis = this.visible;
        for (let p = this.parent; vis && p; p = p.parent) vis = p.visible;
        if (vis) {
          // perto: anima todo quadro; longe: a cada 2 ou 3 quadros, sem os dedos e com a malha simplificada
          const m = V.malha, visto = m.userData.fr == null || CAM.fr - m.userData.fr <= 2;
          let d = 0;
          if (CAM.cam) { const e = this.matrixWorld.elements, c = CAM.cam.matrixWorld.elements; d = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]); }
          const lo = d > (mob ? 5 : 12);
          if (lo !== !!V.rbLo) { V.rbLo = lo; m.geometry = lo ? V.rb.S.gl : V.rb.S.g; }
          const n = !visto ? 0 : d < (mob ? 5 : 7) ? 1 : d < (mob ? 11 : 16) ? 2 : 3;
          if (n && ((V.rbK = (V.rbK || 0) + 1) % n === 0)) { V.rbD = 0; aplica(this, d > 9); }
        }
      }
      umw.call(this, f);
      const e = this.matrixWorld.elements, ul = V.rbUlt || (V.rbUlt = new Float32Array(16));
      for (let k = 0; k < 16; k++) if (ul[k] !== e[k]) { ul.set(e); V.malha.skeleton.rbSuj = 1; break; }
    };
    anda(g, 0, 0.016, Math.random() * 9);
    aplica(g);
    return g;
  }


  // ---------- pessoas paradas (sentadas, deitadas, em pé): a pose vira malha fixa no construtor do cenário ----------
  // pose: base de captura de movimento (sentado) ou a pose em pé, mais ângulos no estilo do boneco antigo
  const _m = new M4(), _m2 = new M4(), _s1 = new V3(1, 1, 1);
  // matrizes de cada osso no espaço do boneco
  function fk(S, P, rp) {
    const M = [];
    for (const i of S.ord) {
      const p = S.par[i];
      _m.compose(i === S.nb ? rp : S.rest[i].p, _q.fromArray(P, i * 4), _s1);
      M[i] = p < 0 ? _m.clone() : M[p].clone().multiply(_m);
    }
    return M;
  }
  // mão que encosta no rosto: se ela entra na cabeça (corpos e cabeças variam de boneco para boneco),
  // abre um pouco o cotovelo e o ombro até a mão ficar apoiada por fora, perto de onde dói
  function maoFora(S, op) {
    let ps = posa(S, op), perto = false;
    if (!op.ang) return { ps, perto };
    const ang = { ...op.ang };
    for (let it = 0; it < 16; it++) {
      const H = ps.pos("Head"), Nk = ps.pos("Neck"), up = H.clone().sub(Nk).normalize();
      const c = H.clone().addScaledVector(up, 0.09);
      let mexe = false;
      for (const [L, kb, kc] of [["R", "be", "cote"], ["L", "bd", "cotd"]]  /* "be" move o osso R (lados trocados no mapeamento VB) */) {
        const h = ps.pos(L + "_Hand"), f = ps.pos(L + "_Forearm"), dir = h.clone().sub(f).normalize();
        const d = Math.min(h.distanceTo(c) - 0.02, h.clone().addScaledVector(dir, 0.08).distanceTo(c), h.clone().addScaledVector(dir, 0.15).distanceTo(c) + 0.015);
        if (d < 0.3) perto = true;
        if (d < 0.14 && ang[kc]) { ang[kc] = [ang[kc][0] * 0.97, ang[kc][1], ang[kc][2]]; if (ang[kb]) ang[kb] = [ang[kb][0] * 0.99, ang[kb][1], ang[kb][2]]; mexe = true; }
      }
      if (!mexe) break;
      ps = posa(S, { ...op, ang });
    }
    return { ps, perto };
  }
  function posa(S, op) {
    const N = S.N, P = new Float32Array(N * 4), T = new Float32Array(N * 4), WQ = new Float32Array(N * 4), rp = new V3(), r2 = new V3();
    for (let i = 0; i < N; i++) S.rest[i].q.toArray(P, i * 4);
    T.set(P);
    const pf = S.fem ? "f_" : "m_";
    const c = clip(pf + (op.clip || "idle_neutral_01")) || clip(pf + "idle_neutral_01");
    samp(c, liga(c, S), op.t != null ? op.t : 0.4, P, rp, S);
    if (op.sup) { const c2 = clip(pf + op.sup); if (c2) { samp(c2, liga(c2, S), op.supT || 1, T, r2, S); mistura(P, T, 1, N, S.cima); } }
    if (op.ang) {
      // os ângulos antigos partem do boneco antigo em repouso: braço e antebraço caídos ao lado do corpo
      if (op.ang.be || op.ang.bd) {
        for (const [lado, sx] of [["R", 1], ["L", -1]]) {
          for (const [a, b, d] of [["UpperArm", "Forearm", [-0.038 * sx, -0.251, -0.002]], ["Forearm", "Hand", [-0.002 * sx, -0.273, 0.03]]]) {
            const M = fk(S, P, rp), ia = S.nm[lado + "_" + a], ib = S.nm[lado + "_" + b], p = S.par[ia];
            const va = new V3().setFromMatrixPosition(M[ia]), vb = new V3().setFromMatrixPosition(M[ib]).sub(va).normalize();
            const rot = new Q().setFromUnitVectors(vb, new V3(...d).normalize());
            const wp = new Q().setFromRotationMatrix(M[p]), wa = new Q().setFromRotationMatrix(M[ia]);
            wp.clone().invert().multiply(rot.multiply(wa)).toArray(P, ia * 4);
          }
        }
      }
      mundo(S, P, WQ);
      for (const k in op.ang) {
        const a = op.ang[k];
        if (!VB[k] || !a) continue;
        const i = S.nm[VB[k]], p = S.par[i];
        _q.setFromEuler(_e.set(a[0] || 0, a[1] || 0, a[2] || 0));
        _q2.fromArray(WQ, p * 4);
        _q3.copy(_q2).invert().multiply(_q).multiply(_q2).multiply(_q.fromArray(P, i * 4)).toArray(P, i * 4);
      }
    }
    const M = fk(S, P, rp);
    const pos = (n) => new V3().setFromMatrixPosition(M[S.nm[n]]);
    return { P, M, pos, rp };
  }
  // partes da malha com vértices próprios (para cada material virar um pedaço independente)
  function partes(S, lo) {
    const k = lo ? "pl" : "ph";
    if (S[k]) return S[k];
    const ix = S.g.index.array, out = [];
    for (const gr of (lo ? S.gl : S.g).groups) {
      const mp = new Map(), vi = [], id = new Uint16Array(gr.count);
      for (let j = 0; j < gr.count; j++) { const v = ix[gr.start + j]; let n = mp.get(v); if (n === undefined) { n = vi.length; mp.set(v, n); vi.push(v); } id[j] = n; }
      out.push({ vi: Uint16Array.from(vi), id, mi: gr.materialIndex });
    }
    return (S[k] = out);
  }
  // cozinha a pose: pele por CPU (4 ossos por vértice) e entrega cada material ao construtor (E.b["rb_..."])
  // movimento dos parados feito na placa de vídeo: respiração, balanço do tronco e a cabeça olhando em volta.
  // Cada vértice leva o pivô do tronco e do pescoço, a fase da pessoa e quanto ele segue o tronco e a cabeça.
  const SWU = { value: 0 };
  const SWAY = (sh) => {
    sh.uniforms.rbT = SWU;
    sh.vertexShader = "attribute vec4 rbp;attribute vec3 rbn;attribute vec2 rbw;uniform float rbT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      if (rbp.w >= 0.0) {
        float ph = rbp.w;
        vec3 h = transformed - rbn;
        float yaw = (0.32 * sin(rbT * 0.23 + ph * 2.3) + 0.1 * sin(rbT * 0.71 + ph)) * rbw.x;
        float cy = cos(yaw), sy = sin(yaw);
        h = vec3(cy * h.x + sy * h.z, h.y, -sy * h.x + cy * h.z);
        float nod = 0.05 * sin(rbT * 0.37 + ph * 1.3) * rbw.x;
        h = vec3(h.x, h.y - nod * h.z, h.z + nod * h.y);
        vec3 r = rbn + h - rbp.xyz;
        float a = 0.02 * sin(rbT * 0.9 + ph) * rbw.y, b = 0.012 * sin(rbT * 0.63 + ph * 1.7) * rbw.y;
        r = vec3(r.x - b * r.y, r.y - a * r.z + b * r.x, r.z + a * r.y);
        float br = 0.012 * sin(rbT * 1.6 + ph) * rbw.y * smoothstep(0.05, 0.25, r.y) * (1.0 - smoothstep(0.35, 0.5, r.y));
        r.xz *= 1.0 + br;
        transformed = rbp.xyz + r;
      }`);
  };
  const tique = () => { SWU.value = performance.now() / 1000; };
  function assa(E, S, ps, off, tom, lo, parado) {
    const N = S.N, K = [];
    const mov = parado !== false && !/rbm=0/.test(location.href);
    const piv = ps.pos("Spine1").add(off).applyMatrix4(E.top), pesc = ps.pos("Neck").add(off).applyMatrix4(E.top), fase = mov ? Math.random() * 6.283 : -1;
    const iH = S.nm.Head, iN = S.nm.Neck, cima = S.cima, ampH = typeof parado === "number" ? parado : 1; // quem segura algo ou apoia o rosto quase não vira a cabeça
    for (let i = 0; i < N; i++) K[i] = ps.M[i].clone().multiply(S.inv[i]);
    const top = E.top.clone().multiply(_m2.makeTranslation(off.x, off.y, off.z));
    const g = S.g, P = g.attributes.position.array, Nn = g.attributes.normal.array, U = g.attributes.uv.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
    const pts = partes(S, lo), mats = S.mats, e = new Float32Array(16);
    pts.forEach((pt, gi) => {
      const n = pt.vi.length, pp = new Float32Array(n * 3), nn = new Float32Array(n * 3), uu = new Uint16Array(n * 2), A4 = new Float32Array(n * 4), A3 = new Float32Array(n * 3), A2 = new Float32Array(n * 2);
      for (let j = 0; j < n; j++) {
        const v = pt.vi[j], x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = Nn[v * 3] / 127, ny = Nn[v * 3 + 1] / 127, nz = Nn[v * 3 + 2] / 127;
        e.fill(0);
        for (let a = 0; a < 4; a++) { const w = SW[v * 4 + a] / 255; if (!w) continue; const m = K[SI[v * 4 + a]].elements; for (let b = 0; b < 16; b++) e[b] += m[b] * w; }
        let X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
        let A = e[0] * nx + e[4] * ny + e[8] * nz, B = e[1] * nx + e[5] * ny + e[9] * nz, C = e[2] * nx + e[6] * ny + e[10] * nz;
        const t = top.elements;
        pp[j * 3] = t[0] * X + t[4] * Y + t[8] * Z + t[12]; pp[j * 3 + 1] = t[1] * X + t[5] * Y + t[9] * Z + t[13]; pp[j * 3 + 2] = t[2] * X + t[6] * Y + t[10] * Z + t[14];
        X = t[0] * A + t[4] * B + t[8] * C; Y = t[1] * A + t[5] * B + t[9] * C; Z = t[2] * A + t[6] * B + t[10] * C;
        const l = 1 / (Math.hypot(X, Y, Z) || 1);
        nn[j * 3] = X * l; nn[j * 3 + 1] = Y * l; nn[j * 3 + 2] = Z * l;
        uu[j * 2] = U[v * 2]; uu[j * 2 + 1] = U[v * 2 + 1];
        A4[j * 4] = piv.x; A4[j * 4 + 1] = piv.y; A4[j * 4 + 2] = piv.z; A4[j * 4 + 3] = fase; A3[j * 3] = pesc.x; A3[j * 3 + 1] = pesc.y; A3[j * 3 + 2] = pesc.z;
        let wh = 0, wc = 0;
        for (let a = 0; a < 4; a++) { const w = SW[v * 4 + a] / 255, bi = SI[v * 4 + a]; if (bi === iH) wh += w; else if (bi === iN) wh += w * 0.4; if (cima[bi]) wc += w; }
        A2[j * 2] = wh * ampH; A2[j * 2 + 1] = wc;
      }
      const bg = new u.BufferGeometry();
      bg.setAttribute("position", new u.BufferAttribute(pp, 3));
      bg.setAttribute("normal", new u.BufferAttribute(nn, 3));
      bg.setAttribute("uv", new u.BufferAttribute(uu, 2, true));
      bg.setIndex(new u.BufferAttribute(pt.id.slice(), 1));
      bg.setAttribute("rbp", new u.BufferAttribute(A4, 4)); bg.setAttribute("rbn", new u.BufferAttribute(A3, 3)); bg.setAttribute("rbw", new u.BufferAttribute(A2, 2));
      const key = "rb_" + mats[pt.mi] + (tom ? "_" + tom : "");
      // material próprio para os parados (dividir com os animados obriga o three a recompilar a escolha de shader a cada desenho)
      if (!ctx.Cg[key]) { const m0 = mat(mats[pt.mi], tom), m = m0.clone(); m.name = m0.name + "_s"; m.onBeforeCompile = SWAY; m.customProgramCacheKey = () => "rbsway"; m.onBeforeRender = tique; ctx.Cg[key] = m; }
      (E.b[key] ||= []).push(bg);
    });
  }
  const ehLo = () => (ctx.lo != null ? !!ctx.lo : mob);
  const alvo = (o) => { const r = escolhe(o); if (!r) return null; const [id, tom] = r.split("|"); return { S: geo(id), tom }; };
  // celular, livro ou tablet entre as mãos, virado para os olhos
  function obj(E, ps, off, ob) {
    if (!ob) return;
    const pal = (s) => { const h = ps.pos(s + "_Hand"); return h.clone().add(h.clone().sub(ps.pos(s + "_Forearm")).normalize().multiplyScalar(0.075)); };
    const pR = pal("R"), pL = pal("L"), c = (Math.abs(pR.y - pL.y) > 0.12 ? (pR.y > pL.y ? pR : pL) : pR.clone().add(pL).multiplyScalar(0.5)).add(off), olho = ps.pos("Head").add(new V3(0, 0.09, 0.09)).add(off), dv = olho.clone().sub(c), a = Math.atan2(dv.y, -dv.z);
    E.tilt(c.x, c.y + 0.01, c.z + 0.02, a, 0, 0, () => {
      if (ob === "livro") {
        const k = ALE(["#8c2f39", "#2f5d8c", "#2e7d5b", "#c9a227", "#5a3d7a"]);
        for (const i of [-1, 1]) { E.box(i * 0.074, 0, 0.006, 0.15, 0.215, 0.012, k, { r: 0.004, ry: i * 0.22 }); E.box(i * 0.07, 0, -0.004, 0.138, 0.2, 0.014, "#f6f1e4", { ry: i * 0.22 }); }
      } else {
        const t = ob === "tablet", w = t ? 0.19 : 0.072, hh = t ? 0.26 : 0.148;
        E.box(0, 0, 0, w, hh, 0.011, t ? "#2a2f38" : "#1b1f27", { r: 0.008 });
        E.box(0, 0, -0.0062, w * 0.9, hh * 0.9, 0.002, "#7fc1ef", { m: "luz" });
      }
    });
  }
  const SENTA = { pe: [-1.48, 0, -0.05], pd: [-1.48, 0, 0.05], joe: [1.42, 0, 0], jod: [1.42, 0, 0] };
  const HUP = ctx.HUP || {};
  // sentada(E, pele, roupa, cabelo, {pose, fem, idade}): o quadril fica onde o boneco antigo ficava (0; 0,545; -0,12)
  function sentada(E, pele, uni, cab, V = {}) {
    if (/rbs=0/.test(location.href)) return ctx.old.sentada(E, pele, uni, cab, V);
    const jal = uni === "#fbfaf6";
    const r = alvo({ ...V, pele, fem: V.fem, jaleco: jal, tipo: V.recep ? "recepcao" : jal ? 0 : "visita", npc: 1, uni });
    if (!r) return ctx.old.sentada(E, pele, uni, cab, V);
    const ps0 = HUP[V.pose];
    let op;
    if (!ps0 || V.pose === "colo" || V.pose === "colo2") op = { clip: "sit_chair_idle_neutral_01", t: Math.random() * 10, ang: { cabeca: [0, (Math.random() - 0.5) * 0.5, 0] } };
    else if (ps0.obj === "celular" && !V.forcaAng) op = { clip: "sit_chair_idle_neutral_01", t: 2, sup: "cell_phone_textmessage", supT: 2 + Math.random() * 2.3 };
    else op = { ang: { ...SENTA, ...ps0, cabeca: [ps0.cabeca ? ps0.cabeca[0] : 0.04, (Math.random() - 0.5) * (ps0.obj ? 0.25 : 0.5), 0] } };
    const { ps, perto } = maoFora(r.S, op);
    const q = ps.pos("L_Thigh").add(ps.pos("R_Thigh")).multiplyScalar(0.5);
    const off = new V3(-q.x, 0.545 - q.y, -0.12 - q.z);
    // poltrona: assento mais fundo que o da cadeira; a pessoa senta mais à frente para os joelhos passarem da borda
    if (V.pol) off.z = Math.max(off.z, 0.47 - Math.max(ps.pos("L_Calf").z, ps.pos("R_Calf").z));
    // encosto: bancos e cadeiras têm o encosto a uns 22 cm atrás do quadril, um pouco inclinado; o tronco não pode entrar nele
    let ent = 0;
    for (const [n, rr] of [["Spine1", 0.12], ["Spine2", 0.12], ["Neck", 0.07]]) {
      if (r.S.nm[n] == null) continue;
      const p = ps.pos(n), y = p.y + off.y, fr = -0.235 - (y - 0.72) * 0.14;
      ent = Math.max(ent, fr - (p.z + off.z - rr));
    }
    off.z += ent;
    assa(E, r.S, ps, off, r.tom, ehLo(), (perto ? 0 : ps0 && ps0.obj ? 0.2 : 1));
    ps0 && obj(E, ps, off, op.sup ? "celular" : ps0.obj);
    window.__rbN = (window.__rbN || 0) + 1;
  }
  // em pé, parado numa pose (aflito, mão nas costas, na barriga, celular)
  function empe(E, pele, uni, cab, V = {}) {
    const r = alvo({ ...V, pele, tipo: "visita", npc: 1 });
    if (!r) return ctx.old.empe(E, pele, uni, cab, V);
    const ps0 = HUP[V.pose] || HUP.p_aflito || {};
    const op = ps0.obj === "celular" ? { clip: "cell_phone_textmessage", t: 2 + Math.random() * 2.3 } : { t: Math.random() * 2, ang: { ...ps0, cabeca: [ps0.cabeca ? ps0.cabeca[0] : 0, (Math.random() - 0.5) * 0.3, 0] } };
    const { ps, perto } = maoFora(r.S, op);
    const ch = Math.min(ps.pos("L_Toe0").y - r.S.hT, ps.pos("R_Toe0").y - r.S.hT, ps.pos("L_Foot").y - r.S.hF, ps.pos("R_Foot").y - r.S.hF);
    const off = new V3(0, -ch, 0);
    assa(E, r.S, ps, off, r.tom, ehLo(), (perto ? 0 : ps0 && ps0.obj ? 0.2 : 1));
    ps0.obj && obj(E, ps, off, ps0.obj);
  }
  // relevo do corpo deitado, em coordenadas da maca (x de lado, y altura, z ao longo): o lençol passa por cima dele.
  // Cada osso vira uma fileira de esferas; a altura num ponto é o topo da esfera mais alta que o cobre, com folga.
  function relevo(S, ps, off, Z0) {
    const has = (n) => S.nm[n] != null, P = (n) => ps.pos(n).add(off);
    const seg = [["Pelvis", "Spine1", 0.15], ["Spine1", "Neck", 0.15], ["L_Thigh", "L_Calf", 0.095], ["R_Thigh", "R_Calf", 0.095], ["L_Calf", "L_Foot", 0.07], ["R_Calf", "R_Foot", 0.07],
      ["L_Foot", "L_Toe0", 0.065, 1.7], ["R_Foot", "R_Toe0", 0.065, 1.7], ["L_UpperArm", "L_Forearm", 0.06], ["R_UpperArm", "R_Forearm", 0.06],
      ["L_Forearm", "L_Hand", 0.05, 1.5], ["R_Forearm", "R_Hand", 0.05, 1.5]];
    const bs = [];
    for (const [a, b, rr, ext] of seg) {
      if (!has(a) || !has(b)) continue;
      const A = P(a), B = P(b), D = B.clone().sub(A).multiplyScalar(ext || 1);
      for (let k = 0; k <= 6; k++) { const q = A.clone().addScaledVector(D, k / 6); bs.push([q.x, 0.125 + q.z, Z0 - q.y, rr]); }
    }
    return (x, z) => {
      let h = 0;
      for (const [bx, by, bz, rr] of bs) {
        const R = rr + 0.07, d2 = (x - bx) ** 2 + (z - bz) ** 2;
        if (d2 < R * R) h = Math.max(h, by + (rr + 0.025) * Math.sqrt(1 - d2 / (R * R)));
      }
      return h;
    };
  }
  // deitado na maca: a pose em pé girada, braços ao longo do corpo, cabeça no travesseiro, coberto pelo lençol
  function paciente(E, s) {
    if (/rbs=0/.test(location.href)) return ctx.old.paciente(E, s);
    const cri = s.idade === "cri";
    const r = alvo({ pele: s.pele, fem: s.barriga ? 1 : s.fem, idade: s.idade, tipo: "visita", npc: 1 });
    if (!r) return ctx.old.paciente(E, s);
    const dorme = !!(s.touca || s.o2), Z0 = cri ? 0.55 : 0.84;
    let alt = null;
    E.tilt(0, 0.125, Z0, -Math.PI / 2, 0, 0, () => {
      const ps = posa(r.S, { t: 0.4, ang: { be: [0.05, 0, -0.07], bd: [0.05, 0, 0.07], cote: [-0.15, 0, 0], cotd: [-0.15, 0, 0], cabeca: [0.3, (Math.random() - 0.5) * 0.5, 0], dorme } });
      const ch = Math.min(ps.pos("L_Foot").y - r.S.hF, ps.pos("R_Foot").y - r.S.hF);
      const off = new V3(0, -ch, 0.02);
      assa(E, r.S, ps, off, r.tom, ehLo(), false);
      alt = relevo(r.S, ps, off, Z0);
    });
    const lo = cri ? { grav: s.barriga, y: 0.08, h: 0.12, w: 0.34, cai: 0.2, z0: 0.15 } : { grav: s.barriga, y: 0.13, h: 0.16, w: 0.48, cai: 0.2, z0: -0.3, z1: 1.06 };
    ctx.lencol(E, s.manta || "#8fb9c9", { ...lo, alt }); // o lençol cobre o corpo do peito aos pés, sem joelho nem sapato furando
    if (s.o2) { E.sph(0, 0.265, -0.7, 0.045, "#bfeef2", { m: "gel", ry2: 0.03 }); E.tube([[0, 0.28, -0.68], [0.2, 0.24, -0.5], [0.4, 0.5, -0.9]], 0.007, "#bfe6ea"); }
  }

  // personagens prontos que o jogador pode escolher no "Meu personagem" (retratos em gente/retratos/)
  const GAL = [["Medical_Female_02", "Médica"], ["Medical_Male_03", "Médico"], ["Medical_Male_01", "Médico jovem"], ["Medical_Female_01", "Enfermeira"],
    ["Medical_Male_04", "Cirurgião"], ["Medical_Female_03", "Socorrista"], ["Medical_Male_02", "Socorrista"]];
  function galeria() {
    const out = [];
    for (const [id, nome] of GAL) {
      if (!PK.av[id]) continue;
      for (const t of ["", "p", "n"]) {
        if (t && !existeTom(id, t)) continue;
        out.push({ k: id + (t ? "|" + t : ""), f: id + (t ? "_" + t : ""), n: nome /* o retrato já mostra o tom de pele */, fem: /Female/.test(id) });
      }
    }
    return out;
  }
  // escolha inicial fixa do jogador (sem sorteio, para o boneco não mudar a cada vez): pelo sexo e pelo tom de pele do perfil
  function padrao(o) {
    const L = galeria().filter((g) => g.fem === !!o.fem && /Medical_(Male_03|Female_02)/.test(g.k));
    if (!L.length) return null;
    const alvo = o.pele ? lum(o.pele) : 0.76, tl = (g) => (g.k.endsWith("|n") ? 0.34 : g.k.endsWith("|p") ? 0.5 : 0.77);
    return L.reduce((m, g) => (Math.abs(tl(g) - alvo) < Math.abs(tl(m) - alvo) ? g : m)).k;
  }
  function existeTom(id, t) { for (const k in C) for (const x of C[k]) if (x[0] === id && x[2] === t) return true; return false; }
  return { avatar, anda, sentada, empe, paciente, posa, assa, geo, mat, clip, liga, samp, mistura, mundo, aplica, escolhe, galeria, padrao, VB, VN, tx };
};
