#!/usr/bin/env node
/**
 * 연출 참고 보드 — prompt-motion.com(클로드로 만든 모션그래픽 모음)의 예시를 골라 장면 띠로 모아 본다.
 * 그 사이트의 프롬프트는 대부분 한두 줄이라 글로는 배울 게 적고, 영상 자체(구도·전환·글자 움직임·색)가 참고 거리다.
 * 기획(5단계) 전에 곡 분위기에 맞는 예시를 몇 개 골라 보고, PLAN.md '참고한 연출'에 무엇을 가져올지 적는다.
 * 그대로 베끼지 않는다 — 기법(전환 방식, 글자 다루는 법, 화면 구성)만 가져온다.
 *
 * 사용:
 *   node scripts/mv/refs.mjs --list [--tags music,kinetic-type] [--match "lyric|dance"]
 *   node scripts/mv/refs.mjs --tags music --match "lyric|beat|dance" --limit 8 [--frames 6] [--out 파일.jpg]
 *   node scripts/mv/refs.mjs --slugs samaote-5e2fc2,topi-003-b0e12c
 * 분류(tags): product-ui kinetic-type music shapes particles charts diagrams characters phone photos code
 * 결과: D:\cache\ayauke-mv\ref\prompt-motion\ 아래 미리보기 영상과 보드 이미지(한 줄 = 예시 하나, 왼쪽에서 오른쪽으로 시간순).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const DIR = 'D:/cache/ayauke-mv/ref/prompt-motion';
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
};

mkdirSync(DIR, { recursive: true });
const html = await (await fetch('https://prompt-motion.com/', { headers: { 'user-agent': 'Mozilla/5.0' } })).text();
const text = html.replaceAll('\\"', '"');
const cards = new Map();
const re = /\{"slug":"([^"]+)","title":"([^"]*)","date":"[^"]*","tags":\[[^\]]*\],"contentTags":\[([^\]]*)\][^{}]*?"preview":"([^"]+)"/g;
for (const m of text.matchAll(re)) {
  if (!cards.has(m[1])) cards.set(m[1], { slug: m[1], title: m[2], tags: [...m[3].matchAll(/"([^"]+)"/g)].map((x) => x[1]), preview: m[4] });
}
if (!cards.size) {
  console.error('목록을 읽지 못했다 — 사이트 구조가 바뀌었을 수 있다.');
  process.exit(1);
}

const tags = opt('tags', '').split(',').filter(Boolean);
const match = opt('match', '') ? new RegExp(opt('match', ''), 'i') : null;
const slugs = opt('slugs', '').split(',').filter(Boolean);
let picked = [...cards.values()];
if (slugs.length) picked = slugs.map((s) => cards.get(s)).filter(Boolean);
else {
  if (tags.length) picked = picked.filter((c) => tags.every((t) => c.tags.includes(t)));
  if (match) picked = picked.filter((c) => match.test(c.title));
}

if (flag('list')) {
  for (const c of picked) console.log(`${c.slug.padEnd(30)} ${c.title}  [${c.tags.join(', ')}]`);
  console.log(`${picked.length}개 (전체 ${cards.size}개)`);
  process.exit(0);
}

picked = picked.slice(0, Number(opt('limit', '8')));
const frames = Number(opt('frames', '6'));
const strips = [];
for (const c of picked) {
  const video = path.join(DIR, `${c.slug}.mp4`);
  if (!existsSync(video)) writeFileSync(video, Buffer.from(await (await fetch(c.preview)).arrayBuffer()));
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).toString().trim()) || 10;
  const strip = path.join(DIR, `${c.slug}.strip.jpg`);
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-i', video,
    '-vf', `fps=${(frames / dur).toFixed(4)},scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2,tile=${frames}x1`,
    '-frames:v', '1', strip,
  ]);
  strips.push(strip);
  console.log(`${String(strips.length).padStart(2)}. ${c.slug} — ${c.title}  [${c.tags.join(', ')}]  https://prompt-motion.com/${c.slug}`);
}
if (!strips.length) {
  console.error('고른 예시가 없다.');
  process.exit(1);
}
const out = opt('out', path.join(DIR, `board-${Date.now()}.jpg`));
if (strips.length === 1) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', strips[0], out]);
else execFileSync('ffmpeg', ['-y', '-v', 'error', ...strips.flatMap((s) => ['-i', s]), '-filter_complex', `vstack=inputs=${strips.length}`, out]);
console.log(`${strips.length}줄 → ${out}`);
