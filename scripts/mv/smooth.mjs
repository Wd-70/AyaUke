// 끊김 검사: 시각 t부터 1/60초씩 N프레임을 그려 이웃 프레임 사이 변화량(픽셀 차 평균)을 잰다.
// 고르게 움직이면 변화량이 비슷하고, 갔다 섰다 하면 0과 큰 값이 번갈아 나온다(변동계수 CV가 큼).
// 사용: node scripts/mv/smooth.mjs <클립 shareId> <시각,시각,...> [--base http://localhost:3123] [--n 40]
import { chromium } from 'playwright';
const [, , id, list, ...rest] = process.argv;
const opt = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d);
const base = opt('--base', 'http://localhost:3123');
const N = Number(opt('--n', 40));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${base}/mv/${id}?t=${list.split(',')[0]}`, { waitUntil: 'networkidle', timeout: 180000 });
await page.waitForFunction(() => typeof window.__mvSeek === 'function', null, { timeout: 120000 });
for (const t of list.split(',').map(Number)) {
  const r = await page.evaluate(
    async ({ t, N }) => {
      const src = document.querySelector('canvas');
      const w = 320;
      const h = 180;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true });
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      let prev = null;
      const diffs = [];
      for (let i = 0; i < N; i++) {
        window.__mvSeek(t + i / 60);
        await frame();
        g.drawImage(src, 0, 0, w, h);
        // HUD(위 40px)와 자막(아래 60px)은 빼고 잰다
        const d = g.getImageData(0, 12, w, h - 40).data;
        if (prev) {
          let s = 0;
          for (let k = 0; k < d.length; k += 4) s += Math.abs(d[k] - prev[k]) + Math.abs(d[k + 1] - prev[k + 1]) + Math.abs(d[k + 2] - prev[k + 2]);
          diffs.push(s / (d.length / 4));
        }
        prev = d.slice();
      }
      return diffs;
    },
    { t, N },
  );
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / r.length);
  const zeros = r.filter((x) => x < mean * 0.25).length;
  console.log(`${String(t).padStart(7)}s  변화량 평균 ${mean.toFixed(2)}  CV ${(sd / (mean || 1)).toFixed(2)}  거의 멈춘 프레임 ${zeros}/${r.length}  [${r.map((x) => x.toFixed(1)).join(' ')}]`);
}
await browser.close();
