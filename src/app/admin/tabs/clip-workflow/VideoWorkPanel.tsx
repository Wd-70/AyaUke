"use client";

/**
 * 한 영상의 클립 만들기 작업 패널 (치지직/유튜브 공통).
 * 댓글 확인 → 파싱 → 곡 매칭(자동/수동) → 시간 미세조정 → 클립 생성.
 * 항목 변경은 ParsedTimeline(DB)에 바로 반영(레거시 타임라인 파싱 탭과 일관).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { matchSongs } from "@/shared/utils/song-match";
import ItemEditor from "./ItemEditor";
import AiTimingBadge from './AiTimingBadge';
import MobileItemNavigation, { useItemNavigation } from './MobileItemNavigation';
import { WorkspaceActions } from './WorkflowWorkspace';
import CreatedClipsReview from "./CreatedClipsReview";
import { fmt } from "./itemUtils";
import { saveWorkflowItem, workflowRequest } from './workflow-client';
import type { Platform, WorkflowVideo, WorkflowItem, WorkflowSong, WorkflowComment, VideoDetail } from "./types";

/** '매칭 없는 항목 숨기기' 선택 — 브라우저에 영상별로 기억 */
function readHideUnmatched(key: string): boolean {
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}

interface Props {
  platform: Platform;
  video: WorkflowVideo;
  songs: WorkflowSong[];
  songsById: Map<string, WorkflowSong>;
  onStatusRefresh: () => void | Promise<void>;
}

