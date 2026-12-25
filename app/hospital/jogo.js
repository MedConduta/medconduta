/**
 * Hospital 3D — motor do jogo (Camada 1: o prédio).
 *
 * Abertura com a fachada girando, um andar com corredor, recepção, elevador e
 * quatro salas; personagem andando por toque no chão, controle na tela ou
 * setas; câmera de cima e de trás; paredes e móveis que seguram; teto da sala
 * que some ao entrar. Tudo é liberado da memória quando a tela é fechada.
 */
import * as THREE from "./three.js";
import { RoundedBoxGeometry } from "./three.js";
import { ANDARES, MEDIDAS, IDENTIDADE, MENTORA } from "./dados.js";
import { montarSala, material, textura } from "./moveis.js";
import { criarPessoa, aparencia, FIGURANTES } from "./pessoas.js";
import { desenharSimbolo } from "./simbolo.js";

const CAM_DEITADO = new THREE.Vector3(0, 8.2, 6.4);
const CAM_EM_PE = new THREE.Vector3(0, 13.5, 9.4); // celular em pé: mais alto para caber a sala
const VELOCIDADE = 3.1;

function misturar(a, b, t) {
  return "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
}

function placaTexto(sala, largura = 768, altura = 220) {
  return textura(largura, altura, (g, w, h) => {
    const r = 34;
    g.fillStyle = sala.cor;
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, r);
    g.fill();
    g.strokeStyle = IDENTIDADE.cores.destaque;
    g.lineWidth = 8;
    g.stroke();
    desenharSimbolo(g, 104, h / 2, 120, { cruz: "#ffffff", linha: IDENTIDADE.cores.destaque });
    g.fillStyle = "#ffffff";
    g.font = "800 64px 'Bricolage Grotesque', sans-serif";
    let tam = 64;
    while (g.measureText(sala.area).width > w - 220 && tam > 30) {
      tam -= 2;
      g.font = `800 ${tam}px 'Bricolage Grotesque', sans-serif`;
    }
    g.fillText(sala.area, 188, h / 2 + 4);
    g.font = "700 36px 'Atkinson Hyperlegible', sans-serif";
    g.globalAlpha = 0.92;
    g.fillText(sala.local, 190, h / 2 + 56);
    g.globalAlpha = 1;
  });
}

