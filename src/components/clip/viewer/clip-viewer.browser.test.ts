
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import { build } from 'vite';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { SongVideo } from '@/types';

const songId = '64b000000000000000000001';
const clips = Array.from({ length: 12 }, (_, index) => {
  const day = String(24 - index).padStart(2, '0');
  const videoId = `abcdefgh${String(index + 1).padStart(3, '0')}`;
  return {
    _id: String(index + 1), songId, title: 'Hello', artist: 'Adele', platform: 'youtube',
    videoId, videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
    sungDate: `${2025 - Math.floor(index / 4)}-11-${day}T12:00:00Z`,
    startTime: 10, endTime: index === 0 ? 460 : 50,
    addedBy: 'u1', addedByName: '팬', isVerified: index === 0, isAiVerified: index === 8, likeCount: index,
    description: index === 0 ? '@몰랑님의 댓글로부터 생성되었습니다\n앙코르\n' + '긴 설명입니다. '.repeat(140) : index === 8 ? '게스트와 듀엣' : index === 1 ? '댓글 타임라인 기반 생성' : '',
  } satisfies Omit<SongVideo, 'sungDate'> & { sungDate: string };
});

describe('songbook clip viewer', { timeout: 30_000 }, () => {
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
        name: 'clip-viewer-fixture',
        resolveId(id) {
          if (id === 'clip-viewer-fixture') return '\0clip-viewer-fixture.tsx';
        },
        load(id) {
          if (id !== '\0clip-viewer-fixture.tsx') return;
          return `
            import React from 'react';
            import { createRoot } from 'react-dom/client';
            import { SessionProvider } from 'next-auth/react';
            import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
            import { ToastProvider } from '@/components/Toast';
            import { ConfirmProvider } from '@/components/ConfirmDialog';
            import { ClipPlayerProvider, useClipPlayer } from '@/components/clip/player/ClipPlayerProvider';
            import MiniPlayer from '@/components/clip/player/MiniPlayer';
            import ClipPlayer from '@/components/clip/ClipPlayer';
            import SongCard from '@/components/SongCard';
            import SongDetailModal from '@/components/SongDetailModal';
            import { useSongVideos } from '@/hooks/useSongVideos';
            import { useOverlayHistory } from '@/shared/motion/useOverlayHistory';
            import { hasOverlayAbove } from '@/shared/motion/overlay-stack';

            window.React = React;
            const song = { id: '${songId}', title: 'Hello', artist: 'Adele', sungCount: 99, dateAdded: '2025.01.01', lastSungDate: '2025.11.24' };
            const session = location.search.includes('guest') ? null : {
              user: { userId: 'u1', channelId: 'c1', role: 'super_admin' }, expires: '2099-01-01'
            };
            function App() {
              const [open, setOpen] = React.useState(true);
              const close = React.useCallback(() => setOpen(false), []);
              useOverlayHistory(open, close);
              React.useEffect(() => {
                const onKey = (event) => {
                  if (event.key === 'Escape' && !hasOverlayAbove(document.querySelector('[data-song-sheet]'))) close();
                };
                document.addEventListener('keydown', onKey);
                return () => document.removeEventListener('keydown', onKey);
              }, [close]);
              return <><button onClick={() => setOpen(true)}>곡 상세 열기</button>
                <SongDetailModal song={song} isExpanded={open} onClose={close}
                  isMobileScreen={innerWidth < 768} instant {...useSongVideos(song.id, open)} />
              </>;
            }
            function PlayerIntegration() {
              const { playQueue } = useClipPlayer();
              return <>
                <button onClick={() => playQueue([{ clipId: '2', title: '기존 큐', artist: 'Adele', platform: 'youtube',
                  videoId: 'abcdefgh002', startTime: 10, endTime: 50 }], 0, { shuffle: true })}>기존 큐 재생</button>
                <div data-song-card><SongCard song={song} compact /></div>
                <div data-other-clip className='h-32 w-56'>
                  <ClipPlayer platform='youtube' videoId='abcdefgh099' startTime={0} endTime={50} />
                </div>
                <MiniPlayer />
              </>;
            }
            const query = new QueryClient({ defaultOptions: { queries: { retry: false } } });
            createRoot(document.getElementById('root')).render(
              <SessionProvider session={session} refetchOnWindowFocus={false}>
                <QueryClientProvider client={query}><ToastProvider><ConfirmProvider><ClipPlayerProvider>
                  {location.search.includes('integration') ? <PlayerIntegration /> : <App />}
                </ClipPlayerProvider></ConfirmProvider></ToastProvider></QueryClientProvider>
              </SessionProvider>
            );`;
        },
      }],
      build: { write: false, minify: false, rollupOptions: { input: 'clip-viewer-fixture', output: { codeSplitting: false } } },
    });
    const output = Array.isArray(result) ? result[0] : result;
    if (!('output' in output)) throw new Error('Unexpected build output');
    javascript = output.output.filter((entry) => entry.type === 'chunk').map((entry) => entry.code).join('\n');
    const require = createRequire(import.meta.url);
    const config = require(path.resolve('tailwind.config.js'));
    css = (await postcss([tailwindcss({
      ...config,
      content: ['./src/components/**/*.{ts,tsx}', './src/shared/motion/**/*.{ts,tsx}', './src/app/admin/tabs/live-clips/ClipTimeEditor.tsx'],
    })]).process('@tailwind base; @tailwind components; @tailwind utilities;', { from: undefined })).css;
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => { await browser?.close(); });

  async function fixture(width: number, options: { empty?: boolean; guest?: boolean; blockStorage?: boolean; reducedMotion?: boolean; integration?: boolean; seedQueue?: boolean } = {}) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: options.reducedMotion ? 'reduce' : 'no-preference' });
    page.setDefaultTimeout(5_000);
    const errors: string[] = [];
    const played: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(({ blockStorage }) => {
      if (blockStorage) {
        Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
      }
      const states = { PLAYING: 1, PAUSED: 2, ENDED: 0 };
      class Player {
        position: number;
        private state: number = states.PAUSED;
        constructor(readonly node: Element, private config: {
          videoId: string;
          playerVars: { start: number; autoplay?: number };
          events: { onReady: (event: { target: Player }) => void; onStateChange?: (event: { data: number }) => void };
        }) {
          this.position = config.playerVars.start;
          node.setAttribute('data-video-id', config.videoId);
          node.setAttribute('data-video-state', String(this.state));
          Reflect.set(window, 'fixtureVideo', this);
          setTimeout(() => {
            if (!node.isConnected) return;
            config.events.onReady({ target: this });
            if (config.playerVars.autoplay) this.playVideo();
          }, 0);
        }
        playVideo() { this.setState(states.PLAYING); }
        pauseVideo() { this.setState(states.PAUSED); }
        getPlayerState() { return this.state; }
        private setState(state: number) {
          this.state = state;
          this.node.setAttribute('data-video-state', String(state));
          this.config.events.onStateChange?.({ data: state });
        }
        seekTo(position: number) {
          this.position = position;
          this.node.setAttribute('data-video-position', String(position));
        }
        getCurrentTime() { return this.position; }
        getDuration() { return 800; }
        setVolume() {}
        mute() {}
        unMute() {}
        destroy() { this.node.remove(); }
      }
      window.YT = { Player, PlayerState: states };
    }, { blockStorage: options.blockStorage });
    let respondToList!: () => void;
    const listReady = new Promise<void>((resolve) => { respondToList = resolve; });
    await page.route('**/*', async (route) => {
      const { hostname, pathname, searchParams } = new URL(route.request().url());
      if (hostname !== 'viewer.test') return route.abort();
      if (pathname === '/') return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head>
          <body><div id="root"></div><script type="module">${javascript}</script></body></html>`,
      });
      if (pathname === `/api/songs/${songId}/videos`) {
        await listReady;
        return route.fulfill({ json: { videos: options.empty ? [] : clips } });
      }
      if (pathname === '/api/clips/title') return route.fulfill({ json: { data: { title: '원본 방송 제목' } } });
      if (pathname === '/api/clips/ranges' || pathname.endsWith('/range')) {
        const ids = searchParams.get('ids')?.split(',') ?? [pathname.split('/')[3]];
        const data = clips.filter((clip) => ids.includes(clip._id)).map((clip) => {
          const official = { startTime: clip.startTime, endTime: clip.endTime };
          return { clipId: clip._id, platform: clip.platform, videoId: clip.videoId, sourceVersion: 1, rangeVersion: 1,
            isVerified: clip.isVerified, official, personal: null, effective: { ...official, origin: 'official' }, proposals: [], recommendationId: null };
        });
        return route.fulfill({ json: { success: true, data: pathname.endsWith('/range') ? data[0] : data } });
      }
      if (pathname.endsWith('/play')) {
        played.push(pathname);
        return route.fulfill({ json: { success: true } });
      }
      if (pathname.endsWith('/clip-duration')) return route.fulfill({ json: { success: true, data: { clipDuration: null } } });
      if (pathname === '/api/user/playlists') return route.fulfill({ json: { success: true, playlists: [] } });
      return route.fulfill({ json: { success: true, data: {} } });
    });
    const params = new URLSearchParams();
    if (options.guest) params.set('guest', '1');
    if (options.integration) params.set('integration', '1');
    await page.goto(`http://viewer.test/?${params}`);
    if (options.seedQueue) {
      await page.getByRole('button', { name: '기존 큐 재생' }).click();
      await miniStage(page).locator('[data-video-state="1"]').waitFor();
    }
    if (options.integration) await page.locator('[data-song-card]').getByText('Hello', { exact: true }).click();
    await page.getByRole('button', { name: '라이브클립 (99)', exact: true }).click();
    respondToList();
    await page.getByRole('button', { name: `라이브클립 (${options.empty ? 0 : clips.length})`, exact: true }).waitFor();
    if (!options.empty) await page.locator('[data-clip-video]').getByRole('button', { name: '재생', exact: true }).first().waitFor();
    return { page, played, errors };
  }

  const list = (page: Page) => page.getByRole('region', { name: '클립 목록' });
  const player = (page: Page) => page.locator('[data-clip-video]');
  const miniBar = (page: Page) => page.getByRole('region', { name: '현재 재생 중' });
  const miniStage = (page: Page) => page.locator('.mini-player-stage--compact');
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Hello' });
  const current = (page: Page) => list(page).locator('[aria-current="true"]');
  const autoplay = (page: Page) => page.getByRole('switch', { name: '연속 재생' });
  const largeView = (page: Page) => page.getByRole('button', { name: '크게 보기' });
  const listView = (page: Page) => page.getByRole('button', { name: '목록 보기' });

  async function setVideoPosition(page: Page, position: number) {
    await page.evaluate((time) => Reflect.get(window, 'fixtureVideo').seekTo(time), position);
  }

  it('lays out a 16:9 player beside independently scrolling details and list, with date sorts', async () => {
    const { page, errors } = await fixture(1280);
    try {
      const video = (await player(page).boundingBox())!;
      const rows = (await list(page).boundingBox())!;
      expect(rows.x).toBeGreaterThanOrEqual(video.x + video.width);
      expect(video.width / video.height).toBeCloseTo(16 / 9, 2);
      const nowPlaying = page.getByRole('region', { name: '지금 재생' });
      await nowPlaying.getByText('원본 방송 제목').waitFor();
      expect(await nowPlaying.getByText('앙코르', { exact: false }).evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('pre-line');
      await nowPlaying.getByText('등록 팬').waitFor();
      // 옛 자동 문구는 메모가 아니라 출처로 보여 준다
      await nowPlaying.getByText('@몰랑님의 타임라인 댓글로 만든 클립', { exact: true }).waitFor();
      expect(await nowPlaying.getByText('댓글로부터 생성되었습니다', { exact: false }).count()).toBe(0);
      // 도구: 좋아요는 목록 행에만, 원본 대신 클립 페이지(새 탭)
      const tools = nowPlaying.getByRole('group', { name: '클립 도구' });
      expect(await tools.getByRole('button', { name: /좋아요/ }).count()).toBe(0);
      const clipPage = tools.getByRole('link', { name: '클립 페이지' });
      expect(await clipPage.getAttribute('href')).toBe('/clip/1');
      expect(await clipPage.getAttribute('target')).toBe('_blank');
      await nowPlaying.getByText('검증됨').waitFor();
      await current(page).getByText('7:30', { exact: true }).waitFor();
      const details = nowPlaying.getByText('앙코르', { exact: false }).locator('..');
      await list(page).evaluate((el) => { el.scrollTop = 100; });
      expect(await list(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      expect(await details.evaluate((el) => el.scrollTop)).toBe(0);
      await details.evaluate((el) => { el.scrollTop = 100; });
      expect(await details.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      expect(await player(page).boundingBox()).toEqual(video);
      await list(page).getByRole('button', { name: '오래된순' }).click();
      expect(await current(page).getAttribute('aria-label')).toContain('2023. 11. 13.');
      expect(await list(page).getByText(/^20\d\d년$/).allTextContents()).toEqual(['2023년', '2024년', '2025년']);
      await list(page).getByRole('button', { name: '인기' }).click();
      expect(await list(page).getByText(/^20\d\d년$/).count()).toBe(0);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it('sorts human and AI checks together with their own public notes', async () => {
    const { page } = await fixture(390);
    try {
      const region = list(page);
      const human = region.getByRole('button', { name: '2025. 11. 24. 클립' });
      const ai = region.getByRole('button', { name: '2023. 11. 16. 클립' });
      await human.getByRole('img', { name: '검증됨', exact: true }).waitFor();
      await human.getByText('앙코르', { exact: false }).waitFor();
      await ai.getByText('게스트와 듀엣', { exact: true }).waitFor();
      await region.getByRole('button', { name: '오래된순' }).click();
      await ai.getByRole('img', { name: 'AI로 검증됨' }).waitFor();
      await region.getByRole('button', { name: '검증', exact: true }).click();
      const rows = region.getByRole('button', { name: /클립$/ });
      expect(await rows.nth(0).getAttribute('aria-label')).toContain('2025. 11. 24.');
      expect(await rows.nth(1).getAttribute('aria-label')).toContain('2023. 11. 16.');
      expect(await rows.nth(1).getByText('게스트와 듀엣').isVisible()).toBe(true);
      expect(await region.getByText('댓글 타임라인 기반 생성').count()).toBe(0);
    } finally { await page.close(); }
  });

  it('keeps playback while enlarging and returns by Back, Escape, and the list button', async () => {
    const { page, errors } = await fixture(1280);
    try {
      await current(page).focus();
      await page.keyboard.press('Space');
      await current(page).locator('[data-playing-indicator]').waitFor();
      const normal = (await player(page).boundingBox())!;
      await largeView(page).click();
      await listView(page).waitFor();
      expect(await list(page).isVisible()).toBe(false);
      const large = (await player(page).boundingBox())!;
      expect(large.width).toBeGreaterThan(normal.width);
      expect(large.width / large.height).toBeCloseTo(16 / 9, 2);
      expect(await page.evaluate(() => localStorage.getItem('songbookClipView'))).toBe('large');

      await page.goBack();
      await largeView(page).waitFor();
      await current(page).locator('[data-playing-indicator]').waitFor();
      await largeView(page).click();
      await page.keyboard.press('Escape');
      await largeView(page).waitFor();
      await page.getByRole('dialog', { name: 'Hello' }).waitFor();

      await largeView(page).click();
      await page.reload();
      await listView(page).waitFor();
      await listView(page).click();
      await largeView(page).waitFor();
      expect(await page.evaluate(() => localStorage.getItem('songbookClipView'))).toBe('list');
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it('navigates by buttons and keyboard, guards inputs and overlays, and can edit the selected clip', async () => {
    const { page, errors } = await fixture(1280, { reducedMotion: true });
    try {
      await page.getByRole('button', { name: '다음 클립' }).click();
      await page.getByText('2 / 12', { exact: true }).waitFor();
      await page.getByRole('button', { name: '이전 클립' }).click();
      await page.keyboard.press('ArrowDown');
      await page.getByText('2 / 12', { exact: true }).waitFor();
      await player(page).getByRole('button', { name: '재생', exact: true }).first().waitFor();
      await current(page).focus();
      await page.keyboard.press('Space');
      const bars = current(page).locator('[data-playing-indicator] > span');
      await bars.first().waitFor();
      expect(await bars.first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
      await page.keyboard.press('Space');
      await bars.first().waitFor({ state: 'hidden' });
      await page.keyboard.press('Space');
      await bars.first().waitFor();
      const seek = player(page).getByRole('slider', { name: '재생 위치' });
      await seek.focus();
      await page.keyboard.press('ArrowUp');
      await page.getByText('2 / 12', { exact: true }).waitFor();
      const viewerHistory = await page.evaluate(() => history.state);
      await page.getByRole('button', { name: '재생 구간 조정' }).click();
      const range = page.getByRole('dialog', { name: '재생 구간 조정' });
      const rangeHeading = range.getByRole('heading', { name: '재생 구간 조정' });
      await rangeHeading.waitFor();
      await page.keyboard.press('ArrowDown');
      await page.getByText('2 / 12', { exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await rangeHeading.waitFor({ state: 'hidden' });
      await expect.poll(() => page.evaluate(() => history.state)).toEqual(viewerHistory);
      await page.getByRole('button', { name: '클립 수정' }).click();
      await page.getByRole('button', { name: '클립 목록', exact: true }).waitFor();
      await expect.poll(() => page.evaluate(() => history.state)).not.toEqual(viewerHistory);
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Escape');
      await list(page).waitFor();
      await page.getByText('2 / 12', { exact: true }).waitFor();
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it('announces and cancels the next clip, advances on replay, remembers the switch, and stops at the end', async () => {
    const { page, played, errors } = await fixture(1280);
    try {
      expect(await autoplay(page).getAttribute('aria-checked')).toBe('true');
      await current(page).focus();
      await page.keyboard.press('Space');
      await current(page).locator('[data-playing-indicator]').waitFor();
      await setVideoPosition(page, 452);
      await page.getByRole('status').filter({ hasText: '다음 · 2025.11.23' }).waitFor();
      await expect.poll(() => played).toContain('/api/clips/1/play');
      await page.getByRole('button', { name: '취소', exact: true }).click();
      await setVideoPosition(page, 460);
      await current(page).locator('[data-playing-indicator]').waitFor({ state: 'hidden' });
      await page.getByText('1 / 12', { exact: true }).waitFor();

      await current(page).focus();
      await page.keyboard.press('Space');
      await current(page).locator('[data-playing-indicator]').waitFor();
      await setVideoPosition(page, 452);
      await page.getByRole('status').filter({ hasText: '다음 ·' }).waitFor();
      await setVideoPosition(page, 460);
      await page.getByText('2 / 12', { exact: true }).waitFor();
      await current(page).locator('[data-playing-indicator]').waitFor();

      await autoplay(page).click();
      await setVideoPosition(page, 50);
      await current(page).locator('[data-playing-indicator]').waitFor({ state: 'hidden' });
      await page.getByText('2 / 12', { exact: true }).waitFor();
      await page.reload();
      await autoplay(page).waitFor();
      expect(await autoplay(page).getAttribute('aria-checked')).toBe('false');
      await autoplay(page).click();
      await list(page).getByRole('button', { name: '2023. 11. 13. 클립', exact: true }).click();
      expect(await page.getByRole('button', { name: '다음 클립' }).isDisabled()).toBe(true);
      await player(page).getByRole('button', { name: '재생', exact: true }).first().waitFor();
      await current(page).focus();
      await page.keyboard.press('Space');
      await current(page).locator('[data-playing-indicator]').waitFor();
      await setVideoPosition(page, 50);
      await current(page).locator('[data-playing-indicator]').waitFor({ state: 'hidden' });
      await page.getByText('12 / 12', { exact: true }).waitFor();
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it('pins and folds the player on mobile, keeps the list within 390px, and uses player fullscreen', async () => {
    const { page, errors } = await fixture(390);
    try {
      expect(await largeView(page).isVisible()).toBe(false);
      const stats = page.getByText('99회 불렀어요');
      const tab = page.getByRole('button', { name: '라이브클립 (12)', exact: true });
      expect((await stats.filter({ visible: true }).boundingBox())!.y).toBeLessThan((await tab.boundingBox())!.y);
      const expanded = (await player(page).boundingBox())!;
      expect(expanded.width).toBeGreaterThan(300);
      // 스크롤에 비례해 서서히 — 중간쯤이면 중간 크기, 끝까지 내리면 작은 줄
      await list(page).evaluate((el) => { el.scrollTop = 90; });
      await expect.poll(async () => (await player(page).boundingBox())!.width).toBeLessThan(260);
      const midway = (await player(page).boundingBox())!.width;
      expect(midway).toBeGreaterThan(150);
      await list(page).evaluate((el) => { el.scrollTop = 400; });
      await expect.poll(async () => (await player(page).boundingBox())!.width).toBeLessThan(110);
      expect(await page.getByRole('switch', { name: '연속 재생' }).isVisible()).toBe(false);
      const folded = (await player(page).boundingBox())!;
      expect(folded.y).toBe(expanded.y);
      expect(folded.width / folded.height).toBeCloseTo(16 / 9, 2);
      await page.getByRole('button', { name: '재생', exact: true }).last().click();
      await current(page).locator('[data-playing-indicator]').waitFor();
      await list(page).evaluate((el) => { el.scrollTop = 0; });
      await expect.poll(async () => (await player(page).boundingBox())!.width).toBeGreaterThan(300);
      const tools = page.getByRole('group', { name: '클립 도구' });
      expect(await tools.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

      const fullscreen = player(page).getByRole('button', { name: '전체화면', exact: true });
      await player(page).hover();
      await fullscreen.click();
      await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
      await page.getByRole('button', { name: '전체화면 종료' }).click();
      await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it('keeps the empty guest state and works when browser preferences cannot be stored', async () => {
    const empty = await fixture(390, { empty: true, guest: true });
    try {
      await empty.page.getByText('아직 이 곡의 라이브 클립이 없어요').waitFor();
      await empty.page.getByRole('link', { name: '로그인하고 클립 추가하기' }).waitFor();
      expect(empty.errors).toEqual([]);
    } finally { await empty.page.close(); }

    const blocked = await fixture(1280, { guest: true, blockStorage: true });
    try {
      const { page } = blocked;
      await list(page).getByRole('link', { name: '로그인하고 추가' }).waitFor();
      expect(await page.getByRole('button', { name: '클립 수정' }).count()).toBe(0);
      await largeView(page).click();
      await listView(page).waitFor();
      await autoplay(page).click();
      expect(await autoplay(page).getAttribute('aria-checked')).toBe('false');
      await page.keyboard.press('Escape');
      await largeView(page).waitFor();
      expect(blocked.errors).toEqual([]);
    } finally { await blocked.page.close(); }
  });

  it('exchanges audio focus with the mini player and stops detail for another clip surface', async () => {
    const { page, errors } = await fixture(1280, { integration: true, seedQueue: true });
    try {
      await current(page).press('Space');
      await player(page).locator('[data-video-state="1"]').waitFor();
      await miniStage(page).locator('[data-video-state="2"]').waitFor();

      await miniBar(page).getByRole('button', { name: '재생', exact: true }).press('Space');
      await miniStage(page).locator('[data-video-state="1"]').waitFor();
      await player(page).locator('[data-video-state="2"]').waitFor();

      await current(page).press('Space');
      await player(page).locator('[data-video-state="1"]').waitFor();
      const other = page.locator('[data-other-clip]');
      await other.getByRole('button', { name: '재생', exact: true }).first().press('Enter');
      await other.locator('[data-video-state="1"]').waitFor();
      await player(page).locator('[data-video-state="2"]').waitFor();

      await dialog(page).getByRole('button', { name: '닫기', exact: true }).click();
      await dialog(page).waitFor({ state: 'hidden' });
      await miniBar(page).getByText('기존 큐', { exact: true }).waitFor();
      await miniStage(page).locator('[data-video-id="abcdefgh002"][data-video-state="2"]').waitFor();
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it.each([
    { width: 1280, close: 'button' },
    { width: 390, close: 'Back' },
    { width: 1280, close: 'Escape' },
  ])('hands off only the playing clip at its current position on $close', async ({ width, close }) => {
    const { page, errors } = await fixture(width, { integration: true, seedQueue: true });
    try {
      await player(page).getByRole('button', { name: '재생', exact: true }).first().click();
      await player(page).locator('[data-video-state="1"]').waitFor();
      await miniStage(page).locator('[data-video-state="2"]').waitFor();
      await setVideoPosition(page, 43.25);
      if (close === 'Back') await page.goBack();
      else if (close === 'Escape') await page.keyboard.press('Escape');
      else await dialog(page).getByRole('button', { name: '닫기', exact: true }).click();
      await dialog(page).waitFor({ state: 'hidden' });

      await miniStage(page).locator('[data-video-id="abcdefgh001"][data-video-state="1"][data-video-position="43.25"]').waitFor();
      expect(await page.locator('[data-video-state="1"]').count()).toBe(1);
      expect(await miniBar(page).getByRole('button', { name: '다음 곡' }).isDisabled()).toBe(true);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it('keeps an unopened mini player closed when detail is paused and dismissed', async () => {
    const { page, errors } = await fixture(1280, { integration: true });
    try {
      await current(page).press('Space');
      await current(page).locator('[data-playing-indicator]').waitFor();
      await current(page).press('Space');
      await current(page).locator('[data-playing-indicator]').waitFor({ state: 'hidden' });
      await dialog(page).getByRole('button', { name: '닫기', exact: true }).click();
      await dialog(page).waitFor({ state: 'hidden' });
      expect(await miniBar(page).count()).toBe(0);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it('plays all clips from the overflow menu in displayed order and preserves focused button Space', async () => {
    const { page, errors } = await fixture(1280, { integration: true, seedQueue: true });
    try {
      await autoplay(page).press('Space');
      expect(await autoplay(page).getAttribute('aria-checked')).toBe('false');
      await miniStage(page).locator('[data-video-state="1"]').waitFor();
      expect(await current(page).locator('[data-playing-indicator]').count()).toBe(0);

      await list(page).getByRole('button', { name: '오래된순' }).click();
      const more = list(page).getByRole('button', { name: '클립 목록 더보기' });
      const playAll = page.getByRole('menuitem', { name: '이 곡 클립 모두 재생' });
      expect(await playAll.count()).toBe(0);
      await more.press('Space');
      await playAll.waitFor();
      await page.keyboard.press('Escape');
      await playAll.waitFor({ state: 'hidden' });
      await dialog(page).waitFor();

      await more.click();
      await playAll.waitFor();
      await page.goBack();
      await playAll.waitFor({ state: 'hidden' });
      await dialog(page).waitFor();

      await more.click();
      await playAll.click();
      await miniStage(page).locator('[data-video-id="abcdefgh012"][data-video-state="1"]').waitFor();
      await dialog(page).getByRole('button', { name: '닫기', exact: true }).click();
      await dialog(page).waitFor({ state: 'hidden' });
      await miniBar(page).getByRole('button', { name: '다음 곡' }).click();
      await miniStage(page).locator('[data-video-id="abcdefgh011"][data-video-state="1"]').waitFor();
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

});
