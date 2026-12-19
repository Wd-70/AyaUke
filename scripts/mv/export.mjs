#!/usr/bin/env node
/**
 * MV를 영상 파일(MP4)로 내보낸다 — 사이트에서 재생되는 것과 같은 그림을 프레임마다 그려 소리와 합친다.
 * 렌더러는 시각만으로 그림을 정하므로(무작위·실제 시계 없음) 실시간 재생과 같은 결과가 나온다.
 *
 * 사용:
 *   node scripts/mv/export.mjs <클립 shareId> --song <작업 폴더> [--fps 60] [--width 1920]
 *        [--from 0 --to 30] [--crf 16] [--base http://localhost:3001] [--out 파일.mp4]
 *   예: node scripts/mv/export.mjs maEp3Cz1puEI --song odo --base http://localhost:3001
 *
 * 쇼츠(세로 9:16): --portrait --width 1080 --from a --to b [--audio 쇼츠용.wav] [--hold t] [--out …] — 렌더러에 shorts가 있거나 세로를 직접 그리는 작품.
 *   --audio는 0초가 클립 시각 from인 소리 파일(고리 이음매를 다듬은 쇼츠 소리 등, short_audio.py) — 그대로 쓰고 mute는 건너뛴다.
 *   --hold t: t 뒤의 프레임은 t의 화면으로 멈춘다(고리 끝 몇 프레임에 다음 장면이 먼저 비칠 때 — 소리는 그대로).
 *   --stills 63,70.5 — 영상 대신 그 시각들의 PNG만(검수용, 출력 폴더는 --out 또는 export/stills).
 * 작품의 mute 구간(MvWork.mute — 노래 앞 말소리 등)은 소리를 0으로 만든다.
 * 필요한 것: dev 서버(MvStage의 ?export= 모드), D:\cache\ayauke-mv\work\<곡>\source.wav·source.json(fetch_audio.py 결과).
 * 원본 방송 화면은 처음 한 번 다시보기에서 클립 구간만 30fps JPEG로 받아 둔다(work\<곡>\export\footage30, 약 1.5GB —
 * 다 뽑은 뒤 지워도 된다). 결과(H.264 + AAC 256k): 곡 전체 1080p60은 최종 폴더 D:\cache\ayauke-mv\final\<곡>\<곡>-<shareId>.mp4,
 * 구간·작은 판(--from/--to, --width·--fps를 바꾼 검수본)은 작업용 D:\cache\ayauke-mv\export\<shareId>[-구간].mp4.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const FOOTAGE_FPS = 30;

function args() {
  const [id, ...rest] = process.argv.slice(2);
  if (!id || id.startsWith('--')) {
    console.error('사용: node scripts/mv/export.mjs <클립 shareId> --song <작업 폴더> [--fps 60] [--from s --to e] [--base URL]');
    process.exit(1);
  }
  const o = { id, base: 'http://localhost:3001', fps: '60', width: '1920', crf: '16', batch: '12' };
  for (let i = 0; i < rest.length; i++) {
    const k = rest[i].replace(/^--/, '');
    if (rest[i + 1] === undefined || rest[i + 1].startsWith('--')) o[k] = true;
    else o[k] = rest[++i];
  }
  if (!o.song) {
    console.error('--song <작업 폴더>가 필요하다(D:\\cache\\ayauke-mv\\work\\<곡>)');
    process.exit(1);
  }
  return o;
}

const run = (cmd, a) => {
  const r = spawnSync(cmd, a, { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(`${cmd} 실패 (${r.status})`);
};

/** 다시보기에서 클립 구간 영상을 30fps JPEG로 받아 둔다(이미 있으면 건너뜀) */
async function ensureFootage(dir, src) {
  const done = path.join(dir, 'done.json');
  if (fs.existsSync(done)) return;
  fs.mkdirSync(dir, { recursive: true });
  const h = { 'User-Agent': 'Mozilla/5.0', Referer: `https://chzzk.naver.com/video/${src.video}` };
  const c = (await (await fetch(`https://api.chzzk.naver.com/service/v3/videos/${src.video}`, { headers: h })).json()).content;
  const pb = await (await fetch(`https://apis.naver.com/neonplayer/vodplay/v2/playback/${c.videoId}?key=${c.inKey}`, { headers: h })).json();
  const reps = pb.period.flatMap((p) => p.adaptationSet).filter((s) => s.mimeType === 'video/mp4').flatMap((s) => s.representation);
  const best = reps.filter((r) => Number(r.height) <= 1080).sort((a, b) => Number(b.height) - Number(a.height))[0];
  if (!best) throw new Error('영상 트랙을 찾지 못했다');
  console.log(`원본 화면 받는 중: ${best.width}x${best.height} ${best.frameRate}fps, ${(src.end - src.start).toFixed(1)}초 → ${dir}`);
  run('ffmpeg', [
    '-y', '-v', 'error', '-stats', '-ss', String(src.start), '-i', best.baseURL[0].value, '-t', String(src.end - src.start),
    '-an', '-vf', `fps=${FOOTAGE_FPS}`, '-q:v', '3', path.join(dir, '%05d.jpg'),
  ]);
  fs.writeFileSync(done, JSON.stringify({ ...src, width: best.width, height: best.height, fps: FOOTAGE_FPS }));
}