export function criarJogo({
  canvas,
  renderizador = null, // renderizador de um andar anterior, reaproveitado (só um contexto WebGL)
  leve = false,
  salvo = null,
  direto = false, // pula a abertura (troca de andar pelo elevador)
  chegada = null, // "elevador": começa na porta do elevador
  aoEntrarSala,
  aoSalvar,
  aoErro,
  aoPerto, // pessoa da equipe por perto (ou null)
  aoConversar, // toquei numa pessoa e cheguei até ela
  aoElevador, // entrei na frente do elevador
}) {
  const andar = ANDARES.find((a) => a.codigo === salvo?.andar) || ANDARES[0];
  const terreo = andar.codigo === ANDARES[0].codigo;
  const M = MEDIDAS;
  const H = M.alturaParede;
  const t = M.espessura;
  const cw = M.larguraCorredor / 2;
  const W = M.larguraSala;
  const D = M.profundidadeSala;
  const N = M.vagasPorLado;
  const zSalas0 = -(N * D) / 2;
  const zSalas1 = (N * D) / 2;
  const xMin = -(cw + W);
  const xMax = cw + W;
  const zMin = zSalas0 - M.halElevador;
  const zMax = zSalas1 + M.recepcao;

  // ---------- Renderizador ----------
  let renderer = renderizador;
  if (renderer) canvas = renderer.domElement;
  else {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !leve, powerPreference: leve ? "low-power" : "default" });
    } catch (e) {
      aoErro?.(e);
      return null;
    }
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, leve ? 1 : 1.75));
  renderer.shadowMap.enabled = !leve;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const cena = new THREE.Scene();
  cena.background = new THREE.Color("#cfe6f5");
  cena.fog = new THREE.Fog("#cfe6f5", 45, 95);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);

  const hemi = new THREE.HemisphereLight("#ffffff", "#c9c6c0", 2.5);
  cena.add(hemi);
  const sol = new THREE.DirectionalLight("#fff3dc", 1.6);
  sol.position.set(8, 18, 10);
  sol.castShadow = !leve;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.left = -16;
  sol.shadow.camera.right = 16;
  sol.shadow.camera.top = 16;
  sol.shadow.camera.bottom = -16;
  sol.shadow.camera.near = 1;
  sol.shadow.camera.far = 50;
  sol.shadow.bias = -0.0008;
  sol.shadow.radius = 4;
  cena.add(sol, sol.target);

  // ---------- Colisores e paredes ----------
  const colisores = []; // {minX, maxX, minZ, maxZ}
  const paredesFrente = []; // paredes de z constante que podem esconder o personagem
  function addColisor(x, z, w, d) {
    colisores.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  const interior = new THREE.Group();
  cena.add(interior);
  const matParede = material(andar.parede);
  const matVidro = new THREE.MeshLambertMaterial({ color: "#a9d6f2", transparent: true, opacity: 0.32, depthWrite: false });

  /** Parede alinhada a um eixo, com vãos de porta ({centro, largura}). */
  function parede(x1, z1, x2, z2, vaos = [], op = {}) {
    const horizontal = z1 === z2;
    const ini = horizontal ? Math.min(x1, x2) : Math.min(z1, z2);
    const fim = horizontal ? Math.max(x1, x2) : Math.max(z1, z2);
    const fixo = horizontal ? z1 : x1;
    const cortes = vaos.map((v) => [v.centro - v.largura / 2, v.centro + v.largura / 2]).sort((a, b) => a[0] - b[0]);
    const trechos = [];
    let cursor = ini;
    for (const [a, b] of cortes) {
      if (a > cursor) trechos.push([cursor, a]);
      cursor = Math.max(cursor, b);
    }
    if (fim > cursor) trechos.push([cursor, fim]);
    const altura = op.altura ?? H;
    const criar = (a, b, y0, h, colide) => {
      const comp = b - a + (horizontal ? t : 0);
      if (comp <= 0.01) return;
      const meio = (a + b) / 2;
      const w = horizontal ? comp : t;
      const d = horizontal ? t : b - a + t;
      const mat = horizontal ? new THREE.MeshLambertMaterial({ color: op.cor || andar.parede, transparent: true }) : op.material || matParede;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(horizontal ? meio : fixo, y0 + h / 2, horizontal ? fixo : meio);
      m.castShadow = true;
      m.receiveShadow = true;
      interior.add(m);
      if (colide) addColisor(m.position.x, m.position.z, w, d);
      if (horizontal) paredesFrente.push({ malha: m, z: fixo, minX: meio - comp / 2, maxX: meio + comp / 2, opac: 1 });
    };
    if (op.vidro && !horizontal) {
      // parede moderna: base sólida, faixa de vidro e topo
      trechos.forEach(([a, b]) => {
        const d = b - a + t;
        addColisor(fixo, (a + b) / 2, t, d);
        criar(a, b, 0, 0.95, false);
        criar(a, b, 2.25, altura - 2.25, false);
        if (b - a > 1.4) {
          const v = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, b - a - 0.5), matVidro);
          v.position.set(fixo, 1.6, (a + b) / 2);
          interior.add(v);
          const caixilho = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, b - a - 0.4), material("#9aa6b4"));
          caixilho.position.set(fixo, 0.97, (a + b) / 2);
          interior.add(caixilho);
        } else criar(a, b, 0.95, 1.3, false);
      });
    } else trechos.forEach(([a, b]) => criar(a, b, 0, altura, true));
    // verga acima de cada porta
    cortes.forEach(([a, b]) => criar(a, b, 2.25, altura - 2.25, false));
  }

  // ---------- Pisos ----------
  function piso(x, z, w, d, cor, y = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material(cor));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    interior.add(m);
    return m;
  }
  piso(0, (zMin + zMax) / 2, xMax - xMin, zMax - zMin, andar.piso);
  // corredor em tom mais claro, com rodapé de borda
  piso(0, (zSalas0 + zSalas1) / 2, M.larguraCorredor, zSalas1 - zSalas0, misturar(andar.piso, "#ffffff", 0.35), 0.004);

  // ---------- Paredes externas do andar ----------
  parede(xMin, zMin, xMax, zMin);
  if (terreo) {
    parede(xMin, zMax, xMax, zMax, [{ centro: 0, largura: 3 }]);
    addColisor(0, zMax, 3, t); // porta de vidro fechada
  } else {
    parede(xMin, zMax, xMax, zMax);
  }
  parede(xMin, zMin, xMin, zMax);
  parede(xMax, zMin, xMax, zMax);

  // ---------- Salas ----------
  const salas = [];
  for (const lado of [-1, 1]) {
    const xCorr = lado * cw;
    const xFundo = lado * (cw + W);
    const vaos = andar.salas
      .filter((s) => s.lado === lado)
      .map((s) => ({ centro: zSalas0 + s.vaga * D + D / 2, largura: M.larguraPorta }));
    parede(xCorr, zSalas0, xCorr, zSalas1, vaos, { vidro: true });
    // faixa de LED no rodapé do corredor
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.03, zSalas1 - zSalas0),
      new THREE.MeshBasicMaterial({ color: misturar(andar.detalhe || "#8fd0ff", "#ffffff", 0.35) })
    );
    led.position.set(xCorr - lado * 0.12, 0.03, 0);
    interior.add(led);
    for (let i = 0; i <= N; i++) parede(xCorr, zSalas0 + i * D, xFundo, zSalas0 + i * D);
  }

  for (const sala of andar.salas) {
    const cx = sala.lado * (cw + W / 2);
    const cz = zSalas0 + sala.vaga * D + D / 2;
    const corPiso = misturar(andar.piso, sala.cor, sala.tipo === "centro-cirurgico" ? 0.32 : 0.16);
    piso(cx, cz, W, D, corPiso, 0.003);

    const grupo = new THREE.Group();
    grupo.position.set(cx, 0, cz);
    if (sala.lado === -1) grupo.rotation.y = Math.PI;
    interior.add(grupo);
    const locais = montarSala(sala, grupo);
    for (const c of locais) {
      const wx = sala.lado === 1 ? cx + c.x : cx - c.x;
      const wz = sala.lado === 1 ? cz + c.z : cz - c.z;
      addColisor(wx, wz, c.w, c.d);
    }

    // batente da porta na cor da sala
    const xPorta = sala.lado * cw;
    const matBatente = material(sala.cor);
    [-1, 1].forEach((k) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(0.3, 2.3, 0.14, 2, 0.04), matBatente);
      m.position.set(xPorta, 1.15, cz + k * (M.larguraPorta / 2 + 0.05));
      m.castShadow = true;
      interior.add(m);
    });
    // faixa colorida na parede do corredor
    const faixa = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, D - M.larguraPorta - 0.6), matBatente);
    [-1, 1].forEach((k) => {
      const f = faixa.clone();
      f.scale.z = 0.5;
      f.position.set(xPorta - sala.lado * 0.115, 1.0, cz + k * (D / 4 + M.larguraPorta / 4 + 0.15));
      interior.add(f);
    });

    // placa em bandeira, virada para quem vem pela recepção
    const tex = placaTexto(sala);
    const placa = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 0.573),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true })
    );
    placa.position.set(xPorta - sala.lado * 1.1, 2.45, cz + M.larguraPorta / 2 + 0.25);
    interior.add(placa);
    const haste = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.04), material("#8d96a3"));
    haste.position.set(xPorta - sala.lado * 0.55, 2.85, placa.position.z);
    interior.add(haste);

    // teto com o nome da sala (some quando entro)
    const texTeto = textura(512, 512, (g, w, h) => {
      g.fillStyle = misturar(sala.cor, "#ffffff", 0.55);
      g.fillRect(0, 0, w, h);
      g.strokeStyle = sala.cor;
      g.lineWidth = 18;
      g.strokeRect(9, 9, w - 18, h - 18);
      desenharSimbolo(g, w / 2, h * 0.32, 130, { cruz: sala.cor, linha: IDENTIDADE.cores.destaque });
      g.fillStyle = IDENTIDADE.cores.texto;
      g.textAlign = "center";
      const palavras = sala.area.split(" ");
      const linhas = palavras.length > 2 ? [palavras.slice(0, Math.ceil(palavras.length / 2)).join(" "), palavras.slice(Math.ceil(palavras.length / 2)).join(" ")] : [sala.area];
      g.font = "800 58px 'Bricolage Grotesque', sans-serif";
      linhas.forEach((l, i) => g.fillText(l, w / 2, h * 0.62 + i * 64));
    });
    const teto = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshLambertMaterial({ map: texTeto, transparent: true })
    );
    teto.rotation.x = -Math.PI / 2;
    if (sala.lado === -1) teto.rotation.z = 0;
    teto.position.set(cx, H + 0.02, cz);
    interior.add(teto);

    // faixa no chão da recepção até a porta
    const xFaixa = sala.lado * (0.35 + sala.vaga * 0.42);
    const zIni = zSalas1 + 1.2;
    const comp = zIni - cz;
    const matFaixa = new THREE.MeshBasicMaterial({ color: sala.cor });
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, comp), matFaixa);
    f1.rotation.x = -Math.PI / 2;
    f1.position.set(xFaixa, 0.012, cz + comp / 2);
    const larg2 = cw - Math.abs(xFaixa);
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(larg2, 0.16), matFaixa);
    f2.rotation.x = -Math.PI / 2;
    f2.position.set(xFaixa + (sala.lado * larg2) / 2, 0.012, cz);
    const seta = new THREE.Mesh(new THREE.CircleGeometry(0.28, 3), matFaixa);
    seta.rotation.x = -Math.PI / 2;
    seta.rotation.z = sala.lado === 1 ? 0 : Math.PI;
    seta.position.set(sala.lado * (cw - 0.35), 0.013, cz);
    interior.add(f1, f2, seta);

    salas.push({
      ...sala,
      cx,
      cz,
      minX: cx - W / 2,
      maxX: cx + W / 2,
      minZ: cz - D / 2,
      maxZ: cz + D / 2,
      teto,
      porta: { x: xPorta + sala.lado * 1.4, z: cz },
    });
  }

  // ---------- Hall do elevador ----------
  const elev = new THREE.Group();
  elev.position.set(0, 0, zMin + t / 2 + 0.01);
  interior.add(elev);
  const moldura = new THREE.Mesh(new RoundedBoxGeometry(2.4, 2.6, 0.2, 2, 0.06), material("#9aa6b4"));
  moldura.position.y = 1.3;
  const portaE = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.3, 0.06), material("#c9d1da"));
  portaE.position.set(-0.5, 1.15, 0.11);
  const portaD = portaE.clone();
  portaD.position.x = 0.5;
  const painel = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.4, 0.06, 2, 0.02), material("#2c3440"));
  painel.position.set(1.5, 1.2, 0.1);
  const botao = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), new THREE.MeshBasicMaterial({ color: IDENTIDADE.cores.destaque }));
  botao.position.set(1.5, 1.25, 0.135);
  const texElev = textura(512, 128, (g, w, h) => {
    g.fillStyle = IDENTIDADE.cores.principal;
    g.beginPath();
    g.roundRect(0, 0, w, h, 26);
    g.fill();
    g.fillStyle = "#fff";
    g.font = "800 60px 'Bricolage Grotesque', sans-serif";
    g.textAlign = "center";
    g.fillText("Elevador", w / 2, 84);
  });
  const placaElev = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: texElev, transparent: true }));
  placaElev.position.set(0, 2.75, 0.12);
  elev.add(moldura, portaE, portaD, painel, botao, placaElev);
  // cadeiras de espera nas laterais do hall
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = lado * (cw + 1.4 + i * 0.75);
      const banco = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.45, 0.55, 2, 0.08), material(IDENTIDADE.cores.apoio));
      banco.position.set(x, 0.42, zMin + 0.55);
      const enc = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.5, 0.12, 2, 0.05), material(IDENTIDADE.cores.apoio));
      enc.position.set(x, 0.8, zMin + 0.25);
      banco.castShadow = enc.castShadow = true;
      interior.add(banco, enc);
    }
    addColisor(lado * (cw + 2.15), zMin + 0.45, 2.4, 0.75);
    const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.4, 16), material("#b5734a"));
    vaso.position.set(lado * (xMax - 0.5), 0.2, zMin + 0.5);
    const folhas = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), material("#3f8f4a"));
    folhas.position.set(lado * (xMax - 0.5), 0.8, zMin + 0.5);
    vaso.castShadow = folhas.castShadow = true;
    interior.add(vaso, folhas);
    addColisor(lado * (xMax - 0.5), zMin + 0.5, 0.5, 0.5);
  }

  // ---------- Recepção (térreo) ou sala de estar (outros andares) ----------
  const zRec = (zSalas1 + zMax) / 2;
  if (terreo) {
    const balcao = new THREE.Mesh(new RoundedBoxGeometry(3.4, 1.05, 0.8, 3, 0.2), material("#f7f8fa"));
    balcao.position.set(-6.2, 0.525, zRec - 0.3);
    const tampo = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.06, 1.0, 2, 0.03), material("#c79b6d"));
    tampo.position.set(-6.2, 1.08, zRec - 0.3);
    const faixaDourada = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.05, 0.02), new THREE.MeshBasicMaterial({ color: "#8fd0ff" }));
    faixaDourada.position.set(-6.2, 0.06, zRec + 0.11);
    balcao.castShadow = tampo.castShadow = true;
    interior.add(balcao, tampo, faixaDourada);
    addColisor(-6.2, zRec - 0.3, 3.6, 1.0);
    const texRec = textura(512, 128, (g, w, h) => {
      g.fillStyle = IDENTIDADE.cores.principal;
      g.font = "800 64px 'Bricolage Grotesque', sans-serif";
      g.textAlign = "center";
      g.fillText("Recepção", w / 2, 86);
    });
    const placaRec = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: texRec, transparent: true }));
    placaRec.position.set(-6.2, 0.55, zRec + 0.11);
    interior.add(placaRec);
    // bancos de espera
    for (let i = 0; i < 2; i++) {
      const x = 5.2 + i * 2.2;
      const banco = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.45, 0.6, 2, 0.1), material(IDENTIDADE.cores.apoio));
      banco.position.set(x, 0.4, zRec + 0.4);
      banco.castShadow = true;
      interior.add(banco);
      addColisor(x, zRec + 0.4, 1.9, 0.6);
    }
  } else {
    // sofás, mesa de centro, bebedouro e janela panorâmica
    for (const lado of [-1, 1]) {
      const x = lado * 5.6;
      const sofa = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.45, 0.9, 3, 0.15), material(misturar(andar.detalhe, "#ffffff", 0.25)));
      sofa.position.set(x, 0.3, zRec + 0.4);
      const encosto = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.6, 0.25, 3, 0.1), material(misturar(andar.detalhe, "#000000", 0.1)));
      encosto.position.set(x, 0.7, zRec + 0.85);
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 24), material("#c79b6d"));
      mesa.position.set(x, 0.42, zRec - 0.7);
      const peMesa = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), material("#7d8794"));
      peMesa.position.set(x, 0.2, zRec - 0.7);
      sofa.castShadow = encosto.castShadow = mesa.castShadow = true;
      interior.add(sofa, encosto, mesa, peMesa);
      addColisor(x, zRec + 0.55, 2.6, 1.1);
      addColisor(x, zRec - 0.7, 0.9, 0.9);
      const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.4, 16), material("#b5734a"));
      vaso.position.set(lado * (xMax - 0.5), 0.2, zMax - 0.5);
      const folhas = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), material("#3f8f4a"));
      folhas.position.set(lado * (xMax - 0.5), 0.82, zMax - 0.5);
      interior.add(vaso, folhas);
      addColisor(lado * (xMax - 0.5), zMax - 0.5, 0.5, 0.5);
    }
    const bebedouro = new THREE.Mesh(new RoundedBoxGeometry(0.4, 1.1, 0.4, 2, 0.06), material("#e9ecf0"));
    bebedouro.position.set(-3.2, 0.55, zMax - 0.4);
    const galao = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 16), new THREE.MeshLambertMaterial({ color: "#9fd3f5", transparent: true, opacity: 0.7 }));
    galao.position.set(-3.2, 1.3, zMax - 0.4);
    interior.add(bebedouro, galao);
    addColisor(-3.2, zMax - 0.4, 0.5, 0.5);
    // janela panorâmica com a cidade ao fundo
    const texJanela = textura(1024, 256, (g, w, h) => {
      const ceu = g.createLinearGradient(0, 0, 0, h);
      ceu.addColorStop(0, "#9fd0f2");
      ceu.addColorStop(1, "#e6f3fb");
      g.fillStyle = ceu;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#b9c9d8";
      for (let k = 0; k < 26; k++) {
        const bw = 26 + ((k * 37) % 40);
        const bh = 50 + ((k * 53) % 120);
        g.fillRect(k * 40, h - bh, bw, bh);
      }
      g.fillStyle = "#f4f6f8";
      for (let c = 0; c <= 8; c++) g.fillRect((c * w) / 8 - 4, 0, 8, h);
    });
    const janela = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: texJanela }));
    janela.position.set(0, 1.6, zMax - t / 2 - 0.02);
    janela.rotation.y = Math.PI;
    interior.add(janela);
    paredesFrente.push({ malha: janela, z: zMax, minX: -4.5, maxX: 4.5, opac: 1 });
    janela.material.transparent = true;
  }

  // totem digital com as salas do andar
  const texTotem = textura(512, 900, (g, w, h) => {
    g.fillStyle = "#10213f";
    g.fillRect(0, 0, w, h);
    desenharSimbolo(g, 70, 70, 80, { cruz: "#ffffff", linha: IDENTIDADE.cores.destaque });
    g.fillStyle = "#fff";
    g.font = "800 46px 'Bricolage Grotesque', sans-serif";
    g.fillText("Andares", 130, 86);
    [...ANDARES].reverse().forEach((a, i) => {
      const y = 140 + i * 108;
      const atual = a.codigo === andar.codigo;
      g.fillStyle = atual ? "#24406f" : "#152a4d";
      g.beginPath();
      g.roundRect(20, y, w - 40, 96, 14);
      g.fill();
      g.fillStyle = a.detalhe;
      g.beginPath();
      g.roundRect(30, y + 14, 18, 68, 8);
      g.fill();
      g.fillStyle = "#fff";
      g.font = "800 30px 'Bricolage Grotesque', sans-serif";
      g.fillText(a.nome + (atual ? "  • você está aqui" : ""), 64, y + 40);
      g.fillStyle = "#9fb3d6";
      g.font = "400 24px 'Atkinson Hyperlegible', sans-serif";
      g.fillText(a.salas.map((x) => x.area.replace("Otorrinolaringologia", "Otorrino").replace("Ginecologia e Obstetrícia", "GO")).join(" · "), 64, y + 76);
    });
  });
  const totem = new THREE.Group();
  const corpoTotem = new THREE.Mesh(new RoundedBoxGeometry(1.0, 2.1, 0.22, 3, 0.08), material("#e9ecf0"));
  corpoTotem.position.y = 1.05;
  corpoTotem.castShadow = true;
  const telaTotem = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.52), new THREE.MeshBasicMaterial({ map: texTotem }));
  telaTotem.position.set(0, 1.18, 0.115);
  totem.add(corpoTotem, telaTotem);
  const xTotem = terreo ? 3.6 : 1.9;
  totem.position.set(xTotem, 0, zSalas1 + 1.4);
  totem.rotation.y = -0.35;
  interior.add(totem);
  addColisor(xTotem, zSalas1 + 1.4, 1.0, 0.5);

  // emblema no chão
  const texEmblema = textura(512, 512, (g, w, h) => {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = IDENTIDADE.cores.destaque;
    g.lineWidth = 14;
    g.stroke();
    desenharSimbolo(g, w / 2, h / 2, 300);
  });
  const emblema = new THREE.Mesh(new THREE.CircleGeometry(1.3, 48), new THREE.MeshLambertMaterial({ map: texEmblema }));
  emblema.rotation.x = -Math.PI / 2;
  emblema.position.set(0, 0.008, zRec + 0.6);
  emblema.receiveShadow = true;
  interior.add(emblema);
  emblema.visible = terreo;
  // portas de vidro da entrada
  const vidro = new THREE.Mesh(
    new THREE.BoxGeometry(3, 2.4, 0.06),
    new THREE.MeshLambertMaterial({ color: "#bfe2f5", transparent: true, opacity: 0.45 })
  );
  vidro.position.set(0, 1.2, zMax);
  if (terreo) interior.add(vidro);

  // ---------- Exterior (só na abertura) ----------
  const exterior = new THREE.Group();
  cena.add(exterior);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), material("#9fc98a"));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.02;
  chao.receiveShadow = true;
  exterior.add(chao);
  const calcada = new THREE.Mesh(new THREE.PlaneGeometry(xMax - xMin + 8, zMax - zMin + 12), material("#e4ddcf"));
  calcada.rotation.x = -Math.PI / 2;
  calcada.position.set(0, -0.01, (zMin + zMax) / 2 + 2);
  calcada.receiveShadow = true;
  exterior.add(calcada);

  const alturaPredio = ANDARES.length * 3.2 + 1;
  const larguraP = xMax - xMin + 0.6;
  const profP = zMax - zMin + 0.6;
  const zCentro = (zMin + zMax) / 2;
  const texJanelas = (colunas) =>
    textura(1024, 1024, (g, w, h) => {
      // pele de vidro com lajes brancas e brises verticais
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#5f9fcf");
      grad.addColorStop(0.5, "#8cc4e8");
      grad.addColorStop(1, "#4f8cbd");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      const andares = ANDARES.length;
      const ah = h / andares;
      g.fillStyle = "rgba(255,255,255,.18)";
      for (let k = 0; k < 6; k++) g.fillRect(k * 190 - 40, 0, 50, h);
      g.fillStyle = "#f4f6f8";
      for (let a = 0; a <= andares; a++) g.fillRect(0, a * ah - 10, w, 22);
      for (let c = 0; c <= colunas; c++) g.fillRect((c * w) / colunas - 4, 0, 8, h);
      g.fillStyle = IDENTIDADE.cores.principal;
      g.fillRect(0, h - 26, w, 8);
    });
  const matLateral = new THREE.MeshLambertMaterial({ map: texJanelas(Math.round(profP / 2.2)) });
  const matFrente = new THREE.MeshLambertMaterial({ map: texJanelas(10) });
  const matTopo = material("#dfe3e8");
  const casca = new THREE.Mesh(new THREE.BoxGeometry(larguraP, alturaPredio, profP), [
    matLateral,
    matLateral,
    matTopo,
    matTopo,
    matFrente,
    matFrente,
  ]);
  casca.position.set(0, alturaPredio / 2, zCentro);
  casca.castShadow = true;
  exterior.add(casca);
  // heliponto no telhado
  const texHeli = textura(256, 256, (g, w, h) => {
    g.fillStyle = "#3b4350";
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = IDENTIDADE.cores.destaque;
    g.lineWidth = 10;
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 18, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#fff";
    g.font = "800 140px 'Bricolage Grotesque', sans-serif";
    g.textAlign = "center";
    g.fillText("H", w / 2, h / 2 + 50);
  });
  const heli = new THREE.Mesh(new THREE.CircleGeometry(5, 40), new THREE.MeshLambertMaterial({ map: texHeli }));
  heli.rotation.x = -Math.PI / 2;
  heli.position.set(0, alturaPredio + 0.02, zCentro - 3);
  exterior.add(heli);
  // fachada: marquise, letreiro e símbolo
  const zFrente = zCentro + profP / 2;
  const marquise = new THREE.Mesh(new RoundedBoxGeometry(9, 0.35, 3.2, 2, 0.12), material(IDENTIDADE.cores.principal));
  marquise.position.set(0, 3.1, zFrente + 1.5);
  marquise.castShadow = true;
  const colunas = [-4, 4].map((x) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.0, 16), material("#f2ebe0"));
    c.position.set(x, 1.5, zFrente + 2.8);
    c.castShadow = true;
    return c;
  });
  const entradaVidro = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6), material("#8cc3e6"));
  entradaVidro.position.set(0, 1.3, zFrente + 0.02);
  const texLetreiro = textura(1024, 256, (g, w, h) => {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.roundRect(0, 0, w, h, 40);
    g.fill();
    g.strokeStyle = IDENTIDADE.cores.destaque;
    g.lineWidth = 12;
    g.stroke();
    desenharSimbolo(g, 130, h / 2, 170);
    g.fillStyle = IDENTIDADE.cores.texto;
    g.font = "800 76px 'Bricolage Grotesque', sans-serif";
    g.fillText("Hospital-Escola", 250, 118);
    g.fillStyle = IDENTIDADE.cores.principal;
    g.fillText("MedConduta", 250, 200);
  });
  const letreiro = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: texLetreiro, transparent: true }));
  letreiro.position.set(0, 5.2, zFrente + 0.05);
  exterior.add(marquise, ...colunas, entradaVidro, letreiro);
  // árvores
  if (direto) exterior.visible = false;
  const posArvores = [
    [-15, 10], [15, 12], [-16, -6], [16, -4], [-9, 20], [9, 21], [-17, 2], [17, 5],
  ];
  for (const [x, z] of posArvores) {
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.6, 10), material("#8a5a3b"));
    tronco.position.set(x, 0.8, z);
    const copa = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), material("#5c9e4e"));
    copa.position.set(x, 2.6, z);
    copa.scale.y = 1.15;
    tronco.castShadow = copa.castShadow = true;
    exterior.add(tronco, copa);
  }

  // ---------- Personagem ----------
  let jogador = criarPessoa(aparencia(salvo?.visual));
  cena.add(jogador.grupo);
  function liberar(objeto) {
    objeto.traverse((o) => {
      if (o.geometry && !o.geometry.userData.compartilhada) o.geometry.dispose();
    });
  }
  function definirVisual(visual) {
    cena.remove(jogador.grupo);
    liberar(jogador.grupo);
    jogador = criarPessoa(aparencia(visual));
    cena.add(jogador.grupo);
  }
  const pos = new THREE.Vector2(0, zMax - 1.6);
  let rot = Math.PI; // de costas para a câmera, olhando para o elevador
  const naPortaDoElevador = chegada === "elevador" || (!terreo && !Number.isFinite(salvo?.x));
  if (naPortaDoElevador) {
    pos.set(0, zMin + 1.7);
    rot = 0;
  } else if (salvo && Number.isFinite(salvo.x) && Number.isFinite(salvo.z)) {
    pos.set(
      THREE.MathUtils.clamp(salvo.x, xMin + 0.5, xMax - 0.5),
      THREE.MathUtils.clamp(salvo.z, zMin + 0.5, zMax - 0.5)
    );
    if (Number.isFinite(salvo.rot)) rot = salvo.rot;
  }

  // ---------- Colisão ----------
  const R = M.raioPessoa;
  function resolverColisao(p) {
    for (let it = 0; it < 3; it++) {
      for (const c of colisores) {
        const qx = THREE.MathUtils.clamp(p.x, c.minX, c.maxX);
        const qz = THREE.MathUtils.clamp(p.y, c.minZ, c.maxZ);
        const dx = p.x - qx;
        const dz = p.y - qz;
        const d2 = dx * dx + dz * dz;
        if (d2 < R * R) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            p.x += (dx / d) * (R - d);
            p.y += (dz / d) * (R - d);
          } else {
            // centro dentro da caixa: empurra pelo lado mais próximo
            const opcoes = [
              [c.minX - R - p.x, 0],
              [c.maxX + R - p.x, 0],
              [0, c.minZ - R - p.y],
              [0, c.maxZ + R - p.y],
            ].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
            p.x += opcoes[0][0];
            p.y += opcoes[0][1];
          }
        }
      }
    }
  }
  resolverColisao(pos);

  // ---------- Caminho por toque (grade + A*) ----------
  const CEL = 0.25;
  const gx0 = xMin;
  const gz0 = zMin;
  const GW = Math.ceil((xMax - xMin) / CEL);
  const GH = Math.ceil((zMax - zMin) / CEL);
  const bloqueado = new Uint8Array(GW * GH);
  const folga = R + 0.04;
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = gx0 + (i + 0.5) * CEL;
      const z = gz0 + (j + 0.5) * CEL;
      let b = x < xMin + folga || x > xMax - folga || z < zMin + folga || z > zMax - folga;
      if (!b)
        for (const c of colisores)
          if (x > c.minX - folga && x < c.maxX + folga && z > c.minZ - folga && z < c.maxZ + folga) {
            b = true;
            break;
          }
      bloqueado[j * GW + i] = b ? 1 : 0;
    }
  const celula = (x, z) => [Math.floor((x - gx0) / CEL), Math.floor((z - gz0) / CEL)];
  const livre = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH && !bloqueado[j * GW + i];
  function celulaLivreMaisProxima(i, j) {
    if (livre(i, j)) return [i, j];
    for (let r = 1; r < 24; r++)
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++)
          if ((Math.abs(di) === r || Math.abs(dj) === r) && livre(i + di, j + dj)) return [i + di, j + dj];
    return null;
  }
  function visivel(ax, az, bx, bz) {
    const dist = Math.hypot(bx - ax, bz - az);
    const passos = Math.ceil(dist / (CEL * 0.5));
    for (let k = 0; k <= passos; k++) {
      const [i, j] = celula(ax + ((bx - ax) * k) / passos, az + ((bz - az) * k) / passos);
      if (!livre(i, j)) return false;
    }
    return true;
  }
  function acharCaminho(ox, oz, dx, dz) {
    let ini = celulaLivreMaisProxima(...celula(ox, oz));
    const fim = celulaLivreMaisProxima(...celula(dx, dz));
    if (!ini || !fim) return null;
    const idx = (i, j) => j * GW + i;
    const g = new Float32Array(GW * GH).fill(Infinity);
    const veio = new Int32Array(GW * GH).fill(-1);
    const fechado = new Uint8Array(GW * GH);
    const heap = [];
    const push = (n, f) => {
      heap.push([f, n]);
      let k = heap.length - 1;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]];
        k = p;
      }
    };
    const pop = () => {
      const topo = heap[0];
      const ult = heap.pop();
      if (heap.length) {
        heap[0] = ult;
        let k = 0;
        for (;;) {
          const l = 2 * k + 1;
          const r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return topo[1];
    };
    const hcost = (i, j) => Math.hypot(i - fim[0], j - fim[1]);
    const s = idx(...ini);
    g[s] = 0;
    push(s, hcost(...ini));
    const alvo = idx(...fim);
    const viz = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let achou = false;
    while (heap.length) {
      const n = pop();
      if (fechado[n]) continue;
      fechado[n] = 1;
      if (n === alvo) {
        achou = true;
        break;
      }
      const i = n % GW;
      const j = (n / GW) | 0;
      for (const [di, dj, custo] of viz) {
        const ni = i + di;
        const nj = j + dj;
        if (!livre(ni, nj)) continue;
        if (di && dj && (!livre(i + di, j) || !livre(i, j + dj))) continue;
        const m = idx(ni, nj);
        const ng = g[n] + custo;
        if (ng < g[m]) {
          g[m] = ng;
          veio[m] = n;
          push(m, ng + hcost(ni, nj));
        }
      }
    }
    if (!achou) return null;
    const pontos = [];
    for (let n = alvo; n !== -1; n = veio[n]) pontos.push([gx0 + ((n % GW) + 0.5) * CEL, gz0 + (((n / GW) | 0) + 0.5) * CEL]);
    pontos.reverse();
    // suaviza: pula pontos com linha de visão livre
    const suave = [];
    let atual = [ox, oz];
    let k = 0;
    while (k < pontos.length) {
      let melhor = k;
      for (let m = pontos.length - 1; m > k; m--)
        if (visivel(atual[0], atual[1], pontos[m][0], pontos[m][1])) {
          melhor = m;
          break;
        }
      suave.push(pontos[melhor]);
      atual = pontos[melhor];
      k = melhor + 1;
    }
    return suave;
  }

  // marcador do toque
  const marcador = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.32, 32),
    new THREE.MeshBasicMaterial({ color: IDENTIDADE.cores.destaque, transparent: true, opacity: 0 })
  );
  marcador.rotation.x = -Math.PI / 2;
  marcador.position.y = 0.02;
  cena.add(marcador);

  // ---------- Pessoas circulando ----------
  const pontos = [
    [0, zMax - 2.5], [-4.5, zRec + 1.2], [5.5, zRec - 0.6], [0, zSalas1 - 1], [0, (zSalas0 + zSalas1) / 2],
    [0, zSalas0 + 1], [-4, zMin + 1.6], [4, zMin + 1.6], [0, zMin + 1.4],
    ...salas.flatMap((s) => [[s.porta.x, s.porta.z], [s.cx, s.cz + 1.2], [s.cx + s.lado * 1.2, s.cz - 1.5]]),
  ];
  // ---------- Equipe de cada sala, cenas e a mentora ----------
  const equipe = []; // {codigo, nome, profissao, papel, sala, p, pos, rot, rotBase}
  function bloquear(x, z, r) {
    const [i0, j0] = celula(x - r, z - r);
    const [i1, j1] = celula(x + r, z + r);
    for (let j = Math.max(0, j0); j <= Math.min(GH - 1, j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) bloqueado[j * GW + i] = 1;
  }
  /** Ponto do referencial canônico da sala (porta em x = -4) para o mundo. */
  function mundo(sala, x, z, r = 0) {
    return sala.lado === 1 ? [sala.cx + x, sala.cz + z, r] : [sala.cx - x, sala.cz - z, r + Math.PI];
  }
  function posLivre(x, z) {
    const c = celulaLivreMaisProxima(...celula(x, z));
    return c ? [gx0 + (c[0] + 0.5) * CEL, gz0 + (c[1] + 0.5) * CEL] : [x, z];
  }
  function colocar(dados, x, z, r, extra = {}) {
    const p = criarPessoa(dados.visual);
    const [lx, lz] = extra.exato ? [x, z] : posLivre(x, z);
    p.grupo.position.set(lx, extra.y || 0, lz);
    p.grupo.rotation.y = r;
    cena.add(p.grupo);
    const pessoa = { ...dados, p, pos: new THREE.Vector2(lx, lz), rot: r, rotBase: r, ...extra };
    if (!extra.deitado) {
      bloquear(lx, lz, 0.3);
      addColisor(lx, lz, 0.42, 0.42);
    }
    return pessoa;
  }
  // posições das cenas, no referencial canônico: [x, z, rot]
  const CENAS = {
    rcp: { paciente: [1.9, -2.2, 0.75], colega: [1.9, -1.35, Math.PI], gesto: "compressao" },
    cirurgia: { paciente: [0.9, 0, 0.88], colega: [0.9, 0.8, Math.PI], colega2: [0.9, -0.8, 0], gesto: "apontar" },
    parto: { paciente: [1.3, 0, 0.78], colega: [0.05, 0.45, Math.PI / 2], gesto: "sim" },
    vacina: { crianca: [1.75, 0.6, Math.PI / 2], colega: [2.85, 0.6, -Math.PI / 2], gesto: "acenar" },
  };
  for (const sala of salas) {
    const cena0 = CENAS[sala.cena];
    const [rx, rz, rr] = mundo(sala, -2.2, -1.5, -Math.PI / 2 + 0.5);
    equipe.push(colocar({ ...sala.responsavel, codigo: `${sala.codigo}:responsavel`, papel: "responsavel", sala: sala.codigo }, rx, rz, rr));
    sala.colegas.forEach((c, i) => {
      let alvo = i === 0 ? [-2.0, 2.0, -Math.PI / 2 - 0.4] : [0.2, 2.9, -Math.PI / 2];
      let cenaPessoa = null;
      if (cena0 && i === 0 && cena0.colega) alvo = cena0.colega;
      if (cena0 && i === 1 && cena0.colega2) alvo = cena0.colega2;
      if (cena0 && alvo === cena0.colega) cenaPessoa = cena0.gesto;
      const [x, z, r] = mundo(sala, ...alvo);
      const pessoa = colocar({ ...c, codigo: `${sala.codigo}:colega${i}`, papel: "colega", sala: sala.codigo }, x, z, r, { exato: Boolean(cenaPessoa) });
      if (cenaPessoa) {
        pessoa.cena = cenaPessoa;
        pessoa.p.fazerGesto(cenaPessoa, Infinity);
      }
      equipe.push(pessoa);
    });
    // figurante da cena: paciente deitado ou criança
    if (cena0?.paciente) {
      const [x, z] = mundo(sala, cena0.paciente[0], cena0.paciente[1]);
      const pac = criarPessoa({ pele: "#c98e66", cabelo: "#4a2e1c", roupa: "#cfe6f5", calca: "#cfe6f5", jaleco: false, estiloCabelo: "curto" });
      pac.grupo.position.set(x, cena0.paciente[2], z);
      // deitado de costas, cabeça para +x do referencial da sala
      pac.grupo.rotation.y = sala.lado === 1 ? -Math.PI / 2 : Math.PI / 2;
      pac.grupo.children[0].rotation.x = -Math.PI / 2;
      pac.grupo.children[0].position.set(0, 0.14, 0.85);
      cena.add(pac.grupo);
    }
    if (cena0?.crianca) {
      const [x, z, r] = mundo(sala, ...cena0.crianca);
      const cri = criarPessoa({ pele: "#e0b08c", cabelo: "#1d1410", estiloCabelo: "curto", roupa: "#f2c230", calca: "#2f6fe0", jaleco: false, altura: 0.62, corpo: 0.85 });
      cri.grupo.position.set(x, 0, z);
      cri.grupo.rotation.y = r;
      cena.add(cri.grupo);
      equipe.push({ codigo: `${sala.codigo}:crianca`, figurante: true, p: cri, pos: new THREE.Vector2(x, z), rot: r, rotBase: r });
    }
  }
  // mentora ao lado do elevador, em todos os andares
  const mentora = colocar({ ...MENTORA, codigo: "mentora", papel: "mentora", sala: null }, 2.0, zMin + 1.25, -0.5);
  equipe.push(mentora);
  const conversaveis = () => equipe.filter((e) => !e.figurante);

  function animarEquipe(dt) {
    for (const e of equipe) {
      if (e.figurante) {
        e.p.animar(dt, 0);
        continue;
      }
      const d = e.pos.distanceTo(pos);
      let alvo = e.rotBase;
      if (fase === "jogo" && d < 2.6 && !e.cena) {
        alvo = Math.atan2(pos.x - e.pos.x, pos.y - e.pos.y);
        if (!e.cumprimentou) {
          e.cumprimentou = true;
          e.p.fazerGesto("acenar", 1.4);
        }
      } else if (d > 5) e.cumprimentou = false;
      if (e.cena && fase === "jogo" && d < 2.6) {
        // quem está na cena só vira a cabeça
        const ang = Math.atan2(pos.x - e.pos.x, pos.y - e.pos.y) - e.rot;
        e.p.olhar(Math.atan2(Math.sin(ang), Math.cos(ang)));
      } else if (e.cena) e.p.olhar(0);
      const dif = Math.atan2(Math.sin(alvo - e.rot), Math.cos(alvo - e.rot));
      e.rot += dif * Math.min(1, dt * 5);
      e.p.grupo.rotation.y = e.rot;
      e.p.animar(dt, 0);
    }
  }

  // quem está perto (para o botão "Conversar") e conversa ao tocar numa pessoa
  let pertoAtual = null;
  let conversaPendente = null;
  function maisPerto() {
    let melhor = null;
    let dm = 1.9;
    for (const e of conversaveis()) {
      const d = e.pos.distanceTo(pos);
      if (d < dm) {
        dm = d;
        melhor = e;
      }
    }
    return melhor;
  }
  function publico(e) {
    return e && { codigo: e.codigo, nome: e.nome, profissao: e.profissao, papel: e.papel, sala: e.sala, falas: e.falas, visual: e.visual };
  }
  function irConversar(e) {
    const ang = Math.atan2(pos.x - e.pos.x, pos.y - e.pos.y);
    const ok = irPara(e.pos.x + Math.sin(ang) * 0.95, e.pos.y + Math.cos(ang) * 0.95);
    conversaPendente = e;
    if (!ok || e.pos.distanceTo(pos) < 1.3) {
      conversaPendente = null;
      caminho = null;
      aoConversar?.(publico(e));
    }
  }

  // elevador: entrar na frente da porta abre o painel de andares
  let noElevador = naPortaDoElevador;
  function verificarElevador() {
    const dentro = Math.abs(pos.x) < 1.15 && pos.y < zMin + 1.05;
    if (dentro && !noElevador) {
      noElevador = true;
      caminho = null;
      aoElevador?.();
    } else if (!dentro && pos.y > zMin + 1.4) noElevador = false;
  }

  const figurantes = FIGURANTES.slice(0, leve ? 2 : 4).map((visual, i) => {
    const p = criarPessoa(visual);
    const [x, z] = pontos[(i * 5 + 3) % pontos.length];
    const c = celulaLivreMaisProxima(...celula(x, z));
    const f = {
      p,
      pos: new THREE.Vector2(gx0 + (c[0] + 0.5) * CEL, gz0 + (c[1] + 0.5) * CEL),
      rot: Math.random() * Math.PI * 2,
      caminho: null,
      espera: 1 + Math.random() * 3,
      vel: 1.05 + Math.random() * 0.4,
    };
    cena.add(p.grupo);
    return f;
  });
  function moverFigurantes(dt) {
    for (const f of figurantes) {
      let v = 0;
      const pertoJogador = fase === "jogo" && f.pos.distanceTo(pos) < 1.1;
      if (pertoJogador) {
        // para e olha para mim
        const alvo = Math.atan2(pos.x - f.pos.x, pos.y - f.pos.y);
        let dif = Math.atan2(Math.sin(alvo - f.rot), Math.cos(alvo - f.rot));
        f.rot += dif * Math.min(1, dt * 6);
      } else if (f.caminho && f.caminho.length) {
        const [wx, wz] = f.caminho[0];
        const dx = wx - f.pos.x;
        const dz = wz - f.pos.y;
        const d = Math.hypot(dx, dz);
        if (d < 0.1) f.caminho.shift();
        else {
          const passo = Math.min(d, f.vel * dt);
          f.pos.x += (dx / d) * passo;
          f.pos.y += (dz / d) * passo;
          v = 0.45;
          const alvo = Math.atan2(dx, dz);
          let dif = Math.atan2(Math.sin(alvo - f.rot), Math.cos(alvo - f.rot));
          f.rot += dif * Math.min(1, dt * 8);
        }
        if (!f.caminho.length) {
          f.caminho = null;
          f.espera = 2 + Math.random() * 5;
        }
      } else if ((f.espera -= dt) <= 0) {
        const [x, z] = pontos[Math.floor(Math.random() * pontos.length)];
        f.caminho = acharCaminho(f.pos.x, f.pos.y, x + (Math.random() - 0.5), z + (Math.random() - 0.5));
        if (!f.caminho) f.espera = 1;
      }
      f.p.grupo.position.set(f.pos.x, 0, f.pos.y);
      f.p.grupo.rotation.y = f.rot;
      f.p.animar(dt, v);
    }
  }

  // ---------- Entrada (teclado, controle na tela, toque) ----------
  const teclas = new Set();
  const joy = new THREE.Vector2();
  let caminho = null;
  const mapaTeclas = {
    ArrowUp: "c", KeyW: "c", ArrowDown: "b", KeyS: "b", ArrowLeft: "e", KeyA: "e", ArrowRight: "d", KeyD: "d",
  };
  function teclaDown(e) {
    const k = mapaTeclas[e.code];
    if (!k || fase !== "jogo") return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    teclas.add(k);
    caminho = null;
    e.preventDefault();
  }
  function teclaUp(e) {
    const k = mapaTeclas[e.code];
    if (k) teclas.delete(k);
  }
  window.addEventListener("keydown", teclaDown);
  window.addEventListener("keyup", teclaUp);
  window.addEventListener("blur", () => teclas.clear());

  const raycaster = new THREE.Raycaster();
  const planoChao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let toque = null;
  function pointerDown(e) {
    toque = { x: e.clientX, y: e.clientY, t: performance.now() };
  }
  function pointerUp(e) {
    if (!toque || fase !== "jogo" || pausado) return;
    const mov = Math.hypot(e.clientX - toque.x, e.clientY - toque.y);
    const dt = performance.now() - toque.t;
    toque = null;
    if (mov > 14 || dt > 600) return;
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const alvos = conversaveis();
    const hits = raycaster.intersectObjects(alvos.map((e) => e.p.grupo), true);
    if (hits.length) {
      let o = hits[0].object;
      const e = alvos.find((x) => {
        let n = o;
        while (n) {
          if (n === x.p.grupo) return true;
          n = n.parent;
        }
        return false;
      });
      if (e) {
        irConversar(e);
        return;
      }
    }
    const ponto = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(planoChao, ponto)) return;
    irPara(ponto.x, ponto.z);
  }
  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointerup", pointerUp);

  function irPara(x, z) {
    conversaPendente = null;
    const c = acharCaminho(pos.x, pos.y, x, z);
    if (!c || !c.length) return false;
    caminho = c;
    const ult = c[c.length - 1];
    marcador.position.x = ult[0];
    marcador.position.z = ult[1];
    marcador.material.opacity = 1;
    marcador.scale.setScalar(1);
    return true;
  }

  // ---------- Câmera e fases ----------
  let fase = direto ? "jogo" : "abertura"; // abertura | transicao | jogo
  let editando = false;
  let pausado = false; // painel aberto por cima: não anda
  let anguloAbertura = 0.35;
  let transicao = null;
  const alvoCam = new THREE.Vector3();
  const posCam = new THREE.Vector3();

  let emPe = false;
  function camAbertura(dt) {
    anguloAbertura += dt * 0.12;
    const raio = emPe ? Math.max(58, profP * 1.45) : Math.max(38, profP * 1.05);
    posCam.set(Math.sin(anguloAbertura) * raio, emPe ? 20 : 15, zCentro + Math.cos(anguloAbertura) * raio);
    // no celular em pé o prédio fica na metade de cima, acima do botão Entrar
    alvoCam.set(0, emPe ? -5 : 2, zCentro);
  }
  const foco = new THREE.Vector2();
  function camJogo(destPos, destAlvo, sala) {
    // dentro de uma sala, a câmera puxa para o meio dela para mostrar a sala toda
    foco.set(pos.x, pos.y);
    if (sala) foco.lerp(new THREE.Vector2(sala.cx, sala.cz), emPe ? 0.8 : 0.55);
    const off = emPe ? CAM_EM_PE : CAM_DEITADO;
    destAlvo.set(foco.x, 0.9, foco.y - 1.2);
    destPos.set(foco.x + off.x, off.y, foco.y + off.z);
  }

  function mostrarExterior(sim) {
    exterior.visible = sim;
  }

  function entrar() {
    if (fase !== "abertura") return;
    fase = "transicao";
    mostrarExterior(false);
    const pIni = camera.position.clone();
    const aIni = alvoCam.clone();
    transicao = { t: 0, pIni, aIni };
  }

  // ---------- Salas: teto que some e aviso de entrada ----------
  let salaAtual = undefined;
  function salaEm(x, z) {
    return salas.find((s) => x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) || null;
  }

  // ---------- Salvar posição ----------
  let ultimoSalvo = 0;
  function salvar(agora) {
    if (fase !== "jogo") return;
    if (agora - ultimoSalvo < 800) return;
    ultimoSalvo = agora;
    aoSalvar?.({ andar: andar.codigo, x: +pos.x.toFixed(2), z: +pos.y.toFixed(2), rot: +rot.toFixed(2) });
  }

  // ---------- Tamanho ----------
  function ajustarTamanho() {
    const w = canvas.clientWidth || canvas.parentElement?.clientWidth || 1;
    const h = canvas.clientHeight || canvas.parentElement?.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // tela em pé (celular): afasta a câmera para caber a largura do corredor
    emPe = w / h < 0.8;
    camera.fov = emPe ? 58 : 50;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(ajustarTamanho);
  ro.observe(canvas);
  ajustarTamanho();

  // ---------- Laço ----------
  let ultimoQuadro = performance.now();
  let raf = 0;
  let destruido = false;
  const tmpP = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  camAbertura(0);
  camera.position.copy(posCam);
  camera.lookAt(alvoCam);
  if (direto) {
    camJogo(posCam, alvoCam, null);
    camera.position.copy(posCam);
    camera.lookAt(alvoCam);
  }

  function passo() {
    if (destruido) return;
    if (!canvas.isConnected) {
      destruir();
      return;
    }
    raf = requestAnimationFrame(passo);
    const agora = performance.now();
    const dt = Math.min((agora - ultimoQuadro) / 1000, 0.05);
    ultimoQuadro = agora;

    let vel = 0;
    if (fase === "abertura") {
      camAbertura(dt);
      camera.position.copy(posCam);
      camera.lookAt(alvoCam);
    } else {
      // movimento
      const dir = new THREE.Vector2(
        (teclas.has("d") ? 1 : 0) - (teclas.has("e") ? 1 : 0) + joy.x,
        (teclas.has("b") ? 1 : 0) - (teclas.has("c") ? 1 : 0) + joy.y
      );
      let intensidade = Math.min(1, dir.length());
      if (intensidade > 0.08) {
        caminho = null;
        dir.normalize();
      } else if (caminho && caminho.length) {
        const [wx, wz] = caminho[0];
        dir.set(wx - pos.x, wz - pos.y);
        const dist = dir.length();
        if (dist < 0.12) {
          caminho.shift();
          if (!caminho.length) caminho = null;
          dir.set(0, 0);
          intensidade = 0;
        } else {
          dir.divideScalar(dist);
          intensidade = Math.min(1, dist / 0.35 + 0.35);
        }
      } else {
        intensidade = 0;
      }
      if (editando || pausado) intensidade = 0;
      if (intensidade > 0 && fase === "jogo") {
        const antes = pos.clone();
        pos.x += dir.x * VELOCIDADE * intensidade * dt;
        pos.y += dir.y * VELOCIDADE * intensidade * dt;
        resolverColisao(pos);
        vel = pos.distanceTo(antes) / dt / VELOCIDADE;
        const alvoRot = Math.atan2(dir.x, dir.y);
        let dif = alvoRot - rot;
        dif = Math.atan2(Math.sin(dif), Math.cos(dif));
        rot += dif * Math.min(1, dt * 12);
        if (caminho && vel < 0.05 && pos.distanceTo(antes) < 1e-4) caminho = null; // travou
      }

      camJogo(tmpP, tmpA, fase === "jogo" ? salaEm(pos.x, pos.y) : null);
      if (editando && fase === "jogo") {
        // retrato do personagem, de frente, para o editor
        // no celular o painel cobre a metade de baixo: o personagem fica no alto da tela
        tmpA.set(pos.x, emPe ? -0.8 : 1.0, pos.y);
        tmpP.set(pos.x + (emPe ? 0 : -0.9), emPe ? 1.3 : 1.6, pos.y + (emPe ? 6.2 : 3.4));
        rot += Math.atan2(Math.sin(0 - rot), Math.cos(0 - rot)) * Math.min(1, dt * 4);
      }
      if (fase === "transicao") {
        transicao.t = Math.min(1, transicao.t + dt / 1.8);
        const k = transicao.t < 0.5 ? 4 * transicao.t ** 3 : 1 - (-2 * transicao.t + 2) ** 3 / 2;
        camera.position.lerpVectors(transicao.pIni, tmpP, k);
        alvoCam.lerpVectors(transicao.aIni, tmpA, k);
        camera.lookAt(alvoCam);
        if (transicao.t >= 1) {
          fase = "jogo";
          salaAtual = undefined;
        }
      } else {
        const s = 1 - Math.exp(-dt * 6);
        camera.position.lerp(tmpP, s);
        alvoCam.lerp(tmpA, s);
        camera.lookAt(alvoCam);
      }

      // sala atual
      const s = salaEm(pos.x, pos.y);
      if (fase === "jogo" && s !== salaAtual) {
        salaAtual = s;
        aoEntrarSala?.(s);
      }
      for (const sala of salas) {
        const alvoOp = sala === s ? 0 : 1;
        sala.teto.material.opacity += (alvoOp - sala.teto.material.opacity) * Math.min(1, dt * 8);
        sala.teto.visible = sala.teto.material.opacity > 0.02;
        sala.teto.material.depthWrite = sala.teto.material.opacity > 0.98;
      }
      // paredes entre a câmera e o personagem ficam transparentes
      for (const p of paredesFrente) {
        const frente = p.z > pos.y && p.z - pos.y < 4.2 && pos.x > p.minX - 1.2 && pos.x < p.maxX + 1.2;
        const alvoOp = frente ? (editando ? 0 : 0.18) : 1;
        p.opac += (alvoOp - p.opac) * Math.min(1, dt * 8);
        p.malha.material.opacity = p.opac;
        p.malha.visible = p.opac > 0.02;
        p.malha.material.depthWrite = p.opac > 0.98;
      }
      salvar(agora);
    }

    moverFigurantes(dt);
    animarEquipe(dt);
    if (fase === "jogo" && !editando && !pausado) {
      verificarElevador();
      const perto = maisPerto();
      if (perto !== pertoAtual) {
        pertoAtual = perto;
        aoPerto?.(publico(perto));
      }
      if (conversaPendente && conversaPendente.pos.distanceTo(pos) < 1.3) {
        const e = conversaPendente;
        conversaPendente = null;
        caminho = null;
        rot = Math.atan2(e.pos.x - pos.x, e.pos.y - pos.y);
        aoConversar?.(publico(e));
      }
    }
    jogador.grupo.position.set(pos.x, 0, pos.y);
    jogador.grupo.rotation.y = rot;
    jogador.animar(dt, vel);

    if (marcador.material.opacity > 0) {
      marcador.material.opacity = Math.max(0, marcador.material.opacity - dt * 0.9);
      marcador.scale.setScalar(1 + (1 - marcador.material.opacity) * 0.6);
    }

    // sombra acompanha o personagem
    sol.target.position.set(pos.x, 0, pos.y - 2);
    sol.position.set(pos.x + 4, 20, pos.y + 5);
    if (fase === "abertura") {
      sol.target.position.set(0, 0, zCentro);
      sol.position.set(14, 26, zCentro + 16);
    }

    renderer.render(cena, camera);
  }
  raf = requestAnimationFrame(passo);

  // manterRenderizador: troca de andar; libera a cena mas guarda o contexto WebGL para o próximo andar
  function destruir({ manterRenderizador = false } = {}) {
    if (destruido) return;
    destruido = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("keydown", teclaDown);
    window.removeEventListener("keyup", teclaUp);
    canvas.removeEventListener("pointerdown", pointerDown);
    canvas.removeEventListener("pointerup", pointerUp);
    cena.traverse((o) => {
      if (o.geometry && !o.geometry.userData?.compartilhada) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    });
    if (manterRenderizador) {
      renderer.renderLists.dispose();
      return renderer;
    }
    renderer.dispose();
    renderer.forceContextLoss?.();
    return null;
  }

  return {
    entrar,
    destruir,
    irPara,
    irParaSala(codigo) {
      const s = salas.find((x) => x.codigo === codigo);
      if (s) irPara(s.cx, s.cz);
    },
    definirVisual,
    andar: andar.codigo,
    conversarCom(codigo) {
      const e = conversaveis().find((x) => x.codigo === codigo);
      if (e) irConversar(e);
    },
    /** Reação de uma pessoa (ou de todas da sala) ao acerto, erro ou festa. */
    reagir(codigoOuSala, tipo) {
      const gesto = { acerto: "sim", erro: "nao", festa: "festa" }[tipo] || tipo;
      for (const e of conversaveis()) {
        if (e.cena) continue;
        if (e.codigo === codigoOuSala || e.sala === codigoOuSala) e.p.fazerGesto(gesto, gesto === "festa" ? 2.2 : 1.3);
      }
      if (tipo === "festa") jogador.fazerGesto("festa", 2.2);
    },
    get perto() {
      return publico(pertoAtual);
    },
    pausar(sim) {
      pausado = Boolean(sim);
      if (pausado) {
        caminho = null;
        teclas.clear();
        joy.set(0, 0);
      }
    },
    editar(sim) {
      editando = Boolean(sim);
      caminho = null;
    },
    definirJoystick(x, y) {
      joy.set(x, y);
      if (joy.lengthSq() > 0.01) caminho = null;
    },
    get fase() {
      return fase;
    },
    get salas() {
      return salas.map(({ codigo, area, local, cor }) => ({ codigo, area, local, cor }));
    },
    // usado nos testes automáticos
    _estado() {
      return {
        fase,
        x: pos.x,
        z: pos.y,
        sala: salaAtual?.codigo || null,
        editando,
        andar: andar.codigo,
        perto: pertoAtual?.codigo || null,
        equipe: conversaveis().map((e) => e.codigo),
        figurantes: figurantes.map((f) => [+f.pos.x.toFixed(2), +f.pos.y.toFixed(2)]),
      };
    },
  };
}
