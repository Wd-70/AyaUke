// 3D 하트 — three.js로 작은 WebGL 캔버스에 하트 하나를 그리고, 그 그림을 MV의 2D 캔버스에 옮겨 찍는다.
// 시각만으로 모양이 정해지므로(무작위·실제 시계 없음) 되감기·내보내기에서도 같은 그림이 나온다.
//   toon  — 만화풍: 세 단 명암 + 흰 반사광 + 검은 윤곽선(다른 평면 그림과 어울리게)
//   gloss — 광택: 투명 코팅·무지갯빛 반사(Y2K 젤리·에나멜 하트)
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type HeartStyle = 'toon' | 'gloss';

export interface HeartDraw {
  style: HeartStyle;
  /** 몸 색(#rrggbb) */
  color: string;
  /** 만화풍 그림자 색·윤곽선 색 */
  shade?: string;
  line?: string;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  /** 젤리처럼 눌림 — 가로·세로 배율(1 = 그대로) */
  sx?: number;
  sy?: number;
  /** 무지갯빛 반사 세기(광택만) */
  iridescence?: number;
  shadow?: { dx: number; dy: number; color: string; alpha?: number; blur?: number };
}

const RES = 512;
/** 캔버스 한 변이 담는 월드 폭 — 하트(폭 약 2)가 돌아도 잘리지 않게 */
const VIEW = 3.2;

/** 하트 윤곽(가운데 원점, y 위쪽) — samples.ts heartPath와 같은 곡선 */
function outline(): [number, number][] {
  const segs: [number, number][][] = [
    [[0, 0.95], [-1.25, 0.15], [-1.05, -0.95], [-0.5, -0.9]],
    [[-0.5, -0.9], [-0.15, -0.88], [0, -0.6], [0, -0.45]],
    [[0, -0.45], [0, -0.6], [0.15, -0.88], [0.5, -0.9]],
    [[0.5, -0.9], [1.05, -0.95], [1.25, 0.15], [0, 0.95]],
  ];
  const pts: [number, number][] = [];
  for (const [a, b, c, d] of segs) {
    for (let i = 0; i < 120; i++) {
      const u = i / 120;
      const k0 = (1 - u) ** 3;
      const k1 = 3 * u * (1 - u) ** 2;
      const k2 = 3 * u * u * (1 - u);
      const k3 = u ** 3;
      const x = k0 * a[0] + k1 * b[0] + k2 * c[0] + k3 * d[0];
      const y = k0 * a[1] + k1 * b[1] + k2 * c[1] + k3 * d[1];
      pts.push([x, -y]); // 캔버스(y 아래) → 3D(y 위)
    }
  }
  return pts;
}

/** 가운데에서 각도 φ 방향으로 윤곽까지 거리 — 하트는 가운데에서 모든 윤곽이 보이는(별 모양) 도형이라 가장 가까운 교점 하나 */
function radialTable(n: number): Float32Array {
  const poly = outline();
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let best = Infinity;
    for (let j = 0; j < poly.length; j++) {
      const [x1, y1] = poly[j];
      const [x2, y2] = poly[(j + 1) % poly.length];
      const ex = x2 - x1;
      const ey = y2 - y1;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const tRay = (x1 * ey - y1 * ex) / den;
      const s = (x1 * dy - y1 * dx) / den;
      if (tRay > 0 && s >= 0 && s <= 1 && tRay < best) best = tRay;
    }
    out[i] = best;
  }
  return out;
}

/** 공을 하트 윤곽으로 늘리고 앞뒤로 눌러 통통한 쿠션 하트를 만든다. 공의 두 극이 하트의 오목한 곳·뾰족한 끝에 오게 해 날카로운 곳에 점이 몰린다 */
function heartGeometry(): THREE.BufferGeometry {
  const N = 1440;
  const R = radialTable(N);
  const radius = (phi: number) => {
    const f = (((phi / (Math.PI * 2)) % 1) + 1) % 1 * N;
    const i = Math.floor(f);
    return THREE.MathUtils.lerp(R[i % N], R[(i + 1) % N], f - i);
  };
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, 192, 128);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const rho = Math.hypot(x, y);
    const r = rho > 1e-6 ? radius(Math.atan2(y, x)) : 1;
    // 두께는 가운데가 가장 두껍고 가장자리로 둥글게 — 위쪽 두 볼록은 조금 더 통통하게.
    // max(0, y)로 꺾으면 y=0에서 면이 접혀 하트 가운데에 가로 선이 보인다(사용자 지적 4.7초) → 매끄러운 곡선(softplus 꼴)
    const plump = 0.4 + 0.04 * (y + Math.sqrt(y * y + 0.05));
    p.setXYZ(i, x * r, y * r, z * plump);
  }
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  return g;
}

function rgb(hex: string): THREE.Vector3 {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const TOON_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = vec3(0.0, 0.0, 1.0); // 직교 카메라 — 보는 방향이 어디서나 같다
  gl_Position = projectionMatrix * mv;
}`;
// 색 값은 sRGB 그대로 쓴다(셰이더에서 색 변환을 하지 않음 — 2D 그림과 같은 색이 나오게)
const TOON_FS = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uShade;
uniform vec3 uLight;
varying vec3 vN;
varying vec3 vV;
void main() {
  vec3 n = normalize(vN);
  vec3 L = normalize(vec3(-0.55, 0.7, 0.55));
  float d = dot(n, L);
  vec3 col = d < -0.05 ? uShade : (d < 0.62 ? uBase : uLight);
  float sp = dot(n, normalize(L + vV));
  if (sp > 0.975) col = vec3(1.0);
  // 가장자리 반사광 — 그늘 쪽 테두리에 얇게
  float rim = 1.0 - max(dot(n, vV), 0.0);
  if (rim > 0.72 && d < 0.0 && d > -0.6) col = mix(col, uLight, 0.55);
  gl_FragColor = vec4(col, 1.0);
}`;