(async () => {
  const o = args();
  const fps = Number(o.fps);
  const width = Number(o.width);
  const work = path.join('D:/cache/ayauke-mv/work', o.song);
  const src = JSON.parse(fs.readFileSync(path.join(work, 'source.json'), 'utf8'));
  // 마스터링한 소리(master.py → mastered.wav)가 있으면 그것을 쓴다 — 같은 시간축. --raw-audio면 원본 그대로
  const mastered = path.join(work, 'mastered.wav');
  const audio = !o['raw-audio'] && fs.existsSync(mastered) ? mastered : path.join(work, 'source.wav');
  // 마스터링 원본이 source.wav가 아니면(노래 앞 말소리를 분리해 지운 판 등 — master.py --input) 작품의 mute 구간은 이미 처리된 것
  let cleaned = null;
  if (audio === mastered && fs.existsSync(path.join(work, 'master-report.json'))) {
    const input = JSON.parse(fs.readFileSync(path.join(work, 'master-report.json'), 'utf8')).input;
    if (input && input !== 'source.wav') cleaned = input;
  }
  console.log(o.audio ? `소리: ${o.audio} (쇼츠용 — 0초 = 클립 ${o.from ?? 0}초)` : `소리: ${path.basename(audio)}${cleaned ? ` (원본 ${cleaned} — 말소리를 지운 판이라 mute 구간 음소거는 건너뜀)` : ''}`);
  const footDir = path.join(work, 'export', `footage${FOOTAGE_FPS}`);
  if (!o['no-footage']) await ensureFootage(footDir, src);

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: o.portrait ? { width: 900, height: 1400 } : { width: 1280, height: 900 } });
  const errors = new Set();
  page.on('pageerror', (e) => errors.add(String(e)));
  await page.route('**/__mvexport/footage/*', (route) => {
    const file = path.join(footDir, path.basename(new URL(route.request().url()).pathname));
    if (fs.existsSync(file)) route.fulfill({ path: file, contentType: 'image/jpeg' });
    else route.fulfill({ status: 404, body: '' });
  });
  await page.goto(`${o.base}/mv/${o.id}?export=${width}${o.portrait ? '&portrait=1' : ''}`, { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForFunction(() => typeof window.__mvExport?.render === 'function', null, { timeout: 180000 });
  const duration = await page.evaluate(() => window.__mvExport.duration);
  // 작품이 끈 구간(노래 앞 말소리 등, 클립 시각) — 사이트에서 플레이어를 잠깐 음소거하는 것과 같은 구간을 0으로
  const mute = cleaned || o.audio ? [] : await page.evaluate(() => window.__mvExport.mute ?? []);

  // 검수용 정지 화면만
  if (o.stills) {
    const dir = o.out ?? path.join('D:/cache/ayauke-mv/export/stills', o.id);
    fs.mkdirSync(dir, { recursive: true });
    for (const t of String(o.stills).split(',').map(Number)) {
      const url = await page.evaluate(
        async ({ t, footageFps, useFootage }) => {
          let footage = null;
          if (useFootage) {
            const img = new Image();
            img.src = `/__mvexport/footage/${String(Math.floor(t * footageFps + 1e-6) + 1).padStart(5, '0')}.jpg`;
            if (await img.decode().then(() => true, () => false)) {
              footage = await createImageBitmap(img);
              Object.defineProperties(footage, { readyState: { value: 4 }, videoWidth: { value: footage.width }, videoHeight: { value: footage.height } });
            }
          }
          window.__mvExport.render(t, footage);
          return document.querySelector('canvas').toDataURL('image/png');
        },
        { t, footageFps: FOOTAGE_FPS, useFootage: !o['no-footage'] },
      );
      const file = path.join(dir, `${o.portrait ? 'tall-' : ''}${t.toFixed(2)}.png`);
      fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    }
    console.log(`정지 화면 → ${dir}`);
    await browser.close();
    return;
  }

  const from = Number(o.from ?? 0);
  const to = Math.min(Number(o.to ?? duration), duration);
  const frames = Math.round((to - from) * fps);
  const tag = o.from !== undefined || o.to !== undefined ? `-${from}-${to}` : '';
  // 곡 전체·업로드 규격(1080p60)이면 최종 폴더 final/<곡>/, 구간·작은 판(검수본 등)은 작업용 export/
  const isFinal = !tag && !o.portrait && Number(o.width) === 1920 && fps === 60;
  const out =
    o.out ??
    (isFinal ? path.join('D:/cache/ayauke-mv/final', o.song, `${o.song}-${o.id}.mp4`) : path.join('D:/cache/ayauke-mv/export', `${o.id}${tag}.mp4`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // 잘라 낸 소리의 0초 = 클립 시각 from
  const muteFilter = mute
    .map(([a, b]) => [a - from, b - from])
    .filter(([, b]) => b > 0)
    .map(([a, b]) => `volume=enable='between(t,${Math.max(0, a).toFixed(3)},${b.toFixed(3)})':volume=0`)
    .join(',');

  const ff = spawn('ffmpeg', [
    '-y', '-v', 'error',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    ...(o.audio ? ['-t', String(to - from), '-i', o.audio] : ['-ss', String(src.offset + from), '-t', String(to - from), '-i', audio]),
    '-map', '0:v', '-map', '1:a',
    ...(muteFilter ? ['-af', muteFilter] : []),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(o.crf), '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((res, rej) => ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg ${code}`)))));
  const write = (buf) => new Promise((res) => (ff.stdin.write(buf) ? res() : ff.stdin.once('drain', res)));

  console.log(`${o.id}: ${from}~${to}초, ${fps}fps ${width}px, ${frames}장 → ${out}`);
  const t0 = Date.now();
  let lastLog = t0;
  const batch = Number(o.batch);
  for (let i = 0; i < frames; i += batch) {
    const ts = [];
    for (let k = i; k < Math.min(frames, i + batch); k++) ts.push(o.hold !== undefined ? Math.min(Number(o.hold), from + k / fps) : from + k / fps);
    const jpegs = await page.evaluate(
      async ({ ts, footageFps, useFootage }) => {
        const canvas = document.querySelector('canvas');
        const st = (window.__mvExportState ??= { idx: -1, bmp: null });
        const out = [];
        for (const t of ts) {
          let footage = null;
          if (useFootage) {
            const idx = Math.floor(t * footageFps + 1e-6) + 1;
            if (idx !== st.idx) {
              st.bmp?.close?.();
              st.bmp = null;
              st.idx = idx;
              // Blob을 만들지 않는다(fetch().blob()·toBlob) — 수천 장이 쌓이면 브라우저 Blob 저장소가 차서
              // 콜백이 영영 안 돌아온다(사무라이 하트 7월 클립이 181초에서 두 번 똑같이 멈췄다)
              const img = new Image();
              img.src = `/__mvexport/footage/${String(idx).padStart(5, '0')}.jpg`;
              const ok = await img.decode().then(() => true, () => false);
              if (ok) {
                const bmp = await createImageBitmap(img);
                // 렌더러는 <video>를 기대한다 — 같은 이름의 값을 붙여 그대로 그리게 한다
                Object.defineProperties(bmp, {
                  readyState: { value: 4 },
                  videoWidth: { value: bmp.width },
                  videoHeight: { value: bmp.height },
                });
                st.bmp = bmp;
              }
            }
            footage = st.bmp;
          }
          window.__mvExport.render(t, footage);
          const url = canvas.toDataURL('image/jpeg', 0.95);
          out.push(url.slice(url.indexOf(',') + 1));
        }
        return out;
      },
      { ts, footageFps: FOOTAGE_FPS, useFootage: !o['no-footage'] },
    );
    for (const b64 of jpegs) await write(Buffer.from(b64, 'base64'));
    const now = Date.now();
    if (now - lastLog > 10000) {
      lastLog = now;
      const done = Math.min(frames, i + batch);
      const rate = done / ((now - t0) / 1000);
      console.log(`  ${done}/${frames}장 (${(done / fps).toFixed(1)}초 분량), ${rate.toFixed(1)}장/초, 남은 시간 약 ${Math.round((frames - done) / rate)}초`);
    }
  }
  ff.stdin.end();
  await ffDone;
  await browser.close();
  const sec = ((Date.now() - t0) / 1000).toFixed(0);
  const mb = (fs.statSync(out).size / 2 ** 20).toFixed(1);
  console.log(`완료: ${out} (${mb}MB, ${sec}초 걸림)`);
  if (errors.size) console.log(`페이지 오류 ${errors.size}:\n` + [...errors].slice(0, 10).join('\n'));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