export default function VideoWorkPanel({ platform, video, songs, songsById, onStatusRefresh }: Props) {
  const [comments, setComments] = useState<WorkflowComment[]>([]);
  const [items, setItems] = useState<WorkflowItem[]>([]);
  const [existingClips, setExistingClips] = useState<{ songId: string; startTime: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [recollecting, setRecollecting] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const autoMatchedRef = useRef<Set<string>>(new Set()); // 영상별 자동매칭 1회 가드
  // 부모에서 플랫폼·영상 ID를 key로 사용하므로 영상 전환마다 새 설정을 읽는다.
  const hideUnmatchedKey = `clipWorkflowHideUnmatched:${platform}:${video.videoId}`;
  const [hideUnmatched, setHideUnmatched] = useState(() => readHideUnmatched(hideUnmatchedKey));
  const hideUnmatchedRef = useRef(hideUnmatched);
  hideUnmatchedRef.current = hideUnmatched;
  // 매칭 없는 항목(미매칭·비곡) 숨기기. 지금 고른 항목은 편집 중 매칭을 풀어도 목록에서 사라지지 않게 남긴다.
  const visibleItems = useMemo(
    () => (hideUnmatched ? items.filter((it) => it.matchedSongId || it.id === selectedId) : items),
    [items, hideUnmatched, selectedId],
  );
  const unmatchedCount = useMemo(() => items.filter((it) => !it.matchedSongId).length, [items]);
  const navigation = useItemNavigation(visibleItems, selectedId, setSelectedId);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await workflowRequest<{ data: VideoDetail }>(`/api/admin/clip-workflow/video?platform=${platform}&videoId=${encodeURIComponent(video.videoId)}`);
      setComments(res.data.comments);
      setItems(res.data.items);
      setExistingClips(res.data.existingClips || []);
      const first = hideUnmatchedRef.current ? res.data.items.find((it) => it.matchedSongId) : res.data.items[0];
      setSelectedId((prev) => res.data.items.some((it) => it.id === prev) ? prev : first?.id ?? null);
    } finally {
      setLoading(false);
    }
  }, [platform, video.videoId]);

  useEffect(() => { void loadDetail().catch((error) => setResult(error.message)); }, [loadDetail]);

  // 항목 단건 PATCH + 로컬 반영
  const patchItem = useCallback(async (id: string, body: Record<string, unknown>, optimistic?: Partial<WorkflowItem>) => {
    if (optimistic) setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...optimistic } : it)));
    try {
      const { item, latest } = await saveWorkflowItem(id, body);
      if (latest) setItems((prev) => prev.map((it) => it.id === id ? item : it));
      try { await onStatusRefresh(); } catch { setResult('저장됨 · 목록 갱신 실패'); }
    } catch (error) {
      setResult(error instanceof Error ? error.message : '저장 실패');
      throw error;
    }
  }, [loadDetail, onStatusRefresh]);

  // ── 자동 매칭 (영상 로드 후 1회, 고신뢰도만) ──
  useEffect(() => {
    if (loading || items.length === 0 || songs.length === 0) return;
    if (autoMatchedRef.current.has(video.videoId)) return;
    autoMatchedRef.current.add(video.videoId);

    const toAssign: { id: string; songId: string }[] = [];
    for (const it of items) {
      if (it.matchedSongId || it.isExcluded || !it.isRelevant) continue;
      const best = matchSongs(it.artist, it.songTitle, songs, { minConfidence: 0.85, limit: 1 })[0];
      if (best) toAssign.push({ id: it.id, songId: best.songId });
    }
    if (toAssign.length === 0) return;
    // 모든 저장이 끝난 후 한 번만 통계를 갱신한다. 실패를 성공 건수에 넣지 않는다.
    void (async () => {
      const outcomes = await Promise.allSettled(toAssign.map(async (a) => {
        const { item, latest } = await saveWorkflowItem(a.id, { matchedSongId: a.songId });
        if (latest) setItems((prev) => prev.map((it) => it.id === item.id ? item : it));
      }));
      const failed = outcomes.filter((r) => r.status === 'rejected').length;
      setResult(`자동 매칭 ${outcomes.length - failed}곡${failed ? ` · 저장 실패 ${failed}곡 (다시 파싱으로 재시도)` : ''}`);
      try { await onStatusRefresh(); }
      catch { setResult('자동 매칭 후 목록 갱신 실패. 다시 불러와주세요.'); }
    })();
  }, [loading, items, songs, video.videoId, onStatusRefresh]);

  const selected = items.find((it) => it.id === selectedId) || null;

  const toggleHideUnmatched = () => {
    const next = !hideUnmatched;
    setHideUnmatched(next);
    try {
      if (next) localStorage.setItem(hideUnmatchedKey, "1");
      else localStorage.removeItem(hideUnmatchedKey);
    } catch { /* 기억만 못 할 뿐 */ }
    // 숨기는 순간 고른 항목이 매칭 없는 항목이면 첫 매칭 항목으로 옮긴다
    if (next && selected && !selected.matchedSongId) setSelectedId(items.find((it) => it.matchedSongId)?.id ?? null);
  };

  const parse = async () => {
    setParsing(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/clip-workflow/parse", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, videoId: video.videoId }),
      }).then((r) => r.json());
      if (res.success) {
        autoMatchedRef.current.delete(video.videoId); // 재파싱 후 자동매칭 다시 허용
        await loadDetail();
        await onStatusRefresh();
        setResult(`파싱: 새 항목 ${res.data.createdItems}개 (중복 ${res.data.skippedExisting})`);
      } else setResult(res.error?.message || "파싱 실패");
    } catch (error) {
      setResult(error instanceof Error ? error.message : '파싱 실패');
    } finally {
      setParsing(false);
    }
  };


  // 이 영상의 댓글만 다시 수집 (치지직=chzzk-sync / 유튜브=youtube-comments 단일 영상 액션).
  // 수집 후 파싱은 별도(새 타임라인 댓글은 '다시 파싱'을 눌러야 항목이 된다).
  const recollect = async () => {
    setRecollecting(true);
    setResult(null);
    try {
      const req =
        platform === "chzzk"
          ? { endpoint: "/api/chzzk-sync", body: { action: "sync-video-comments", videoNo: Number(video.videoId) } }
          : { endpoint: "/api/youtube-comments", body: { action: "sync-video", videoId: video.videoId } };
      const res = await fetch(req.endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req.body),
      }).then((r) => r.json());
      if (res.success) {
        const nc = res.data?.newComments ?? 0;
        await loadDetail();
        await onStatusRefresh();
        setResult(nc > 0 ? `새 댓글 ${nc}개 수집 — 새 타임라인이면 '다시 파싱'하세요.` : "새 댓글이 없습니다.");
      } else {
        setResult(res.error?.message || res.error || "댓글 수집 실패");
      }
    } catch {
      setResult("댓글 수집 중 오류");
    } finally {
      setRecollecting(false);
    }
  };

  // 항목별 클립 생성 여부: 같은 곡 + 시작시각 ±30초(bulk 중복 기준) 클립이 있으면 생성됨
  const clippedItemIds = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      if (!it.matchedSongId) continue;
      const has = existingClips.some(
        (c) => c.songId === it.matchedSongId && Math.abs(c.startTime - it.startTimeSeconds) <= 30,
      );
      if (has) set.add(it.id);
    }
    return set;
  }, [items, existingClips]);

  // 원본 댓글에서 시작시각 → 그 줄(이모지 마커 포함) 매핑 — 제외 곡 검증용
  const originalLineByTime = useMemo(() => {
    const toSec = (t: string) => { const p = t.split(":").map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
    const map = new Map<number, string>();
    for (const c of comments) {
      for (const line of c.content.split("\n")) {
        const m = line.match(/^\s*(\d{1,2}:\d{2}(?::\d{2})?)\s/);
        if (!m) continue;
        const sec = toSec(m[1]);
        if (!map.has(sec)) map.set(sec, line.trim());
      }
    }
    return map;
  }, [comments]);

  const originalLine = (start: number): string | null => {
    if (originalLineByTime.has(start)) return originalLineByTime.get(start)!;
    for (let d = 1; d <= 2; d++) {
      if (originalLineByTime.has(start - d)) return originalLineByTime.get(start - d)!;
      if (originalLineByTime.has(start + d)) return originalLineByTime.get(start + d)!;
    }
    return null;
  };

  const stats = useMemo(() => {
    const relevant = items.filter((i) => i.isRelevant && !i.isExcluded).length;
    const matched = items.filter((i) => i.matchedSongId).length;
    const verified = items.filter((i) => i.isTimeVerified).length;
    const generatable = items.filter((i) => i.matchedSongId && !i.isExcluded).length;
    return { relevant, matched, verified, generatable };
  }, [items]);

  const createClips = async () => {
    const targets = items.filter((i) => i.matchedSongId && !i.isExcluded);
    if (targets.length === 0) { setResult("생성할 클립이 없습니다."); return; }
    const clips = targets.map((it) => ({
      songId: it.matchedSongId!,
      videoUrl: it.videoUrl,
      sungDate: video.date,
      startTime: Math.round(it.startTimeSeconds),
      endTime: it.endTimeSeconds != null ? Math.round(it.endTimeSeconds) : undefined,
      description: it.customDescription,
      source: { kind: 'timeline', commentAuthor: it.commentAuthor.trim() || undefined, timelineItemId: it.id, timelinePlatform: it.platform },
      isVerified: it.isTimeVerified, // 검증 상태 항목은 검증된 클립으로 생성
    }));
    setCreating(true);
    setResult(null);
    try {
      const res = await workflowRequest<{ results?: { success?: number; duplicates?: number; failed?: number } }>("/api/admin/clips/bulk", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clips }),
      });
      const r = res.results || {};
      setResult(`생성 성공 ${r.success ?? 0} · 중복 ${r.duplicates ?? 0} · 실패 ${r.failed ?? 0}`);
      await loadDetail();
      await onStatusRefresh();
    } catch {
      setResult("생성 중 오류가 발생했습니다.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 헤더 + 통계 + 파싱 */}
      <div className={`${navigation.listClass} flex items-start justify-between gap-3 flex-wrap`}>
        <div>
          <h2 className="text-lg font-bold text-light-text dark:text-dark-text">{video.title}</h2>
          <p className="text-xs text-light-text/60 dark:text-dark-text/60">
            {video.date} · {platform === "chzzk" ? `치지직 ${video.videoId}` : `유튜브 ${video.videoId}`} · 댓글 {video.timelineCommentCount}
          </p>
          <p className="text-xs text-light-text/70 dark:text-dark-text/70 mt-1">
            파싱 {items.length} · 관련 {stats.relevant} · 매칭 {stats.matched} · 검증 {stats.verified} · 생성가능 {stats.generatable} · 기존클립 {video.clipCount}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={recollect}
            disabled={recollecting || parsing}
            title="이 영상의 댓글만 다시 수집(새 타임라인 댓글 반영 후 '다시 파싱')"
            className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-light-primary/20 dark:border-dark-primary/20 text-light-text/70 dark:text-dark-text/70 hover:border-light-accent/40 disabled:opacity-50"
          >
            {recollecting && <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />}
            {recollecting ? "수집 중..." : "댓글 다시 수집"}
          </button>
          <button
            onClick={parse}
            disabled={parsing || recollecting}
            className="text-sm px-3 py-1.5 rounded-lg border border-light-primary/20 dark:border-dark-primary/20 text-light-text/70 dark:text-dark-text/70 hover:border-light-accent/40 disabled:opacity-50"
          >
            {parsing ? "파싱 중..." : items.length ? "다시 파싱" : "댓글 파싱"}
          </button>
        </div>
      </div>

      <MobileItemNavigation navigation={navigation} />
      {loading && items.length === 0 ? (
        <div className="p-8 text-center text-sm text-light-text/50">불러오는 중...</div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-sm text-light-text/50">파싱된 타임라인이 없습니다. &lsquo;댓글 파싱&rsquo;을 눌러주세요.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[19rem_minmax(0,1fr)] gap-4">
          {/* 우(시각): 플레이어 + 시간편집 + 선택 매칭 (공용 ItemEditor) */}
          <div className={`${navigation.editorClass} min-w-0 lg:order-2`}>
            {selected ? (
              <ItemEditor
                ref={navigation.editor}
                active={navigation.active && !showReview}
                item={selected}
                songs={songs}
                songsById={songsById}
                originalLine={originalLine(selected.startTimeSeconds)}
                onPatch={patchItem}
              />
            ) : (
              <p className="text-sm text-light-text/50 p-8 text-center">항목을 선택하세요.</p>
            )}
          </div>

          {/* 좌(목록): 타임라인 — 좁게 */}
          <div className={`${navigation.listClass} border border-light-primary/20 dark:border-dark-primary/20 rounded-lg overflow-hidden flex flex-col lg:order-1 lg:max-h-[78vh]`}>
            <div className="flex items-center justify-between gap-2 border-b border-light-primary/15 px-2.5 py-1 text-xs dark:border-dark-primary/15">
              <span className="text-light-text/60 dark:text-dark-text/60 tabular-nums">
                {hideUnmatched && items.length > visibleItems.length ? `${visibleItems.length}개 표시 · ${items.length - visibleItems.length}개 숨김` : `항목 ${items.length}개`}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={hideUnmatched}
                onClick={toggleHideUnmatched}
                title="이 영상에서 곡이 매칭되지 않은 항목(미매칭·비곡)을 숨깁니다. 이 브라우저에 영상별로 저장되며, 클립 생성에는 영향이 없어요."
                className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-light-text/75 hover:text-light-text dark:text-dark-text/75 dark:hover:text-dark-text"
              >
                <span aria-hidden className={`relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors ${hideUnmatched ? "bg-light-accent dark:bg-dark-accent" : "bg-light-text/20 dark:bg-dark-text/25"}`}>
                  <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform ${hideUnmatched ? "translate-x-3.5" : "translate-x-0.5"}`} />
                </span>
                매칭 없는 항목 숨기기 <span className="tabular-nums text-light-text/50 dark:text-dark-text/50">({unmatchedCount})</span>
              </button>
            </div>
            <div className="lg:overflow-y-auto">
              {visibleItems.length === 0 && (
                <div className="p-6 text-center text-xs text-light-text/55 dark:text-dark-text/55">
                  <p>매칭된 항목이 없어요.</p>
                  <button type="button" onClick={toggleHideUnmatched} className="mt-2 rounded-lg px-3 py-1.5 font-medium text-light-accent hover:underline dark:text-dark-accent">숨긴 항목 {items.length}개 모두 보기</button>
                </div>
              )}
              {visibleItems.map((it) => {
                const isSel = it.id === selectedId;
                const m = it.matchedSongId ? songsById.get(it.matchedSongId) : undefined;
                const clipped = clippedItemIds.has(it.id);
                return (
                  <div key={it.id} onClick={() => navigation.open(it.id)} className={`px-2.5 py-1.5 text-sm cursor-pointer border-b border-light-primary/10 dark:border-dark-primary/10 ${isSel ? "bg-light-accent/10 dark:bg-dark-accent/10" : "hover:bg-light-primary/5 dark:hover:bg-dark-primary/5"} ${it.isExcluded ? "opacity-40" : ""}`}>
                    {/* 1줄: 시간 + 상태 뱃지/토글 */}
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-light-text/55 dark:text-dark-text/55 shrink-0">{fmt(it.startTimeSeconds)}~{fmt(it.endTimeSeconds)}</span>
                      {clipped && <span className="text-[10px] px-1 rounded bg-green-500/15 text-green-600 dark:text-green-400 shrink-0" title="이 타임라인으로 생성된 클립이 있음">클립됨</span>}
                      <span className="flex-1" />
                      {m ? <span className="text-[11px] text-green-600 dark:text-green-400 shrink-0" title={`${m.artist} - ${m.title}`}>✓곡</span>
                        : it.isRelevant ? <span className="text-[11px] text-amber-600 dark:text-amber-400 shrink-0">미매칭</span>
                        : <span className="text-[11px] text-light-text/30 shrink-0">비곡</span>}
                      <button onClick={(e) => { e.stopPropagation(); void patchItem(it.id, { isTimeVerified: !it.isTimeVerified }, { isTimeVerified: !it.isTimeVerified }).catch(() => {}); }} className={`min-h-11 min-w-11 lg:min-h-0 lg:min-w-0 text-[11px] shrink-0 ${it.isTimeVerified ? "text-blue-500" : "text-light-text/30 hover:text-blue-500"}`} title="시간 검증 토글">✔</button>
                      <button onClick={(e) => { e.stopPropagation(); void patchItem(it.id, { isExcluded: !it.isExcluded }, { isExcluded: !it.isExcluded }).catch(() => {}); }} className="min-h-11 min-w-11 lg:min-h-0 lg:min-w-0 text-[11px] text-light-text/40 hover:text-red-500 shrink-0" title={it.isExcluded ? "포함" : "제외"}>{it.isExcluded ? "↩" : "✕"}</button>
                    </div>
                    {/* 2줄: 가수 - 곡명 */}
                    <AiTimingBadge item={it} />
                    <div className="truncate text-light-text dark:text-dark-text leading-snug">{it.artist} - {it.songTitle}</div>
                    <button type="button" onClick={(event) => { event.stopPropagation(); navigation.open(it.id); }} className="lg:hidden min-h-11 w-full text-left text-sm text-light-text dark:text-dark-text" aria-label={`${it.artist} - ${it.songTitle} 편집`}>편집 →</button>
                    {isSel && !navigation.mobile && (
                      <div className="flex gap-1.5 mt-1" onClick={(e) => e.stopPropagation()}>
                        <input defaultValue={it.artist} onBlur={(e) => { const v = e.target.value.trim(); if (v !== it.artist) void patchItem(it.id, { artist: v }, { artist: v }).catch(() => {}); }} className="flex-1 min-w-0 text-xs rounded border border-light-primary/20 dark:border-dark-primary/20 bg-white dark:bg-gray-800 px-1.5 py-0.5" placeholder="가수" />
                        <input defaultValue={it.songTitle} onBlur={(e) => { const v = e.target.value.trim(); if (v !== it.songTitle) void patchItem(it.id, { songTitle: v }, { songTitle: v }).catch(() => {}); }} className="flex-1 min-w-0 text-xs rounded border border-light-primary/20 dark:border-dark-primary/20 bg-white dark:bg-gray-800 px-1.5 py-0.5" placeholder="곡명" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <MobileItemNavigation navigation={navigation} footer />

      {/* 생성 */}
      <WorkspaceActions hidden={navigation.editing}>
      <div className={`${navigation.listClass} flex flex-wrap items-center gap-3 [&_button]:min-h-11`}>
        <button onClick={createClips} disabled={creating || stats.generatable === 0} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-light-accent to-light-purple dark:from-dark-accent dark:to-dark-purple text-white font-medium hover:shadow-lg disabled:opacity-50 transition-all">
          {creating ? "생성 중..." : `클립 생성 (${stats.generatable}곡)`}
        </button>
        {video.clipCount > 0 && (
          <button onClick={() => setShowReview(true)} className="px-3 py-2 text-sm rounded-lg border border-light-primary/20 dark:border-dark-primary/20 text-light-text/70 dark:text-dark-text/70 hover:border-light-accent/40">
            생성된 클립 보기 ({video.clipCount})
          </button>
        )}
        {result && <span className="text-sm text-light-text/70 dark:text-dark-text/70">{result}</span>}
      </div>
      </WorkspaceActions>

      {showReview && (
        <CreatedClipsReview
          query={`videoId=${encodeURIComponent(video.videoId)}`}
          title={`${video.title} — 생성된 클립`}
          onClose={() => setShowReview(false)}
          onChanged={async () => { await loadDetail(); await onStatusRefresh(); }}
        />
      )}

      {/* 원본 타임라인 댓글 (맨 아래, 기본 닫힘) */}
      <div className={`${navigation.listClass} rounded-2xl border border-light-primary/20 bg-white/80 shadow-sm dark:border-dark-primary/20 dark:bg-gray-900/70`}>
        <button onClick={() => setShowComments((v) => !v)} className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-light-text dark:text-dark-text">
          <span>원본 타임라인 댓글 ({comments.length})</span>
          <span className="text-light-text/50">{showComments ? "▲" : "▼"}</span>
        </button>
        {showComments && (
          <div className="px-3 pb-3 space-y-3 lg:max-h-72 lg:overflow-y-auto">
            {comments.length === 0 && <p className="text-xs text-light-text/50">댓글이 없습니다.</p>}
            {comments.map((c, i) => (
              <div key={i}>
                <div className="text-xs text-light-text/60 dark:text-dark-text/60 mb-1">{c.author} · {c.publishedAt ? new Date(c.publishedAt).toLocaleString("ko-KR") : ""}</div>
                <pre className="text-xs text-light-text/80 dark:text-dark-text/80 whitespace-pre-wrap font-sans leading-relaxed">{c.content}</pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