interface Gl {
  renderer: THREE.WebGLRenderer;
  camera: THREE.OrthographicCamera;
  toon: THREE.Scene;
  gloss: THREE.Scene;
  toonMesh: THREE.Mesh;
  glossMesh: THREE.Mesh;
  toonMat: THREE.ShaderMaterial;
  glossMat: THREE.MeshPhysicalMaterial;
}

let gl: Gl | null = null;
let failed = false;

function init(): Gl | null {
  if (gl || failed) return gl;
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = RES;
    canvas.height = RES;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(RES, RES, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping;
    const camera = new THREE.OrthographicCamera(-VIEW / 2, VIEW / 2, VIEW / 2, -VIEW / 2, 0.1, 20);
    camera.position.set(0, 0, 8);
    const geo = heartGeometry();

    const toon = new THREE.Scene();
    const toonMat = new THREE.ShaderMaterial({
      vertexShader: TOON_VS,
      fragmentShader: TOON_FS,
      uniforms: { uBase: { value: new THREE.Vector3() }, uShade: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3() } },
    });
    const toonMesh = new THREE.Mesh(geo, toonMat);
    toon.add(toonMesh);

    const gloss = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    gloss.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    gloss.environmentIntensity = 0.9;
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-2, 3, 4);
    const fill = new THREE.DirectionalLight(0xffd6ec, 0.8);
    fill.position.set(3, -1, 2);
    gloss.add(key, fill);
    const glossMat = new THREE.MeshPhysicalMaterial({
      color: 0xff4f93,
      roughness: 0.14,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      iridescence: 0.5,
      iridescenceIOR: 1.6,
    });
    const glossMesh = new THREE.Mesh(geo, glossMat);
    gloss.add(glossMesh);

    gl = { renderer, camera, toon, gloss, toonMesh, glossMesh, toonMat, glossMat };
  } catch {
    failed = true; // WebGL이 없으면 부르는 쪽이 평면 하트로 대신한다
  }
  return gl;
}

/** 하트 하나를 (x, y) 가운데에 폭 size(px, 하트 폭 기준)로 찍는다. WebGL을 못 쓰면 false */
export function drawHeart3d(c: CanvasRenderingContext2D, x: number, y: number, size: number, o: HeartDraw): boolean {
  const g = init();
  if (!g) return false;
  const mesh = o.style === 'toon' ? g.toonMesh : g.glossMesh;
  mesh.rotation.set(o.rotX ?? 0, o.rotY ?? 0, o.rotZ ?? 0);
  mesh.scale.set(o.sx ?? 1, o.sy ?? 1, 1);
  if (o.style === 'toon') {
    const base = rgb(o.color);
    g.toonMat.uniforms.uBase.value.copy(base);
    g.toonMat.uniforms.uShade.value.copy(o.shade ? rgb(o.shade) : base.clone().multiplyScalar(0.72));
    g.toonMat.uniforms.uLight.value.copy(base.clone().lerp(new THREE.Vector3(1, 1, 1), 0.35));
    g.renderer.render(g.toon, g.camera);
  } else {
    g.glossMat.color.set(o.color);
    g.glossMat.iridescence = o.iridescence ?? 0.5;
    g.renderer.render(g.gloss, g.camera);
  }
  // 하트 폭(약 2) → size px가 되게 캔버스 전체(VIEW)를 늘려 찍는다
  const px = (size / 2) * VIEW;
  const src = g.renderer.domElement;
  const at = (dx: number, dy: number): [number, number, number, number] => [x - px / 2 + dx, y - px / 2 + dy, px, px];
  if (o.shadow) {
    // 그림자 — 하트 실루엣을 한 색으로 칠해 비켜 찍는다(만화풍은 딱딱하게, 광택은 흐리게)
    const sh = tinted(src, o.shadow.color);
    c.save();
    c.globalAlpha *= o.shadow.alpha ?? 1;
    if (o.shadow.blur) c.filter = `blur(${o.shadow.blur}px)`;
    c.drawImage(sh, ...at(o.shadow.dx, o.shadow.dy));
    c.restore();
  }
  if (o.style === 'toon') {
    // 윤곽선 — 3D 바깥 껍질 방식은 오목한 곳 안쪽에 선이 비쳐 금 간 하트처럼 보여서,
    // 그린 아야와 같은 방식(실루엣을 여덟 방향으로 밀어 찍기)으로 바깥 테두리만 긋는다
    const ln = tinted(src, o.line ?? '#1d1a1f');
    const w = Math.max(1.5, size * 0.02);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.drawImage(ln, ...at(Math.cos(a) * w, Math.sin(a) * w));
    }
  }
  c.drawImage(src, ...at(0, 0));
  return true;
}

let tintCanvas: HTMLCanvasElement | null = null;
/** 그린 하트의 실루엣을 한 색으로 칠한 그림(다음 호출 때 덮어씀) */
function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  tintCanvas ??= document.createElement('canvas');
  tintCanvas.width = RES;
  tintCanvas.height = RES;
  const s = tintCanvas.getContext('2d');
  if (!s) return src;
  s.clearRect(0, 0, RES, RES);
  s.drawImage(src, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = color;
  s.fillRect(0, 0, RES, RES);
  return tintCanvas;
}
