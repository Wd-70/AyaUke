'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftIcon, ArrowPathIcon, ChatBubbleLeftEllipsisIcon, CheckCircleIcon,
  ClipboardDocumentIcon, ExclamationTriangleIcon, LinkIcon, MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import type { SongVideo } from '@/types';
import ClipTimeEditor from '@/app/admin/tabs/live-clips/ClipTimeEditor';
import type { EditPlayerAdapter } from '@/app/admin/tabs/live-clips/clip-types';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import { useOverlayHistory } from '@/shared/motion/useOverlayHistory';
import { formatPreciseTime } from '@/shared/utils/clip-time';
import EditVideoPlayer from './EditVideoPlayer';
import { clipEditApi, type ClipSource, type CreateContext } from './clip-edit-client';
import { sungDateFor } from '@/shared/utils/stream-date';

/** 같은 공연으로 보는 시작 시각 차이 — 서버 중복 검사와 같다 */
const SAME_PERFORMANCE_SECONDS = 30;
/** 기본 길이를 모를 때 끝 시간을 미리 채우는 길이 */
const FALLBACK_LENGTH = 240;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const prettyDate = (d: string | null) => {
  if (!d) return '날짜 모름';
  const [y, m, day] = d.split('-').map(Number);
  const w = WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return `${y !== new Date().getFullYear() ? `${y}년 ` : ''}${m}월 ${day}일 (${w})`;
};
const looksLikeLink = (s: string) => /(youtube\.com|youtu\.be|chzzk\.naver\.com)\//i.test(s);

interface Draft { startTime: number; endTime: number | null; sungDate: string; description: string }

/**
 * 노래책에서 라이브 클립 추가 — 로그인한 누구나 쓰는 화면.
 * ① 방송 고르기(링크 붙여넣기 / 최근 방송) → ② 댓글 타임라인 추천·플레이어로 구간 정하기 → ③ 추가.
 * 같은 방송의 같은 구간 클립이 있으면 미리 알려 주고 막는다.
 */
