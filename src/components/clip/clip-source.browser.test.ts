import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { build } from 'vite';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import path from 'node:path';
import type { ClipRangeDTO } from '@/domains/archive/clip-range.policy';
import type { PublicClipDTO } from '@/domains/archive/clip.service';

const entry = 'virtual:clip-source-fixture';
const fixture = `
  import React from 'react';
  import { createRoot } from 'react-dom/client';
  import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
  import { SessionProvider } from 'next-auth/react';
  import { ToastProvider } from '@/components/Toast';
  import { ClipRangeProvider } from '@/components/clip/range/ClipRangeProvider';
  import ClipShareView from '@/components/clip/ClipShareView';

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  createRoot(document.getElementById('root')).render(
    <SessionProvider session={null}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ClipRangeProvider><ClipShareView clip={window.clip} related={[]} /></ClipRangeProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SessionProvider>,
  );
`;

const baseClip: PublicClipDTO = {
  id: '000000000000000000000001', shareId: 'shared', songId: 'song', title: '노래', artist: '가수',
  platform: 'youtube', videoId: 'abcdefghijk', startTime: 100, endTime: 300,
  sungDate: null, sungDateLabel: null, thumbnailUrl: null, description: null,
  uploaderName: '등록자', isVerified: false, available: true, likeCount: 0, playCount: 0,
};

const range: ClipRangeDTO = {
  clipId: baseClip.id, platform: baseClip.platform, videoId: baseClip.videoId,
  sourceVersion: 0, rangeVersion: 0, isVerified: false,
  official: { startTime: 100, endTime: 300 }, personal: null,
  effective: { startTime: 100, endTime: 300, origin: 'original' },
  recommendationId: null, proposals: [],
};

describe('shared clip attribution', () => {
  let browser: Browser;
  let script: string;
  let css: string;

  beforeAll(async () => {
    const built = await build({
      configFile: false, envDir: false, logLevel: 'silent',
      oxc: { jsx: { runtime: 'automatic', development: false } },
      resolve: { alias: { '@': path.resolve('src') } },
      define: { 'process.env': '{}', 'process.env.NODE_ENV': '"production"' },
      plugins: [{
        name: 'clip-source-fixture',
        enforce: 'pre',
        resolveId(id, importer) {
          if (id.endsWith(entry)) return '\0clip-source-fixture.tsx';
          if (id === '../ClipPlayer' && importer?.endsWith('ResolvedClipPlayer.tsx')) return '\0clip-source-media.tsx';
        },
        load(id) {
          if (id === '\0clip-source-fixture.tsx') return { code: fixture, moduleType: 'tsx' };
          if (id === '\0clip-source-media.tsx') return { moduleType: 'tsx', code: `
            import { forwardRef } from 'react';
            export default forwardRef(function Player({ posterDescription }) {
              return <div className="aspect-video" data-testid="video" data-note={posterDescription ?? ''} />;
            });
          ` };
        },
      }],
      build: { write: false, lib: { entry, formats: ['iife'], name: 'ClipSourceTest' }, minify: false },
    });
    const chunks = (Array.isArray(built) ? built : [built]).flatMap((item) => 'output' in item ? item.output : []);
    script = chunks.filter((item) => item.type === 'chunk').map((item) => item.code).join('\n');
    css = (await postcss([tailwindcss({ content: [
      './src/components/clip/ClipShareView.tsx', './src/components/clip/ClipSourceDetails.tsx',
    ] })]).process('@tailwind base; @tailwind components; @tailwind utilities;', { from: undefined })).css;
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => { await browser?.close(); });

  it.each([
    {
      name: 'legacy timeline with a multi-line note',
      clip: { description: '@몰랑-b3q님의 댓글로부터 생성되었습니다\n앵콜\n어쿠스틱' },
      attribution: '@몰랑-b3q님의 타임라인 댓글로 만든 클립',
      note: '앵콜\n어쿠스틱',
    },
    {
      name: 'legacy parser with no note',
      clip: { description: '타임스탬프 파서로 자동 등록 (9:57)' },
      attribution: '타임스탬프 파서로 만든 클립',
      note: '',
    },
    {
      name: 'stored source and independent note',
      clip: { source: { kind: 'songbook', commentAuthor: '@팬' } as const, description: '생일 방송' },
      attribution: '노래책에서 만든 클립 · 타임라인 댓글 @팬',
      note: '생일 방송',
    },
  ])('shows $name', async ({ clip, attribution, note }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
    try {
      await page.addInitScript((value) => { Object.assign(window, { clip: value }); }, { ...baseClip, ...clip });
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (url.hostname !== 'clip-source.test') return route.abort();
        if (url.pathname === '/') {
          return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `
            <!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
            <style>${css}</style><div id="root"></div><script>${script.replaceAll('</script', '<\\/script')}</script>
          ` });
        }
        if (url.pathname === '/api/clips/ranges') {
          return route.fulfill({ json: { success: true, data: [range] } });
        }
        return route.fulfill({ status: 404 });
      });

      await page.goto('http://clip-source.test/');
      await expect.poll(async () => ({
        visible: await page.getByText(attribution, { exact: true }).isVisible(),
        errors,
      }), { timeout: 5000 }).toEqual({ visible: true, errors: [] });
      expect(await page.getByTestId('video').getAttribute('data-note', { timeout: 5000 })).toBe(note);
      expect(await page.getByText(/님의 댓글로부터 생성되었습니다|타임스탬프 파서로 자동 등록/).count()).toBe(0);
      if (note) {
        const noteElement = page.getByText(note, { exact: true });
        expect(await noteElement.textContent()).toBe(note);
        expect(await noteElement.evaluate((element) => getComputedStyle(element).whiteSpace)).toBe('pre-line');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  }, 15_000);
});
