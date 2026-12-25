// Entrada do pacote reduzido do three.js usado pelo Hospital 3D.
// Gera app/hospital/three.js com: node ferramentas/hospital3d/gerar-three.mjs
// (só o que o jogo usa, para a aba carregar rápido no celular).
export {
  BoxGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, CylinderGeometry,
  DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, Raycaster,
  RingGeometry, SRGBColorSpace, Scene, SphereGeometry, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
export { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
