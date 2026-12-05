import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { build } from 'vite';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { createRequire } from 'node:module';
import path from 'node:path';

// 실제 '클립 추가' 화면을 번들링하고 API·영상만 대체한다. 서버·DB에 접근하지 않는다.
describe('songbook clip creator', () => {
  let browser: Browser;
  let javascript: string;
  let css: string;
  beforeAll(async () => {
    const result = await build({
      configFile: false, logLevel: 'silent',
      oxc: { jsx: { runtime: 'automatic', development: false } },
      resolve: { alias: { '@': path.resolve('src') } },
      define: { 'process.env.NODE_ENV': '"production"' },
      plugins: [{
        name: 'creator-fixture',
        resolveId(id) {
          if (id === 'creator-fixture') return '\0creator-fixture.tsx';
          if (id.replaceAll('\\', '/').endsWith('/components/video/ChzzkPlayer')) return '\0mock-chzzk';
        },
        load(id) {
          if (id === '\0creator-fixture.tsx') return `
            import React from 'react'; import { createRoot } from 'react-dom/client';
            import { ToastProvider } from '${path.resolve('src/components/Toast.tsx').replaceAll('\\', '/')}';
            import Creator from '${path.resolve('src/components/clip/edit/SongbookClipCreator.tsx').replaceAll('\\', '/')}';
            window.React = React;
            window.YT = { Player: class {
              constructor(node, options) { this.t = 0; window.ytPlayer = this; this.frame = document.createElement('iframe'); this.frame.title = '테스트 영상'; node.replaceWith(this.frame); setTimeout(() => options.events.onReady({ target: this }), 0); }
              getCurrentTime() { return this.t; } seekTo(v) { this.t = v; window.lastSeek = v; } getPlayerState() { return 2; }
              playVideo() {} pauseVideo() {} destroy() { this.frame.remove(); }
            }};
            function App() {
              const [open, setOpen] = React.useState(true);
              return <ToastProvider>{open ? <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
                <Creator songId="song" songTitle="When We Were Young" songArtist="Adele"
                  onClose={() => { window.closedCreator = true; setOpen(false); }}
                  onCreated={(v) => { window.created = v; setOpen(false); }} />
              </div> : <p>닫힘</p>}</ToastProvider>;
            }
            createRoot(document.getElementById('root')).render(<App />);`;
          if (id === '\0mock-chzzk') return 'export default function ChzzkPlayer() { return null; }';
        },
      }],
      build: { write: false, minify: false, rollupOptions: { input: 'creator-fixture', output: { inlineDynamicImports: true } } },
    });
    const output = Array.isArray(result) ? result[0] : result;
    if (!('output' in output)) throw new Error('Unexpected build output');
    javascript = output.output.filter((entry) => entry.type === 'chunk').map((entry) => entry.code).join('\n');
    const require = createRequire(import.meta.url);
    const config = require(path.resolve('tailwind.config.js'));
    css = (await postcss([tailwindcss({ ...config, content: ['./src/components/clip/edit/**/*.tsx', './src/app/admin/tabs/live-clips/ClipTimeEditor.tsx', './src/components/clip/range/RangeControls.tsx', './src/components/Toast.tsx', './src/components/ConfirmDialog.tsx', './src/shared/motion/Sheet.tsx'] })]).process('@tailwind base; @tailwind components; @tailwind utilities;', { from: undefined })).css;
    browser = await chromium.launch({ headless: true });
  }, 60000);
  afterAll(async () => { await browser?.close(); });

  async function fixture(width: number) {
    const page = await browser.newPage({ viewport: { width, height: 860 } });
    page.setDefaultTimeout(5000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const posted: unknown[] = [];
    const sources = [
      { platform: 'chzzk', videoId: '100', videoUrl: 'https://chzzk.naver.com/video/100', title: '노래 방송', date: '2026-12-01', thumbnailUrl: '' },
      { platform: 'youtube', videoId: 'abcdefghijk', videoUrl: 'https://www.youtube.com/watch?v=abcdefghijk', title: '[26.11.20] 노래 다시보기', date: '2026-11-20' },
    ];
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'creator.test') return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script type="module">${javascript}</script></body></html>` });
      let data: unknown = {};
      if (url.pathname === '/api/clips/new/sources') data = { sources: url.searchParams.get('q') === '11.20' ? [sources[1]] : sources };
      else if (url.pathname === '/api/clips/new/resolve') data = { source: sources[1], startAt: 3723 };
      else if (url.pathname === '/api/clips/new/context') data = url.searchParams.get('platform') === 'chzzk' ? {
        existing: [{ id: 'e1', startTime: 1000, endTime: 1240, addedByName: '다른 팬', isVerified: true, hidden: false }],
        timeline: [
          { start: 1010, end: null, label: 'Adele - When We Were Young', author: '댓글1', exact: true, clipped: true },
          { start: 5000, end: 5230, label: '아델 - when we were young', author: '댓글2', exact: false, clipped: false },
        ],
        defaultLength: 220,
      } : { existing: [], timeline: [], defaultLength: 220 };
      else if (url.pathname === '/api/songs/song/videos' && route.request().method() === 'POST') {
        posted.push(route.request().postDataJSON());
        return route.fulfill({ status: 201, json: { success: true, data: { video: { _id: 'new', ...route.request().postDataJSON() } } } });
      }
      return route.fulfill({ json: { success: true, data } });
    });
    await page.goto('http://creator.test/');
    return { page, errors, posted };
  }

  it('picks a broadcast, jumps to the timeline line, blocks a duplicate and adds the clip', async () => {
    const { page, errors, posted } = await fixture(1280);
    await page.getByPlaceholder('날짜(11.12)나 방송 제목').fill('11.20');
    await page.getByText('[26.11.20] 노래 다시보기', { exact: true }).waitFor();
    await page.getByPlaceholder('날짜(11.12)나 방송 제목').fill('');
    await page.getByRole('button', { name: /노래 방송/ }).click();
    // 클립이 없는 타임라인 자리가 하나라 그 위치로 맞춰진다
    await page.getByText('위치로 맞췄어요', { exact: false }).waitFor();
    expect(await page.locator('input[type=date]').inputValue()).toBe('2026-12-01');
    const add = page.getByRole('button', { name: '클립 추가', exact: true });
    expect(await add.isEnabled()).toBe(true);
    // 이미 클립이 있는 자리를 고르면 막는다
    await page.getByRole('button', { name: /클립 있음/ }).click();
    await page.getByText('이 구간은 이미 클립이 있어요', { exact: true }).waitFor();
    expect(await add.isDisabled()).toBe(true);
    await page.getByRole('button', { name: /아델 - when we were young/ }).click();
    expect(await add.isEnabled()).toBe(true);
    await page.getByPlaceholder('예: 앵콜, 어쿠스틱, 생일 방송').fill('앵콜');
    await add.click();
    await page.waitForFunction(() => (window as unknown as { created?: unknown }).created);
    expect(posted).toEqual([{ videoUrl: 'https://chzzk.naver.com/video/100', sungDate: '2026-12-01', startTime: 5000, endTime: 5230, description: '앵콜' }]);
    expect(errors).toEqual([]);
    await page.close();
  }, 30000);

  it('asks for the start first and fills the end from the usual length', async () => {
    const { page, errors } = await fixture(1280);
    await page.getByPlaceholder('날짜(11.12)나 방송 제목').fill('11.20');
    await page.getByRole('button', { name: /노래 다시보기/ }).click();
    const add = page.getByRole('button', { name: '클립 추가', exact: true });
    await page.getByText('노래가 시작하는 곳을 정해 주세요', { exact: true }).waitFor();
    expect(await add.isDisabled()).toBe(true);
    await page.waitForFunction(() => (window as unknown as { ytPlayer?: unknown }).ytPlayer);
    await page.evaluate(() => { (window as unknown as { ytPlayer: { t: number } }).ytPlayer.t = 600; });
    await page.getByRole('button', { name: '현재 위치를 시작으로', exact: true }).click();
    await page.getByText('구간으로 추가해요', { exact: false }).waitFor();
    expect(await add.isEnabled()).toBe(true);
    expect(await page.locator('input[type=date]').inputValue()).toBe('2026-11-20');
    expect(errors).toEqual([]);
    await page.close();
  }, 30000);

  it('starts from a pasted link on a phone and asks before leaving', async () => {
    const { page, errors } = await fixture(390);
    await page.getByPlaceholder('치지직 다시보기나 유튜브 링크').fill('https://youtu.be/abcdefghijk?t=1h2m3s');
    await page.getByText('링크의', { exact: false }).waitFor();
    await page.waitForFunction(() => (window as unknown as { lastSeek?: number }).lastSeek !== undefined || document.querySelector('iframe'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await page.getByRole('button', { name: '클립 추가', exact: true }).isEnabled()).toBe(true);
    // 뒤로가기 → 그만둘지 묻고, 계속하면 그대로
    await page.evaluate(() => history.back());
    await page.getByText('클립 추가를 그만둘까요?', { exact: true }).waitFor();
    await page.getByRole('button', { name: '계속 추가', exact: true }).click();
    expect(await page.getByRole('button', { name: '클립 추가', exact: true }).isVisible()).toBe(true);
    await page.getByRole('button', { name: '클립 목록', exact: true }).click();
    await page.getByRole('button', { name: '그만두기', exact: true }).click();
    await page.waitForFunction(() => (window as unknown as { closedCreator?: boolean }).closedCreator);
    expect(errors).toEqual([]);
    await page.close();
  }, 30000);
});
