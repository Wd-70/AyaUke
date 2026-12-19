#!/usr/bin/env node
/**
 * '아야 뮤비' 채널에 영상 올리기(YouTube Data API, resumable videos.insert) — 공개 여부는 늘 사용자 확인 뒤에 정한다.
 *
 *   node scripts/mv/youtube-upload.mjs --video <mp4> --meta <json> [--private | --public | --publish-at 2026-12-22T10:00:00Z]
 *        [--thumb <jpg>] [--playlist PLAFOa6oun7o8] [--record <결과 json>]
 *
 * --meta: { title, description, tags?, categoryId?, defaultLanguage?, defaultAudioLanguage?, en?: { title, description }, localizations?: { ja: { title, description }, … } }
 *   (쇼츠 형식 — final/<곡>/short/youtube-short-*.json, 크리스마스 쇼츠 final/aiwfc/short/youtube-short.json)
 * 기본은 비공개 초안. --publish-at은 비공개로 올리고 그 시각(UTC)에 공개되도록 예약한다.
 * 변경·합성 콘텐츠(AI) = 예, 아동용 아님으로 올린다. 토큰은 youtube-auth.mjs(D:\cache\ayauke-mv\secrets).
 */
import fs from 'node:fs';
import { accessToken } from './youtube-auth.mjs';

const o = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const k = argv[i].replace(/^--/, '');
  if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) o[k] = true;
  else o[k] = argv[++i];
}
if (!o.video || !o.meta) {
  console.error('사용: node scripts/mv/youtube-upload.mjs --video <mp4> --meta <json> [--public | --publish-at ISO] [--thumb jpg] [--playlist id]');
  process.exit(1);
}
const m = JSON.parse(fs.readFileSync(o.meta, 'utf8'));
for (const t of [m.title, m.en?.title, ...Object.values(m.localizations ?? {}).map((l) => l.title)].filter(Boolean)) if ([...t].length > 100) throw new Error(`제목 100자 초과: ${t}`);

const status = { privacyStatus: o.public ? 'public' : 'private', selfDeclaredMadeForKids: false, containsSyntheticMedia: true, embeddable: true, license: 'youtube' };
if (o['publish-at']) {
  const at = new Date(o['publish-at']);
  if (!(at > new Date())) throw new Error(`예약 시각이 지났다: ${o['publish-at']}`);
  status.privacyStatus = 'private';
  status.publishAt = at.toISOString();
}
const lang = m.defaultLanguage ?? 'ko';
const body = {
  snippet: {
    title: m.title,
    description: m.description,
    tags: m.tags,
    categoryId: m.categoryId ?? '22',
    defaultLanguage: lang,
    defaultAudioLanguage: m.defaultAudioLanguage ?? 'ko',
  },
  localizations: { [lang]: { title: m.title, description: m.description }, ...(m.en ? { en: { title: m.en.title, description: m.en.description } } : {}), ...(m.localizations ?? {}) },
  status,
};

const token = await accessToken();
const H = { authorization: `Bearer ${token}` };
const size = fs.statSync(o.video).size;
const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,localizations', {
  method: 'POST',
  headers: { ...H, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': 'video/mp4', 'x-upload-content-length': String(size) },
  body: JSON.stringify(body),
});
if (!init.ok) throw new Error(`업로드 시작 실패 ${init.status}: ${await init.text()}`);
console.log(`올리는 중 ${(size / 1e6).toFixed(1)}MB — ${m.title}`);
const up = await fetch(init.headers.get('location'), { method: 'PUT', headers: { ...H, 'content-type': 'video/mp4', 'content-length': String(size) }, body: fs.readFileSync(o.video) });
const v = await up.json();
if (!up.ok) throw new Error(`업로드 실패 ${up.status}: ${JSON.stringify(v)}`);
console.log(`영상 ${v.id} ${v.status.privacyStatus}${v.status.publishAt ? ` → ${v.status.publishAt} 공개 예약` : ''} https://youtu.be/${v.id}`);
if (o.record) fs.writeFileSync(o.record, JSON.stringify({ videoId: v.id, at: new Date().toISOString(), privacy: v.status.privacyStatus, publishAt: v.status.publishAt ?? null }, null, 1));

if (o.thumb) {
  const th = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${v.id}`, { method: 'POST', headers: { ...H, 'content-type': 'image/jpeg' }, body: fs.readFileSync(o.thumb) });
  console.log('썸네일', th.status, th.ok ? 'ok' : await th.text());
}
if (o.playlist) {
  const pl = await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
    method: 'POST',
    headers: { ...H, 'content-type': 'application/json' },
    body: JSON.stringify({ snippet: { playlistId: o.playlist, resourceId: { kind: 'youtube#video', videoId: v.id } } }),
  });
  console.log('재생목록', pl.status, pl.ok ? 'ok' : await pl.text());
}
