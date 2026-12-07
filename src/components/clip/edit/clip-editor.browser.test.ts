import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { build } from 'vite';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { createRequire } from 'node:module';
import path from 'node:path';

// 노래책 클립 목록(LiveClipManager)과 편집기를 번들링하고 API·영상·주변 버튼만 대체한다. 서버·DB에 접근하지 않는다.
const stubbed = [
  'ResolvedClipPlayer', 'ClipRangeButton', 'ClipLikeButton', 'ClipShareButton',
  'ClipReportButton', 'ClipSourceLink', 'AddClipToPlaylistButton', 'ChzzkPlayer',
];

describe('songbook clip editor', () => {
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
        name: 'editor-fixture',
        enforce: 'pre',
        resolveId(id) {
          const n = id.replaceAll('\\', '/');
          if (id === 'editor-fixture') return '\0editor-fixture.tsx';
          if (n === 'next-auth/react') return '\0mock-session';
          if (n.endsWith('hooks/useClipLikes')) return '\0mock-likes';
          if (stubbed.some((s) => n.endsWith('/' + s))) return '\0mock-null';
        },
        load(id) {
          if (id === '\0mock-null') return 'export default function Stub() { return null; }';
          if (id === '\0mock-session') return `export function useSession() { return { data: { user: { userId: 'u1', channelId: 'c1', role: 'super_admin' } }, status: 'authenticated' }; }`;
          if (id === '\0mock-likes') return 'export function useBulkClipLikes() { return { loadClipLikes: async () => {} }; }';
          if (id === '\0editor-fixture.tsx') return `
            import React from 'react'; import { createRoot } from 'react-dom/client';
            import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
            import { ClipPlayerProvider } from '@/components/clip/player/ClipPlayerProvider';
            const query = new QueryClient();
            import { ToastProvider } from '${path.resolve('src/components/Toast.tsx').replaceAll('\\', '/')}';
            import { ConfirmProvider } from '${path.resolve('src/components/ConfirmDialog.tsx').replaceAll('\\', '/')}';
            import LiveClipManager from '${path.resolve('src/components/LiveClipManager.tsx').replaceAll('\\', '/')}';
            window.React = React;
            window.YT = { Player: class {
              constructor(node, options) { this.t = 0; this.frame = document.createElement('iframe'); node.replaceWith(this.frame); setTimeout(() => options.events.onReady({ target: this }), 0); }
              getCurrentTime() { return this.t; } seekTo(v) { this.t = v; } getPlayerState() { return 2; }
              playVideo() {} pauseVideo() {} destroy() { this.frame.remove(); }
            }};
            const clip = (id, start, end, date) => ({ _id: id, songId: '64b000000000000000000001', title: 'Hello', artist: 'Adele', platform: 'youtube',
              videoId: 'abcdefghij' + id, videoUrl: 'https://www.youtube.com/watch?v=abcdefghij' + id, sungDate: date,
              startTime: start, endTime: end, addedBy: 'u1', addedByName: '팬', isVerified: false, description: '' });
            function App() {
              const [videos, setVideos] = React.useState([clip('1', 100, 300, '2026-12-01'), clip('2', 500, 760, '2026-11-20')]);
              return <ToastProvider><ConfirmProvider><div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
                <LiveClipManager songId="64b000000000000000000001" songTitle="Hello" songArtist="Adele"
                  songVideos={videos} setSongVideos={setVideos} videosLoading={false} loadSongVideos={async () => {}} />
              </div></ConfirmProvider></ToastProvider>;
            }
            createRoot(document.getElementById('root')).render(<QueryClientProvider client={query}><ClipPlayerProvider><App /></ClipPlayerProvider></QueryClientProvider>);`;
        },
      }],
      build: { write: false, minify: false, rollupOptions: { input: 'editor-fixture', output: { inlineDynamicImports: true } } },
    });
    const output = Array.isArray(result) ? result[0] : result;
    if (!('output' in output)) throw new Error('Unexpected build output');
    javascript = output.output.filter((entry) => entry.type === 'chunk').map((entry) => entry.code).join('\n');
    const require = createRequire(import.meta.url);
    const config = require(path.resolve('tailwind.config.js'));
    css = (await postcss([tailwindcss({ ...config, content: ['./src/components/LiveClipManager.tsx', './src/components/clip/**/*.tsx', './src/app/admin/tabs/live-clips/ClipTimeEditor.tsx', './src/components/clip/range/RangeControls.tsx', './src/components/Toast.tsx', './src/components/ConfirmDialog.tsx'] })]).process('@tailwind base; @tailwind components; @tailwind utilities;', { from: undefined })).css;
    browser = await chromium.launch({ headless: true });
  }, 60000);
  afterAll(async () => { await browser?.close(); });

  async function fixture(width: number) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(5000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const server = { clipDuration: null as number | null, durationReads: 0, updates: [] as unknown[] };
    await page.route('**/*', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.hostname !== 'editor.test') return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script type="module">${javascript}</script></body></html>` });
      if (url.pathname.endsWith('/clip-duration')) {
        if (req.method() === 'PUT') server.clipDuration = req.postDataJSON().clipDuration;
        else server.durationReads += 1;
        return route.fulfill({ json: { success: true, data: { clipDuration: server.clipDuration } } });
      }
      if (url.pathname.startsWith('/api/videos/') && req.method() === 'PUT') {
        server.updates.push(req.postDataJSON());
        return route.fulfill({ json: { success: true, data: { video: req.postDataJSON() } } });
      }
      return route.fulfill({ json: { success: true, data: {} } });
    });
    await page.goto('http://editor.test/');
    return { page, errors, server };
  }

  it('keeps the song default length when moving to another clip or reopening the editor', async () => {
    const { page, errors, server } = await fixture(1280);
    const applyDefault = page.getByRole('button', { name: '곡 기본길이 적용', exact: true });
    await page.getByRole('button', { name: '클립 수정' }).first().click();
    await page.getByRole('button', { name: '이 길이를 곡 기본값으로' }).waitFor();
    expect(await applyDefault.count()).toBe(0);
    await page.getByRole('button', { name: '이 길이를 곡 기본값으로' }).click();
    await applyDefault.waitFor();
    expect(server.clipDuration).toBe(200);
    // 다른 클립으로 넘어가도 남아 있다
    await page.getByRole('button', { name: '다음 클립' }).click();
    await page.getByText('2 / 2', { exact: false }).waitFor();
    expect(await applyDefault.isVisible()).toBe(true);
    await applyDefault.click();
    // 두 번째 클립(500초 시작)에 기본 길이 200초 → 끝 700초, 저장할 변경이 생긴다
    await page.getByText('저장 안 됨', { exact: false }).waitFor();
    await page.getByRole('button', { name: '클립 목록', exact: true }).click();
    await page.getByRole('button', { name: '버리고 나가기', exact: true }).click();
    // 편집기를 닫았다가 다시 열어도(서버에서 다시 읽어) 버튼이 있다
    const reads = server.durationReads;
    await page.getByRole('button', { name: '클립 수정' }).first().click();
    await applyDefault.waitFor();
    expect(server.durationReads).toBeGreaterThan(reads);
    expect(errors).toEqual([]);
    await page.close();
  }, 30000);

  it('shows the saved default even when it was set elsewhere, and saves a multi-line description', async () => {
    const { page, errors, server } = await fixture(390);
    server.clipDuration = 215;
    await page.getByRole('button', { name: '클립 수정' }).first().click();
    await page.getByRole('button', { name: '곡 기본길이 적용', exact: true }).waitFor();
    const description = page.getByPlaceholder('예: 앵콜, 어쿠스틱 버전', { exact: false });
    expect(await description.evaluate((el) => el.tagName)).toBe('TEXTAREA');
    await description.click();
    await page.keyboard.type('앵콜');
    await page.keyboard.press('Enter');
    await page.keyboard.type('어쿠스틱 버전');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await page.getByText('저장했어요', { exact: true }).waitFor();
    expect(server.updates).toEqual([{ description: '앵콜\n어쿠스틱 버전' }]);
    expect(errors).toEqual([]);
    await page.close();
  }, 30000);
});
