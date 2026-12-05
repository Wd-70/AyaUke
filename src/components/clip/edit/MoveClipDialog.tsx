'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRightIcon, ArrowLeftIcon, MagnifyingGlassIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import Sheet from '@/shared/motion/Sheet';
import { useToast } from '@/components/Toast';
import { formatPreciseTime } from '@/shared/utils/clip-time';
import {
  clipEditApi, readRecentTargets, rememberTarget, songLabel,
  type MovePreview, type MoveResult, type MoveTarget,
} from './clip-edit-client';

/**
 * 클립을 다른 곡으로 옮기는 창. 곡 고르기 → 확인(따라가는 데이터·겹치는 클립) → 옮기기.
 * 옮긴 뒤 알림의 '되돌리기'로 원래 곡에 다시 옮길 수 있다.
 */
export default function MoveClipDialog({
  open,
  clipIds,
  currentSong,
  reportId,
  onClose,
  onMoved,
}: {
  open: boolean;
  /** 옮길 클립 — 여러 개는 관리자만 */
  clipIds: string[];
  currentSong: { title: string; artist: string };
  /** 신고 처리 중에 옮기면 그 신고도 처리 완료로 */
  reportId?: string;
  onClose: () => void;
  /** 옮김·되돌림 뒤 목록을 새로 고칠 때 */
  onMoved: (result: MoveResult | null) => void;
}) {
  const { showToast, showError, showSuccess } = useToast();
  const [preview, setPreview] = useState<MovePreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MoveTarget[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<MoveTarget | null>(null);
  const [checked, setChecked] = useState<MovePreview['target']>(null);
  const [checking, setChecking] = useState(false);
  const [moving, setMoving] = useState(false);
  const [recent, setRecent] = useState<MoveTarget[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const firstId = clipIds[0];
  const many = clipIds.length > 1;

  // 열 때마다 처음부터
  useEffect(() => {
    if (!open || !firstId) return;
    setPreview(null); setLoadError(null); setQuery(''); setResults(null); setPicked(null); setChecked(null);
    setRecent(readRecentTargets());
    let alive = true;
    clipEditApi.movePreview(firstId)
      .then((p) => { if (alive) setPreview(p); })
      .catch((e: Error) => { if (alive) setLoadError(e.message); });
    return () => { alive = false; };
  }, [open, firstId]);

  // 검색(입력이 멈추면)
  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults(null); setSearching(false); return; }
    setSearching(true);
    let alive = true;
    const timer = setTimeout(() => {
      clipEditApi.searchTargets(q)
        .then((songs) => { if (alive) setResults(songs); })
        .catch(() => { if (alive) setResults([]); })
        .finally(() => { if (alive) setSearching(false); });
    }, 220);
    return () => { alive = false; clearTimeout(timer); };
  }, [query]);

  // 곡을 고르면 겹치는 클립 확인
  useEffect(() => {
    if (!picked || !firstId) return;
    setChecked(null);
    if (many) return; // 여러 개는 클립마다 겹침이 달라 생략
    setChecking(true);
    let alive = true;
    clipEditApi.movePreview(firstId, picked.id)
      .then((p) => { if (alive) setChecked(p.target); })
      .catch(() => { if (alive) setChecked(null); })
      .finally(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, [picked, firstId, many]);

  const currentSongId = preview?.clip.songId;
  const sections = useMemo(() => {
    const skip = (list: MoveTarget[]) => list.filter((s) => s.id !== currentSongId);
    if (results) return [{ title: searching ? '찾는 중…' : `검색 결과 ${skip(results).length}곡`, songs: skip(results), note: null as string | null }];
    const timeline = skip(preview?.suggestions.filter((s) => s.reason === 'timeline') ?? []);
    const artist = skip(preview?.suggestions.filter((s) => s.reason === 'artist') ?? []);
    const seen = new Set([...timeline, ...artist].map((s) => s.id));
    const recentList = skip(recent).filter((s) => !seen.has(s.id));
    return [
      { title: '댓글 타임라인에 적힌 곡', songs: timeline, note: preview?.timelineHint ? `“${[preview.timelineHint.artist, preview.timelineHint.songTitle].filter(Boolean).join(' - ')}”` : null },
      { title: '최근에 옮긴 곡', songs: recentList, note: null },
      { title: `${currentSong.artist}의 다른 곡`, songs: artist, note: null },
    ].filter((s) => s.songs.length > 0);
  }, [results, searching, preview, recent, currentSong.artist, currentSongId]);

  const move = async () => {
    if (!picked) return;
    setMoving(true);
    try {
      const result = await clipEditApi.move(clipIds, picked.id, reportId);
      rememberTarget(result.target);
      onMoved(result);
      onClose();
      showToast({
        type: 'success',
        title: `‘${songLabel(result.target)}’(으)로 옮겼어요`,
        message: many ? `클립 ${result.moved}개 · 좋아요와 플레이리스트는 그대로예요.` : '좋아요와 플레이리스트는 그대로 따라갔어요.',
        action: result.from.length > 0 ? {
          label: '되돌리기',
          onClick: () => {
            void (async () => {
              try {
                for (const f of result.from) await clipEditApi.move(f.clipIds, f.songId);
                onMoved(null);
                showSuccess('되돌렸어요', `‘${result.from.map((f) => f.title).join(', ')}’(으)로 돌아갔어요.`);
              } catch (e) {
                showError('되돌리지 못했어요', e instanceof Error ? e.message : undefined);
              }
            })();
          },
        } : undefined,
      });
    } catch (e) {
      showError('옮기지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setMoving(false);
    }
  };

  const row = (s: MoveTarget) => (
    <li key={s.id}>
      <button
        type="button"
        onClick={() => setPicked(s)}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-light-primary/10 focus-visible:bg-light-primary/10 dark:hover:bg-dark-primary/15 dark:focus-visible:bg-dark-primary/15"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-light-text dark:text-dark-text">{songLabel(s)}</span>
          <span className="block truncate text-xs text-light-text/55 dark:text-dark-text/55">{s.artistAlias || s.artist}</span>
        </span>
        <span className="shrink-0 text-right text-[11px] leading-tight text-light-text/45 dark:text-dark-text/45">
          클립 {s.sungCount}
          {s.lastSungDate && <span className="block">{s.lastSungDate.slice(2).replaceAll('-', '.')}</span>}
        </span>
      </button>
    </li>
  );

  return (
    <Sheet
      open={open}
      onClose={() => { if (!moving) onClose(); }}
      title={picked ? '이 곡으로 옮길까요?' : many ? `클립 ${clipIds.length}개를 어느 곡으로 옮길까요?` : '어느 곡으로 옮길까요?'}
      description={picked ? undefined : preview?.timelineAgrees && preview.timelineHint
        ? `지금은 ‘${currentSong.title}’에 있어요. 댓글 타임라인에도 “${[preview.timelineHint.artist, preview.timelineHint.songTitle].filter(Boolean).join(' - ')}”(으)로 적혀 있어요.`
        : `지금은 ‘${currentSong.title}’에 있어요.`}
      size="md"
    >
      {!picked ? (
        <div>
          <div className="sticky top-0 z-10 bg-white px-5 pb-3 dark:bg-gray-900">
            <label className="relative block">
              <span className="sr-only">곡 검색</span>
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-text/40 dark:text-dark-text/40" />
              <input
                ref={inputRef}
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  const first = sections[0]?.songs[0];
                  if (e.key === 'Enter' && results && first) { e.preventDefault(); setPicked(first); }
                }}
                placeholder="곡명, 가수, 별칭으로 찾기"
                className="w-full rounded-xl border border-light-primary/25 bg-white py-2.5 pl-9 pr-3 text-base text-light-text outline-none focus:border-light-accent dark:border-dark-primary/25 dark:bg-gray-800 dark:text-dark-text dark:focus:border-dark-accent sm:text-sm"
              />
            </label>
          </div>
          <div className="min-h-[14rem] px-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {loadError ? (
              <p className="px-3 py-6 text-center text-sm text-red-600 dark:text-red-400">{loadError}</p>
            ) : !preview && !results ? (
              <div className="space-y-2 px-3 py-2" aria-busy="true">
                {[0, 1, 2].map((i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-light-primary/10 dark:bg-dark-primary/15" />)}
              </div>
            ) : sections.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-light-text/55 dark:text-dark-text/55">
                {results ? '맞는 곡이 없어요. 다른 이름이나 가수로 찾아보세요.' : '위에서 곡을 검색해 주세요.'}
              </p>
            ) : sections.map((section) => (
              <section key={section.title} className="mb-2">
                <h3 className="px-3 pb-1 pt-2 text-xs font-semibold text-light-text/55 dark:text-dark-text/55">
                  {section.title}
                  {section.note && <span className="ml-1 font-normal">{section.note}</span>}
                </h3>
                <ul>{section.songs.map(row)}</ul>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2 rounded-2xl bg-light-primary/10 p-3 dark:bg-dark-primary/15">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-light-text/50 dark:text-dark-text/50">지금</p>
              <p className="truncate text-sm text-light-text/75 line-through decoration-light-text/30 dark:text-dark-text/75">{currentSong.title}</p>
            </div>
            <ArrowRightIcon className="h-4 w-4 shrink-0 text-light-accent dark:text-dark-accent" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-light-text/50 dark:text-dark-text/50">옮길 곡</p>
              <p className="truncate text-sm font-semibold text-light-text dark:text-dark-text">{songLabel(picked)}</p>
              <p className="truncate text-xs text-light-text/55 dark:text-dark-text/55">{picked.artistAlias || picked.artist}</p>
            </div>
          </div>

          <ul className="space-y-1.5 text-sm text-light-text/75 dark:text-dark-text/75">
            <li>
              {many
                ? `클립 ${clipIds.length}개의 좋아요·플레이리스트·메모가 그대로 따라가요.`
                : `좋아요 ${preview?.impact.likes ?? 0}개와 플레이리스트 ${preview?.impact.playlists ?? 0}곳이 그대로 따라가요.`}
            </li>
            <li>두 곡의 부른 횟수와 최근 부른 날은 자동으로 다시 계산돼요.</li>
            <li>구간과 검증 표시는 바뀌지 않아요.</li>
          </ul>

          {checking && <p className="text-xs text-light-text/50 dark:text-dark-text/50">새 곡의 클립과 겹치는지 확인하는 중…</p>}
          {checked && checked.conflicts.length > 0 && (
            <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-3 text-sm dark:border-amber-500/40 dark:bg-amber-900/20">
              <p className="flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                <ExclamationTriangleIcon className="h-4 w-4" aria-hidden />
                이 곡에 같은 방송의 비슷한 구간 클립이 이미 있어요
              </p>
              <ul className="mt-1.5 space-y-0.5 text-xs text-amber-900/80 dark:text-amber-200/80">
                {checked.conflicts.map((c) => (
                  <li key={c.id}>
                    {formatPreciseTime(c.startTime)}{c.endTime != null && ` ~ ${formatPreciseTime(c.endTime)}`}
                    {c.addedByName && ` · ${c.addedByName}`}{c.isVerified && ' · 검증됨'}
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs text-amber-900/70 dark:text-amber-200/70">옮기면 같은 공연 클립이 두 개가 돼요. 하나가 필요 없다면 옮긴 뒤 지워 주세요.</p>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPicked(null)}
              disabled={moving}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-light-primary/25 px-4 text-sm text-light-text/80 hover:bg-light-primary/10 disabled:opacity-50 dark:border-dark-primary/25 dark:text-dark-text/80 dark:hover:bg-dark-primary/15"
            >
              <ArrowLeftIcon className="h-4 w-4" aria-hidden />
              다른 곡
            </button>
            <button
              type="button"
              onClick={() => { void move(); }}
              disabled={moving}
              autoFocus
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-light-accent px-4 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-60 dark:bg-dark-accent"
            >
              {moving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
              {moving ? '옮기는 중…' : many ? `${clipIds.length}개 옮기기` : '옮기기'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