export default function SongbookClipCreator({
  songId,
  songTitle,
  songArtist,
  onClose,
  onCreated,
}: {
  songId: string;
  songTitle: string;
  songArtist: string;
  onClose: () => void;
  onCreated: (video: SongVideo) => void;
}) {
  const { showError } = useToast();
  const confirm = useConfirm();
  const [source, setSource] = useState<ClipSource | null>(null);
  const [startAt, setStartAt] = useState(0);
  const [context, setContext] = useState<CreateContext | null>(null);
  const [draft, setDraft] = useState<Draft>({ startTime: 0, endTime: null, sungDate: '', description: '' });
  const [autoNote, setAutoNote] = useState<string | null>(null);
  // 날짜를 직접 고르기 전까지는 구간 시작에 맞춰 '부른 날짜'를 따라 바꾼다
  const [dateTouched, setDateTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [adapter, setAdapter] = useState<EditPlayerAdapter | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // 자동으로 맞춘 시작 위치 — 플레이어가 준비되면 그 자리로 옮긴다
  const pendingSeek = useRef<number | null>(null);
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;
  useEffect(() => {
    if (adapter && pendingSeek.current != null) { adapter.seekTo(pendingSeek.current); pendingSeek.current = null; }
  }, [adapter]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [source]);

  // ── ① 방송 고르기 ──
  const [link, setLink] = useState('');
  const [resolving, setResolving] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sources, setSources] = useState<ClipSource[] | null>(null);
  const [sourcesError, setSourcesError] = useState(false);

  useEffect(() => {
    if (source) return;
    let alive = true;
    setSourcesError(false);
    const timer = setTimeout(() => {
      clipEditApi.recentSources(query.trim())
        .then((list) => { if (alive) setSources(list); })
        .catch(() => { if (alive) { setSources([]); setSourcesError(true); } });
    }, query ? 250 : 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [query, source]);

  const resolveLink = useCallback(async (value: string) => {
    const url = value.trim();
    if (!url) return;
    setResolving(true);
    setLinkError(null);
    try {
      const r = await clipEditApi.resolveSource(url);
      setSource(r.source);
      setStartAt(r.startAt);
    } catch (e) {
      setLinkError(e instanceof Error ? e.message : '링크를 확인하지 못했어요.');
    } finally {
      setResolving(false);
    }
  }, []);

  // 붙여 넣으면 바로 확인
  useEffect(() => {
    if (!looksLikeLink(link)) return;
    const timer = setTimeout(() => { void resolveLink(link); }, 350);
    return () => clearTimeout(timer);
  }, [link, resolveLink]);

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLink(text.trim());
    } catch {
      setLinkError('붙여넣기 권한이 없어요. 입력칸을 길게 눌러 붙여 넣어 주세요.');
    }
  };

  // ── ② 방송을 고르면: 기존 클립·타임라인 추천·기본 길이 ──
  useEffect(() => {
    if (!source) return;
    let alive = true;
    setContext(null);
    setAutoNote(null);
    clipEditApi.createContext(songId, source)
      .then((ctx) => {
        if (!alive) return;
        setContext(ctx);
        const length = ctx.defaultLength ?? FALLBACK_LENGTH;
        const open = ctx.timeline.filter((t) => !t.clipped);
        let start = startAt;
        let end: number | null = startAt > 0 ? startAt + length : null;
        // 링크에 시작 위치가 없고 아직 클립이 없는 타임라인 자리가 하나면 거기로 맞춘다
        if (startAt === 0 && open.length === 1) {
          start = open[0].start;
          end = open[0].end && open[0].end > start + 30 && open[0].end - start < 1200 ? open[0].end : start + length;
          setAutoNote(`댓글 타임라인의 ${formatPreciseTime(start)} 위치로 맞췄어요.`);
          pendingSeek.current = start;
        } else if (startAt > 0) {
          setAutoNote(`링크의 ${formatPreciseTime(startAt)} 위치로 시작을 맞췄어요.`);
        }
        setDraft((d) => ({ ...d, startTime: start, endTime: end, sungDate: sungDateFor(source, start) ?? d.sungDate }));
        if (adapterRef.current && pendingSeek.current != null) { adapterRef.current.seekTo(pendingSeek.current); pendingSeek.current = null; }
      })
      .catch(() => {
        if (!alive) return;
        setContext({ existing: [], timeline: [], defaultLength: null });
        setDraft((d) => ({ ...d, startTime: startAt, endTime: startAt > 0 ? startAt + FALLBACK_LENGTH : null, sungDate: sungDateFor(source, startAt) ?? d.sungDate }));
      });
    return () => { alive = false; };
  }, [source, songId, startAt]);

  const applyTimeline = (start: number, end: number | null) => {
    const length = context?.defaultLength ?? FALLBACK_LENGTH;
    const nextEnd = end && end > start + 30 && end - start < 1200 ? end : start + length;
    setDraft((d) => ({ ...d, startTime: start, endTime: nextEnd }));
    setAutoNote(null);
    adapter?.seekTo(start);
  };

  useEffect(() => {
    if (!source || dateTouched) return;
    const next = sungDateFor(source, draft.startTime);
    if (next) setDraft((d) => (d.sungDate === next ? d : { ...d, sungDate: next }));
  }, [source, draft.startTime, dateTouched]);

  const duplicate = useMemo(
    () => context?.existing.find((c) => Math.abs(c.startTime - draft.startTime) <= SAME_PERFORMANCE_SECONDS) ?? null,
    [context, draft.startTime],
  );
  const invalidRange = draft.endTime != null && draft.endTime <= draft.startTime;
  const blocker = !source ? '방송을 골라 주세요'
    : !context ? '방송 정보를 불러오는 중이에요'
    : duplicate ? '같은 구간 클립이 이미 있어요'
    : draft.endTime == null ? (draft.startTime > 0 ? '끝나는 시간을 정해 주세요' : '노래가 시작하는 곳을 정해 주세요')
    : invalidRange ? '끝나는 시간을 시작보다 뒤로 정해 주세요'
    : !draft.sungDate ? '부른 날짜를 골라 주세요'
    : null;

  // 나가기 — 방송을 골랐으면 한 번 묻는다
  const confirmLeave = async () => {
    if (!source) return true;
    return confirm.confirm({
      title: '클립 추가를 그만둘까요?',
      message: '정한 구간과 내용이 사라져요.',
      confirmText: '그만두기',
      cancelText: '계속 추가',
      type: 'warning',
    });
  };
  const requestClose = () => { void (async () => { if (await confirmLeave()) onClose(); })(); };
  useOverlayHistory(true, requestClose, { guarded: true });

  const changeSource = async () => {
    if (!(await confirmLeave())) return;
    setSource(null);
    setContext(null);
    setStartAt(0);
    setLink('');
    setDraft({ startTime: 0, endTime: null, sungDate: '', description: '' });
    setDateTouched(false);
  };

  const submit = async () => {
    if (!source || blocker) return;
    setSubmitting(true);
    try {
      const video = await clipEditApi.create<SongVideo>(songId, {
        videoUrl: source.videoUrl,
        sungDate: draft.sungDate,
        startTime: Math.round(draft.startTime * 10) / 10,
        endTime: draft.endTime == null ? null : Math.round(draft.endTime * 10) / 10,
        description: draft.description.trim() || undefined,
      });
      onCreated(video);
    } catch (e) {
      showError('클립을 추가하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const section = 'rounded-2xl border border-light-primary/15 bg-white/70 p-3 dark:border-dark-primary/15 dark:bg-gray-900/40 sm:p-4';
  const label = 'mb-1 block text-xs font-medium text-light-text/60 dark:text-dark-text/60';
  const field = 'w-full rounded-xl border border-light-primary/25 bg-white px-3 py-2.5 text-base text-light-text outline-none focus:border-light-accent dark:border-dark-primary/25 dark:bg-gray-800 dark:text-dark-text dark:focus:border-dark-accent sm:text-sm';
  const step = (n: number, text: string, active: boolean, done: boolean) => (
    <li className={`flex items-center gap-1.5 ${active ? 'text-light-text dark:text-dark-text' : 'text-light-text/40 dark:text-dark-text/40'}`}>
      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${done ? 'bg-light-accent text-white dark:bg-dark-accent' : active ? 'border-2 border-light-accent text-light-accent dark:border-dark-accent dark:text-dark-accent' : 'border border-current'}`}>
        {done ? '✓' : n}
      </span>
      {text}
    </li>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* 머리글 */}
        <div className="sticky top-0 z-10 border-b border-light-primary/10 bg-white/95 px-2 py-1.5 backdrop-blur dark:border-dark-primary/10 dark:bg-gray-900/95">
          <div className="flex items-center gap-2">
            <button type="button" onClick={requestClose} disabled={submitting} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-light-text/80 hover:bg-light-primary/10 dark:text-dark-text/80 dark:hover:bg-dark-primary/15">
              <ArrowLeftIcon className="h-4 w-4" aria-hidden />
              클립 목록
            </button>
            <h3 ref={headingRef} tabIndex={-1} className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-light-text outline-none dark:text-dark-text">
              ‘{songTitle}’ 클립 추가
            </h3>
            <span className="min-w-[5.5rem]" aria-hidden />
          </div>
          <ol className="mt-1 flex items-center justify-center gap-4 pb-1 text-xs" aria-label="진행 단계">
            {step(1, '방송', !source, !!source)}
            {step(2, '구간', !!source, !!source && !blocker)}
            {step(3, '추가', !!source && !blocker, false)}
          </ol>
        </div>

        {!source ? (
          /* ── ① 방송 고르기 ── */
          <div className="space-y-4 p-2 pb-4 sm:p-3">
            <div className={section}>
              <label htmlFor="clip-link" className="mb-1.5 block text-sm font-semibold text-light-text dark:text-dark-text">
                다시보기 링크로 시작하기
              </label>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-text/40 dark:text-dark-text/40" aria-hidden />
                  <input
                    id="clip-link"
                    type="url"
                    inputMode="url"
                    value={link}
                    onChange={(e) => { setLink(e.target.value); setLinkError(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void resolveLink(link); } }}
                    placeholder="치지직 다시보기나 유튜브 링크"
                    aria-describedby="clip-link-hint"
                    className={`${field} pl-9`}
                  />
                </div>
                <button type="button" onClick={() => { void pasteFromClipboard(); }} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-light-primary/25 px-3 text-sm text-light-text/80 hover:bg-light-primary/10 dark:border-dark-primary/25 dark:text-dark-text/80 dark:hover:bg-dark-primary/15">
                  <ClipboardDocumentIcon className="h-4 w-4" aria-hidden />
                  붙여넣기
                </button>
              </div>
              <p id="clip-link-hint" className="mt-1.5 text-xs text-light-text/55 dark:text-dark-text/55">
                노래가 시작하는 장면에서 ‘현재 시간 공유’한 링크면 시작 위치가 자동으로 맞춰져요.
              </p>
              {resolving && <p className="mt-2 text-sm text-light-text/70 dark:text-dark-text/70" role="status">방송을 확인하는 중…</p>}
              {linkError && <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">{linkError}</p>}
            </div>

            <div className={section}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-light-text dark:text-dark-text">최근 방송에서 고르기</h4>
                <label className="relative w-full sm:w-64">
                  <span className="sr-only">방송 찾기</span>
                  <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-text/40 dark:text-dark-text/40" aria-hidden />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="날짜(11.12)나 방송 제목" className={`${field} pl-9`} />
                </label>
              </div>
              {sources === null ? (
                <div className="grid gap-2 sm:grid-cols-2" aria-busy="true">
                  {[0, 1, 2, 3].map((i) => <div key={i} className="h-[4.5rem] animate-pulse rounded-xl bg-light-primary/10 dark:bg-dark-primary/15" />)}
                </div>
              ) : sources.length === 0 ? (
                <p className="py-6 text-center text-sm text-light-text/55 dark:text-dark-text/55">
                  {sourcesError ? '방송 목록을 불러오지 못했어요. 링크로 시작해 주세요.' : query ? '맞는 방송이 없어요. 날짜를 11.12처럼 적어 보세요.' : '방송 목록이 비어 있어요.'}
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {sources.map((s) => (
                    <li key={`${s.platform}-${s.videoId}`}>
                      <button
                        type="button"
                        onClick={() => { setStartAt(0); setSource(s); }}
                        className="flex w-full items-center gap-3 rounded-xl border border-transparent p-1.5 text-left transition-colors hover:border-light-primary/25 hover:bg-light-primary/5 dark:hover:border-dark-primary/25 dark:hover:bg-dark-primary/10"
                      >
                        <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-light-primary/15 dark:bg-dark-primary/20">
                          {s.thumbnailUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={s.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                          )}
                          <span className={`absolute bottom-1 left-1 rounded px-1 text-[10px] font-bold text-white ${s.platform === 'chzzk' ? 'bg-emerald-600' : 'bg-red-600'}`}>
                            {s.platform === 'chzzk' ? '치지직' : '유튜브'}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-light-text dark:text-dark-text">{prettyDate(s.date)}</span>
                          <span className="line-clamp-2 text-xs text-light-text/65 dark:text-dark-text/65">{s.title}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          /* ── ② 구간 · ③ 정보 ── */
          <div className="space-y-3 p-2 pb-4 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-3 lg:space-y-0">
            <div className="space-y-3">
              <EditVideoPlayer
                key={`${source.platform}-${source.videoId}`}
                platform={source.platform}
                videoId={source.videoId}
                videoUrl={source.videoUrl}
                startTime={draft.startTime || startAt}
                onAdapter={setAdapter}
                onTime={setCurrentTime}
                onPlaying={setIsPlaying}
                className="w-full"
              />

              {context && context.timeline.length > 0 && (
                <div className={section}>
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-light-text dark:text-dark-text">
                    <ChatBubbleLeftEllipsisIcon className="h-4 w-4 text-light-accent dark:text-dark-accent" aria-hidden />
                    댓글 타임라인에서 찾았어요
                  </p>
                  <ul className="flex flex-wrap gap-2">
                    {context.timeline.map((t) => {
                      const active = Math.abs(t.start - draft.startTime) < 1;
                      return (
                        <li key={t.start}>
                          <button
                            type="button"
                            onClick={() => applyTimeline(t.start, t.end)}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left text-sm transition-colors ${
                              active ? 'border-light-accent bg-light-accent/10 dark:border-dark-accent dark:bg-dark-accent/15' : 'border-light-primary/25 hover:bg-light-primary/10 dark:border-dark-primary/25 dark:hover:bg-dark-primary/15'
                            }`}
                          >
                            <span className="font-mono font-semibold tabular-nums text-light-text dark:text-dark-text">{formatPreciseTime(t.start).replace(/\.0$/, '')}</span>
                            <span className="max-w-[14rem] truncate text-xs text-light-text/60 dark:text-dark-text/60">{t.label}{t.author && ` · ${t.author}`}</span>
                            {t.clipped && <span className="rounded bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">클립 있음</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className={section}>
                <p className={`${label} mb-2`}>구간 <span className="font-normal">— 노래가 시작하는 곳에서 ‘현재 위치를 시작으로’, 끝나는 곳에서 ‘현재 위치를 종료로’</span></p>
                {autoNote && (
                  <p className="mb-2 flex items-center gap-1.5 rounded-xl bg-light-accent/10 px-3 py-2 text-xs text-light-text/80 dark:bg-dark-accent/15 dark:text-dark-text/80" role="status">
                    <CheckCircleIcon className="h-4 w-4 shrink-0 text-light-accent dark:text-dark-accent" aria-hidden />
                    {autoNote} 맞는지 ‘시작부터 10초 듣기’로 확인해 보세요.
                  </p>
                )}
                <ClipTimeEditor
                  previewId={`${source.platform}-${source.videoId}`}
                  startTime={draft.startTime}
                  endTime={draft.endTime}
                  onChange={(patch) => {
                    setAutoNote(null);
                    setDraft((d) => {
                      const next = { ...d, ...patch };
                      // 시작을 찍었는데 끝이 없거나 시작보다 앞이면 이 곡의 보통 길이로 끝을 채운다
                      if (next.startTime !== d.startTime && (next.endTime == null || next.endTime <= next.startTime)) {
                        next.endTime = Math.round((next.startTime + (context?.defaultLength ?? FALLBACK_LENGTH)) * 10) / 10;
                      }
                      return next;
                    });
                  }}
                  adapter={adapter}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  songClipDuration={context?.defaultLength ?? null}
                  mobileControls={narrow}
                />
                {invalidRange && <p className="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">끝나는 시간이 시작 시간보다 뒤여야 해요.</p>}
                {draft.endTime == null && (
                  <p className="mt-2 text-xs text-light-text/60 dark:text-dark-text/60">영상을 노래가 시작하는 곳으로 옮긴 뒤 ‘현재 위치를 시작으로’를 누르세요. 끝은 이 곡의 보통 길이로 채워져요.</p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {/* 고른 방송 */}
              <div className={`${section} flex items-center gap-3`}>
                <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-light-primary/15 dark:bg-dark-primary/20">
                  {source.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={source.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-light-text/50 dark:text-dark-text/50">{source.platform === 'chzzk' ? '치지직 다시보기' : '유튜브'} · {prettyDate(source.date)}</p>
                  <p className="line-clamp-2 text-sm font-medium text-light-text dark:text-dark-text">{source.title}</p>
                </div>
                <button type="button" onClick={() => { void changeSource(); }} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2.5 text-sm text-light-text/70 hover:bg-light-primary/10 dark:text-dark-text/70 dark:hover:bg-dark-primary/15">
                  <ArrowPathIcon className="h-4 w-4" aria-hidden />
                  다른 방송
                </button>
              </div>

              {/* 이미 있는 클립 */}
              {context && context.existing.length > 0 && (
                <div className={`rounded-2xl border p-3 text-sm ${duplicate ? 'border-amber-300/80 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-900/20' : 'border-light-primary/15 bg-white/70 dark:border-dark-primary/15 dark:bg-gray-900/40'}`}>
                  <p className={`flex items-center gap-1.5 font-medium ${duplicate ? 'text-amber-800 dark:text-amber-300' : 'text-light-text dark:text-dark-text'}`}>
                    {duplicate && <ExclamationTriangleIcon className="h-4 w-4" aria-hidden />}
                    {duplicate ? '이 구간은 이미 클립이 있어요' : `이 방송에 ‘${songTitle}’ 클립이 ${context.existing.length}개 있어요`}
                  </p>
                  <ul className="mt-1 space-y-0.5 text-xs text-light-text/65 dark:text-dark-text/65">
                    {context.existing.map((c) => (
                      <li key={c.id} className={duplicate?.id === c.id ? 'font-semibold text-amber-900 dark:text-amber-200' : ''}>
                        {formatPreciseTime(c.startTime)}{c.endTime != null && ` ~ ${formatPreciseTime(c.endTime)}`}
                        {c.addedByName && ` · ${c.addedByName}`}{c.isVerified && ' · 검증됨'}{c.hidden && ' · 재생 불가로 숨김'}
                      </li>
                    ))}
                  </ul>
                  {duplicate && <p className="mt-1.5 text-xs text-amber-900/75 dark:text-amber-200/75">같은 공연을 다시 부른 거라면 시작을 그 공연 위치로 옮겨 주세요.</p>}
                </div>
              )}

              <div className={`${section} space-y-3`}>
                <label className="block">
                  <span className={label}>부른 날짜</span>
                  <input type="date" value={draft.sungDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => { setDateTouched(true); setDraft((d) => ({ ...d, sungDate: e.target.value })); }} className={field} />
                  <span className="mt-1 block text-xs text-light-text/50 dark:text-dark-text/50">
                    {dateTouched ? '직접 고른 날짜예요.'
                      : source.startedAt ? '노래를 부른 시각으로 채웠어요. 자정을 넘겨 불렀으면 다음 날이에요.'
                      : source.date ? '방송 날짜로 채웠어요.' : '방송 날짜를 찾지 못했어요. 직접 골라 주세요.'}
                  </span>
                </label>
                <label className="block">
                  <span className={label}>설명 <span className="font-normal">(선택)</span></span>
                  <textarea value={draft.description} maxLength={500} rows={2} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} className={`${field} min-h-[4rem] resize-y leading-relaxed`} placeholder="예: 앵콜, 어쿠스틱, 생일 방송" />
                </label>
                <p className="text-xs text-light-text/50 dark:text-dark-text/50">
                  {songArtist ? `${songArtist} · ` : ''}추가한 클립은 바로 노래책에 보이고, 관리자가 구간을 확인하면 ‘검증됨’ 표시가 붙어요.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 하단 고정 */}
      <div className="flex shrink-0 items-center gap-2 border-t border-light-primary/15 bg-white/95 px-2 py-2 dark:border-dark-primary/15 dark:bg-gray-900/95">
        <p className="min-w-0 flex-1 truncate px-1 text-xs text-light-text/60 dark:text-dark-text/60" role="status">
          {source ? blocker ?? `${formatPreciseTime(draft.startTime)}${draft.endTime != null ? ` ~ ${formatPreciseTime(draft.endTime)}` : ''} 구간으로 추가해요` : '먼저 방송을 골라 주세요'}
        </p>
        <button
          type="button"
          onClick={() => { void submit(); }}
          disabled={!!blocker || submitting}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-light-accent px-5 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-50 dark:bg-dark-accent"
        >
          {submitting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
          {submitting ? '추가하는 중…' : '클립 추가'}
        </button>
      </div>
    </div>
  );
}
