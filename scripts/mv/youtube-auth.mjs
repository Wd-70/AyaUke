#!/usr/bin/env node
/**
 * YouTube Data API 동의(OAuth, 데스크톱 앱) — 한 번 실행해 '아야 뮤비' 채널 권한 토큰을 받아 둔다.
 *
 * 준비: Google Cloud 콘솔에서 YouTube Data API v3 사용 설정, 동의 화면 외부·테스트 + 테스트 사용자(채널 관리 계정),
 *       클라이언트(데스크톱 앱) JSON → D:\cache\ayauke-mv\secrets\client_secret*.json (저장소 밖)
 * 사용: node scripts/mv/youtube-auth.mjs → 브라우저에서 채널 관리 계정으로 로그인 → 채널 선택에서 '아야 뮤비' → 허용
 * 결과: D:\cache\ayauke-mv\secrets\youtube-token.json (refresh_token). 테스트 모드라 약 7일 뒤 만료 — 그때 다시 실행.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const SECRETS = 'D:/cache/ayauke-mv/secrets';
export const TOKEN = path.join(SECRETS, 'youtube-token.json');
const SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';

export function client() {
  const f = fs.readdirSync(SECRETS).find((n) => /^client_secret.*\.json$/.test(n));
  if (!f) throw new Error(`${SECRETS}에 client_secret*.json이 없다`);
  const j = JSON.parse(fs.readFileSync(path.join(SECRETS, f), 'utf8'));
  const c = j.installed ?? j.web;
  return { id: c.client_id, secret: c.client_secret };
}

/** 저장해 둔 refresh_token으로 access_token을 받는다 */
export async function accessToken() {
  const t = JSON.parse(fs.readFileSync(TOKEN, 'utf8'));
  const { id, secret } = client();
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: t.refresh_token, grant_type: 'refresh_token' }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`토큰 갱신 실패(${j.error}) — 테스트 모드 토큰은 약 7일이면 만료된다: node scripts/mv/youtube-auth.mjs 다시 실행`);
  return j.access_token;
}

async function main() {
  const { id, secret } = client();
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(12).toString('hex');
  const server = http.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const redirect = `http://127.0.0.1:${server.address().port}`;
  const url =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({
      client_id: id,
      redirect_uri: redirect,
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
    });
  console.log('브라우저에서 동의해 주세요(열리지 않으면 이 주소를 직접 여세요):\n' + url);
  spawn('cmd', ['/c', 'start', '', url.replace(/&/g, '^&')], { detached: true, stdio: 'ignore' }).unref();

  const code = await new Promise((resolve, reject) => {
    server.on('request', (req, res) => {
      const q = new URL(req.url, redirect).searchParams;
      if (!q.get('code') && !q.get('error')) {
        res.end();
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(q.get('error') ? '동의가 취소되었습니다. 창을 닫으세요.' : '동의 완료 — 이 창을 닫아도 됩니다.');
      if (q.get('state') !== state) reject(new Error('state 불일치'));
      else if (q.get('error')) reject(new Error(q.get('error')));
      else resolve(q.get('code'));
    });
    setTimeout(() => reject(new Error('10분 안에 동의가 오지 않았다')), 600000);
  });
  server.close();

  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier }),
  });
  const tok = await r.json();
  if (!r.ok || !tok.refresh_token) throw new Error(`토큰 교환 실패: ${tok.error ?? 'refresh_token 없음'}`);
  fs.writeFileSync(TOKEN, JSON.stringify({ refresh_token: tok.refresh_token, scope: tok.scope, saved: new Date().toISOString() }, null, 1));
  // 어느 채널로 동의했는지 확인
  const ch = await (await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { authorization: `Bearer ${tok.access_token}` } })).json();
  console.log(`저장: ${TOKEN}\n채널: ${(ch.items ?? []).map((c) => `${c.snippet.title} (${c.id})`).join(', ') || '(없음)'}`);
}

// 직접 실행할 때만(youtube-localize.mjs가 accessToken만 가져다 쓸 때는 실행하지 않음)
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
