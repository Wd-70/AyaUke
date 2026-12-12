// 밖에서(휴대폰) 로컬 dev 서버의 MV 편집기를 쓰기 위한 통로.
// 비밀 키 문지기(이 스크립트의 작은 프록시) → Cloudflare 임시 터널(cloudflared) → 인터넷.
// dev 서버는 운영 DB에 붙어 있고 편집기 저장 API는 레포 파일을 쓰므로, 키 없이 열지 않는다.
//
// 사용: node scripts/mv/remote.mjs [--port 3001] [--path /mv/<shareId>/edit]
//   → 출력된 주소(…trycloudflare.com/…?key=…)를 휴대폰에서 연다. 첫 방문에 키가 쿠키로 저장되고 주소에서 지워진다.
//   끝낼 때 Ctrl+C(터널도 같이 닫힌다). 키는 실행마다 새로 만든다.
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import net from 'node:net';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const TARGET = Number(arg('port', 3001));
const PATH = arg('path', '/');
const KEY = randomBytes(18).toString('base64url');
const COOKIE = 'mv_remote_key';

const ok = (v) => {
  if (!v) return false;
  const a = Buffer.from(v);
  const b = Buffer.from(KEY);
  return a.length === b.length && timingSafeEqual(a, b);
};
const cookieKey = (req) =>
  (req.headers.cookie ?? '')
    .split(';')
    .map((s) => s.trim().split('='))
    .find(([k]) => k === COOKIE)?.[1];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const qk = url.searchParams.get('key');
  if (qk !== null) {
    if (!ok(qk)) return deny(res);
    url.searchParams.delete('key');
    res.writeHead(302, {
      'Set-Cookie': `${COOKIE}=${KEY}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400`,
      Location: url.pathname + url.search,
    });
    return res.end();
  }
  if (!ok(cookieKey(req))) return deny(res);
  const up = http.request(
    { host: '127.0.0.1', port: TARGET, method: req.method, path: req.url, headers: req.headers },
    (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    },
  );
  up.on('error', () => {
    if (!res.headersSent) res.writeHead(502);
    res.end('dev 서버에 연결할 수 없습니다');
  });
  req.pipe(up);
});

// HMR 웹소켓 등 업그레이드 요청도 키를 확인하고 그대로 잇는다
server.on('upgrade', (req, socket, head) => {
  if (!ok(cookieKey(req))) return socket.destroy();
  const up = net.connect(TARGET, '127.0.0.1', () => {
    up.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`);
    for (let i = 0; i < req.rawHeaders.length; i += 2) up.write(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`);
    up.write('\r\n');
    up.write(head);
    up.pipe(socket).pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

function deny(res) {
  res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('403');
}

server.listen(0, '127.0.0.1', () => {
  const port = server.address().port;
  console.log(`문지기 프록시 127.0.0.1:${port} → dev 127.0.0.1:${TARGET}`);
  const cf = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let shown = false;
  const scan = (buf) => {
    const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(buf));
    if (m && !shown) {
      shown = true;
      const sep = PATH.includes('?') ? '&' : '?';
      console.log(`\n휴대폰에서 열 주소:\n${m[0]}${PATH}${sep}key=${KEY}\n`);
    }
  };
  cf.stdout.on('data', scan);
  cf.stderr.on('data', scan);
  cf.on('exit', (code) => {
    console.log(`cloudflared 종료(${code})`);
    process.exit(code ?? 0);
  });
  const stop = () => {
    cf.kill();
    server.close();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
});
