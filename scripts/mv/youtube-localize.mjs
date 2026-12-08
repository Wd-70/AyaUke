#!/usr/bin/env node
/**
 * 유튜브 영상에 다른 언어 판 제목·설명을 넣는다(videos.update, part=localizations만 — 다른 설정은 건드리지 않는다).
 * 스튜디오 번역 화면이 잠겨 있을 때(업로드 직후 임시본 등) 쓴다. 먼저 youtube-auth.mjs로 토큰을 받아 둔다.
 *
 * 사용: node scripts/mv/youtube-localize.mjs <videoId> <json 파일> [--lang ja]
 *       json: { "title": "...", "desc": "..." }
 */
import fs from 'node:fs';
import { accessToken } from './youtube-auth.mjs';

const [id, file, ...rest] = process.argv.slice(2);
if (!id || !file) {
  console.error('사용: node scripts/mv/youtube-localize.mjs <videoId> <json 파일> [--lang ja]');
  process.exit(1);
}
const lang = rest.includes('--lang') ? rest[rest.indexOf('--lang') + 1] : 'ja';
const j = JSON.parse(fs.readFileSync(file, 'utf8'));
if ([...j.title].length > 100) throw new Error('제목이 100자를 넘는다');
if (j.desc.length > 5000) throw new Error('설명이 5000자를 넘는다');

const token = await accessToken();
const api = (p, init = {}) =>
  fetch(`https://www.googleapis.com/youtube/v3/${p}`, { ...init, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers ?? {}) } });

const cur = await (await api(`videos?part=snippet,localizations,status&id=${id}`)).json();
const v = cur.items?.[0];
if (!v) throw new Error(`영상을 못 찾았다(이 토큰의 채널 영상인지): ${JSON.stringify(cur.error ?? cur)}`);
console.log({ title: v.snippet.title, defaultLanguage: v.snippet.defaultLanguage, audio: v.snippet.defaultAudioLanguage, privacy: v.status.privacyStatus, has: Object.keys(v.localizations ?? {}) });
if (!v.snippet.defaultLanguage) throw new Error('제목·설명 언어(defaultLanguage)가 비어 있다 — 스튜디오에서 먼저 정한다');

const localizations = { ...(v.localizations ?? {}), [lang]: { title: j.title, description: j.desc } };
const r = await api('videos?part=localizations', { method: 'PUT', body: JSON.stringify({ id, localizations }) });
const out = await r.json();
if (!r.ok) throw new Error(`실패 ${r.status}: ${JSON.stringify(out.error ?? out)}`);
const back = await (await api(`videos?part=localizations&id=${id}`)).json();
const got = back.items?.[0]?.localizations?.[lang];
console.log({ ok: got?.title === j.title && got?.description === j.desc, langs: Object.keys(back.items?.[0]?.localizations ?? {}) });
