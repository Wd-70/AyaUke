#!/usr/bin/env node
/**
 * 유튜브 썸네일 — 작품의 thumbnail()이 MV와 같은 코드(조명·객석·네온)로 그리고, 원본 방송의 라이브2D를 무대에 세운다.
 *
 * 사용:
 *   1) 라이브2D 프레임 고르기: 원본 화면(export.mjs가 받아 둔 footage30)에서 눈을 뜨고 웃는 프레임을 골라
 *      다시보기에서 무손실로 다시 받는다 — node scripts/mv/thumb.mjs <shareId> --song odo --grab 1.0
 *      (MV 기준 초. work/<곡>/thumb/grab_XX.png 12장, 0.1초 간격)
 *   2) 배경 지우기: python scripts/mv/cutout.py <grab png> D:/cache/ayauke-mv/work/<곡>/thumb/portrait.png
 *   3) 그리기: node scripts/mv/thumb.mjs <shareId> --song odo [--portrait 파일] [--base http://localhost:3001]
 * 결과: D:/cache/ayauke-mv/final/<곡>/<곡>-<shareId>-thumb.jpg (1280×720, 유튜브 권장·2MB 이하) + -thumb-1080.png(원본 크기) — 영상과 같은 최종 폴더
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

function args() {
  const [id, ...rest] = process.argv.slice(2);
  if (!id || id.startsWith('--')) {
    console.error('사용: node scripts/mv/thumb.mjs <클립 shareId> --song <작업 폴더> [--grab MV초 | --portrait png]');
    process.exit(1);
  }
  const o = { id, base: 'http://localhost:3001' };
  for (let i = 0; i < rest.length; i++) {
    const k = rest[i].replace(/^--/, '');
    if (rest[i + 1] === undefined || rest[i + 1].startsWith('--')) o[k] = true;
    else o[k] = rest[++i];
  }
  if (!o.song) {
    console.error('--song <작업 폴더>가 필요하다');
    process.exit(1);
  }
  return o;
}

async function grab(src, at, dir) {
  const h = { 'User-Agent': 'Mozilla/5.0', Referer: `https://chzzk.naver.com/video/${src.video}` };
  const c = (await (await fetch(`https://api.chzzk.naver.com/service/v3/videos/${src.video}`, { headers: h })).json()).content;
  const pb = await (await fetch(`https://apis.naver.com/neonplayer/vodplay/v2/playback/${c.videoId}?key=${c.inKey}`, { headers: h })).json();
  const reps = pb.period.flatMap((p) => p.adaptationSet).filter((s) => s.mimeType === 'video/mp4').flatMap((s) => s.representation);
  const best = reps.filter((r) => Number(r.height) <= 1080).sort((a, b) => Number(b.height) - Number(a.height))[0];
  fs.mkdirSync(dir, { recursive: true });
  const r = spawnSync('ffmpeg', [
    '-y', '-v', 'error', '-ss', String(src.start + at - 0.4), '-i', best.baseURL[0].value, '-t', '1.2', '-vf', 'fps=10',
    path.join(dir, 'grab_%02d.png'),
  ], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg 실패');
  console.log(`${dir}\\grab_01~12.png (MV ${at - 0.4}~${at + 0.8}초)`);
}

(async () => {
  const o = args();
  const work = path.join('D:/cache/ayauke-mv/work', o.song);
  const dir = path.join(work, 'thumb');
  if (o.grab) {
    const src = JSON.parse(fs.readFileSync(path.join(work, 'source.json'), 'utf8'));
    await grab(src, Number(o.grab), dir);
    return;
  }
  const portrait = o.portrait ?? path.join(dir, 'portrait.png');
  const usePortrait = fs.existsSync(portrait);
  if (!usePortrait) console.log(`라이브2D 없음(${portrait}) — 무대만 그린다`);

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = new Set();
  page.on('pageerror', (e) => errors.add(String(e)));
  await page.route('**/__mvthumb/portrait.png', (route) => route.fulfill({ path: portrait, contentType: 'image/png' }));
  await page.goto(`${o.base}/mv/${o.id}?export=1920`, { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForFunction(() => typeof window.__mvExport?.render === 'function', null, { timeout: 180000 });
  const png = await page.evaluate(async (usePortrait) => {
    const ex = window.__mvExport;
    if (!ex.thumbnail) return null;
    const img = usePortrait ? await createImageBitmap(await (await fetch('/__mvthumb/portrait.png')).blob()) : null;
    ex.thumbnail(img);
    return document.querySelector('canvas').toDataURL('image/png');
  }, usePortrait);
  await browser.close();
  if (!png) throw new Error('이 작품에는 thumbnail()이 없다');

  // 최종 폴더 — 영상(export.mjs)과 같은 곳
  const outDir = path.join('D:/cache/ayauke-mv/final', o.song);
  fs.mkdirSync(outDir, { recursive: true });
  const big = path.join(outDir, `${o.song}-${o.id}-thumb-1080.png`);
  const out = o.out ?? path.join(outDir, `${o.song}-${o.id}-thumb.jpg`);
  fs.writeFileSync(big, Buffer.from(png.split(',')[1], 'base64'));
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', big, '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', out], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg 실패');
  console.log(`${out} (${(fs.statSync(out).size / 1024).toFixed(0)}KB) · ${big}`);
  if (errors.size) console.log(`페이지 오류 ${errors.size}:\n` + [...errors].slice(0, 10).join('\n'));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
