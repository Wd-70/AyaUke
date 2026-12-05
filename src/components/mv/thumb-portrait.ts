// 유튜브 썸네일용 라이브2D 세우기 — 원본 방송 프레임에서 배경을 지운 아야(scripts/mv/cutout.py)를
// 뒤쪽 빛 테두리 → 본체 → 조명 물들이기 순으로 그린다. 작품마다 빛 색만 다르다.
// 좌표는 논리 화면(1280×720), 흐림은 실제 픽셀 크기의 보조 캔버스에서 해 해상도를 따라가게 한다.

type Ctx = CanvasRenderingContext2D;

export interface PortraitLayout {
  /** 원본 프레임(1920×1080)에서 얼굴 가운데 */
  face: { x: number; y: number };
  /** 원본 프레임 기준 배율과 얼굴이 놓일 화면 좌표 */
  scale: number;
  faceX: number;
  faceY: number;
}

export interface PortraitLight {
  /** 실루엣 테두리 빛 — 왼쪽→오른쪽 그라디언트 [위치(0~1, 인물 폭 기준), 색] */
  rim: [number, string][];
  /** 얼굴에서 멀어질수록 진해지는 물들이기(multiply) [위치(0~1), 색] — 얼굴 가운데는 투명하게 */
  wash: [number, string][];
  /** 테두리 빛 두 겹의 흐림(논리 px)·세기 */
  rimBlur?: [number, number][];
}

const SRC_W = 1920;
const SRC_H = 1080;

function layer(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')!] as const;
}

export function drawPortrait(c: Ctx, portrait: CanvasImageSource, lay: PortraitLayout, light: PortraitLight, W: number, H: number) {
  const px = c.getTransform().a; // 논리 1px당 실제 픽셀
  const s = lay.scale;
  const dx = lay.faceX - lay.face.x * s;
  // 라이브2D 프레임 위쪽은 방송 화면에서 잘려 있다 — 위로 빈틈이 생기지 않게 붙인다
  const dy = Math.min(0, lay.faceY - lay.face.y * s);
  const w = SRC_W * s;
  const h = SRC_H * s;
  const LW = Math.ceil(W * px);
  const LH = Math.ceil(H * px);
  const place = (g: Ctx) => g.drawImage(portrait, dx * px, dy * px, w * px, h * px);

  // 실루엣을 빛 색으로 칠해 흐린 뒤 더한다(역광)
  const [rimCv, rim] = layer(LW, LH);
  place(rim);
  rim.globalCompositeOperation = 'source-in';
  const rg = rim.createLinearGradient(dx * px, 0, (dx + w) * px, 0);
  for (const [at, col] of light.rim) rg.addColorStop(at, col);
  rim.fillStyle = rg;
  rim.fillRect(0, 0, LW, LH);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'lighter';
  for (const [blur, a] of light.rimBlur ?? [[26, 0.9], [6, 0.85]]) {
    c.filter = `blur(${Math.round(blur * px)}px)`;
    c.globalAlpha = a;
    c.drawImage(rimCv, 0, 0);
  }
  c.restore();

  // 본체
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  place(c);
  c.restore();

  // 조명이 옷·머리에 물듦 — 얼굴 가운데는 거의 그대로
  const [washCv, wash] = layer(LW, LH);
  const fx = lay.faceX * px;
  const fy = lay.faceY * px;
  const wg = wash.createRadialGradient(fx, fy, 120 * px, fx, fy + 80 * px, 560 * px);
  for (const [at, col] of light.wash) wg.addColorStop(at, col);
  wash.fillStyle = wg;
  wash.fillRect(0, 0, LW, LH);
  wash.globalCompositeOperation = 'destination-in';
  place(wash);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'multiply';
  c.drawImage(washCv, 0, 0);
  c.restore();
}
