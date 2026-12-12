'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import MvStage, { type MvStageHandle, type MvStageProps } from './MvStage';
import { fromLines } from './lyrics-doc';
import { loadMv } from './registry';
import type { MvCue, MvLyricLine } from './types';

type StageClip = MvStageProps['clip'];

/** 선택 위치: 줄 i의 j번째 덩어리. j === 덩어리 수 이면 그 줄의 "끝" */
interface Sel {
  i: number;
  j: number;
}

const round = (n: number) => Math.round(n * 1000) / 1000;
const fmt = (t: number) => t.toFixed(2);

function timeAt(lines: MvLyricLine[], s: Sel) {
  const l = lines[s.i];
  return s.j < l.ja.length ? l.ja[s.j].t : l.end;
}

/** 선택 항목(과 옵션에 따라 그 이후 전부)의 시각을 바꾼다. 줄 시작은 첫 덩어리와 맞춘다 */
function applyTime(lines: MvLyricLine[], s: Sel, next: (t: number) => number, following: boolean): MvLyricLine[] {
  return lines.map((l, i) => {
    if (i < s.i || (!following && i > s.i)) return l;
    const hit = (j: number) => (i === s.i ? (following ? j >= s.j : j === s.j) : true);
    const ja = l.ja.map((c, j) => (hit(j) ? { ...c, t: round(next(c.t)) } : c));
    const end = hit(l.ja.length) ? round(next(l.end)) : l.end;
    return { ...l, t: ja[0].t, ja, end };
  });
}

function step(lines: MvLyricLine[], s: Sel, dir: 1 | -1): Sel {
  if (dir === 1) {
    if (s.j < lines[s.i].ja.length) return { i: s.i, j: s.j + 1 };
    return s.i + 1 < lines.length ? { i: s.i + 1, j: 0 } : s;
  }
  if (s.j > 0) return { i: s.i, j: s.j - 1 };
  return s.i > 0 ? { i: s.i - 1, j: lines[s.i - 1].ja.length } : s;
}

/** 가사 항목(덩어리 + 줄 끝)을 순서대로 펼친 목록 */
function lyricItems(lines: MvLyricLine[]) {
  return lines.flatMap((l, i) => [...l.ja.map((c, j) => ({ i, j, t: c.t })), { i, j: l.ja.length, t: l.end }]);
}

const selKey = (s: Sel) => `${s.i}:${s.j}`;

/** 시각 now의 항목 — now 이하에서 가장 늦게 시작한 것(같으면 목록에서 뒤의 것). 없으면 -1 */
function itemAt(list: { t: number }[], now: number) {
  let best = -1;
  list.forEach((x, k) => {
    if (x.t <= now && (best < 0 || x.t >= list[best].t)) best = k;
  });
  return best;
}

/**
 * 탭이 찍힐 항목: 지금 항목과 다음 항목 중 시작이 탭 시각에 더 가까운 쪽.
 * 지금 항목을 방금 탭으로 찍었다면 다음 항목(연달아 두드리면 차례로 찍힌다). 없으면 -1
 */
function tapTarget(list: { t: number }[], at: number, last: number) {
  const c = itemAt(list, at);
  const n = c + 1 < list.length ? c + 1 : -1;
  if (c < 0) return n;
  if (c === last) return n;
  if (n < 0) return c;
  return at - list[c].t <= list[n].t - at ? c : n;
}

/** 지금 재생 시각 직전에 지나간 효과 */
function cueAt(cues: MvCue[], now: number) {
  let best = -1;
  cues.forEach((c, k) => {
    if (!c.offset && c.t <= now && (best < 0 || c.t >= cues[best].t)) best = k;
  });
  return best;
}

/** 장면 경계는 정의 순서대로 시각이 커져야 한다 — 뒤집힌 경계들 */
function badCues(cues: MvCue[]) {
  const bad = new Set<number>();
  let lastK = -1;
  cues.forEach((c, k) => {
    if (!c.section) return;
    if (lastK >= 0 && c.t <= cues[lastK].t) {
      bad.add(k);
      bad.add(lastK);
    }
    lastK = k;
  });
  return bad;
}

/**
 * 박자 탭들로 비트 보정값을 잰다 — 각 탭이 보정 전 그리드에서 얼마나 늦은지(±반 박)의 원형 평균.
 * 반 박 넘게 어긋난 탭이 섞여도 각도로 평균하므로 한쪽으로 쏠리지 않는다.
 */
function measureBeatOffset(taps: number[], beat: { period: number; phase: number }) {
  let x = 0;
  let y = 0;
  for (const t of taps) {
    const a = (((t - beat.phase) / beat.period) % 1) * 2 * Math.PI;
    x += Math.cos(a);
    y += Math.sin(a);
  }
  return round((Math.atan2(y, x) / (2 * Math.PI)) * beat.period);
}

/** el이 box 안에 보이도록 box만 스크롤한다 */
function scrollWithin(box: HTMLElement | null, el: HTMLElement | null) {
  if (!box || !el) return;
  const b = box.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (r.top < b.top) box.scrollTop += r.top - b.top;
  else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
}

const fmtCue = (c: MvCue) => (c.offset ? `${c.t >= 0 ? '+' : ''}${fmt(c.t)}` : fmt(c.t));

const cueValues = (cues: MvCue[]) => Object.fromEntries(cues.map((c) => [c.id, c.t]));
const snapshot = (lines: MvLyricLine[] | null, cues: MvCue[]) => JSON.stringify([lines, cueValues(cues)]);

/** 줄 안 시각이 거꾸로이거나 끝이 마지막 덩어리보다 앞이면 문제 */
function lineProblem(l: MvLyricLine) {
  const ts = l.ja.map((c) => c.t);
  return ts.some((t, k) => k > 0 && t < ts[k - 1]) || l.end <= ts[ts.length - 1];
}

/**
 * 로컬 전용 타이밍 편집기(가사 / 효과). 재생하며 탭으로 찍고 미세조정하면 위 MV에 바로 반영되고,
 * 저장하면 레포의 lyrics.json · cues.json이 바뀐다(커밋해서 배포).
 */
export default function MvTimingEditor({ clip }: { clip: StageClip }) {
  const { showSuccess, showError } = useToast();
  const stage = useRef<MvStageHandle>(null);
  const [mode, setMode] = useState<'lyrics' | 'cues'>('lyrics');
  const [lines, setLines] = useState<MvLyricLine[] | null>(null);
  const [cues, setCues] = useState<MvCue[]>([]);
  const [saved, setSaved] = useState<string>('');
  const [history, setHistory] = useState<{ lines: MvLyricLine[]; cues: MvCue[] }[]>([]);
  const [sel, setSel] = useState<Sel>({ i: 0, j: 0 });
  const [cueSel, setCueSel] = useState(0);
  const [now, setNow] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [lastTap, setLastTap] = useState<string | null>(null);
  /** 항목으로 옮겨 간 직후엔 그 항목을 붙잡아 둔다(정지 중이면 그 시각에 머무는 동안 계속) */
  const pin = useRef<{ t: number; until: number } | null>(null);
  /** 옮겨 가려는 시각(플레이어가 실제로 그 시각에 닿으면 지운다) */
  const want = useRef<number | null>(null);
  const [tapLag, setTapLag] = useState(0.05);
  const [following, setFollowing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [beatTaps, setBeatTaps] = useState<number[]>([]);
  const [beat, setBeat] = useState<{ period: number; phase: number } | null>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cueRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lyricBox = useRef<HTMLDivElement>(null);
  const cueBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadMv(clip)?.then((w) => {
      setLines(w.lyrics);
      setCues(w.cues ?? []);
      setBeat(w.beat ?? null);
      setSaved(snapshot(w.lyrics, w.cues ?? []));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip.shareId]);

  // 재생 위치 표시(초당 20회)
  useEffect(() => {
    const id = setInterval(() => {
      const t = stage.current?.getTime() ?? null;
      const on = stage.current?.isPlaying() ?? false;
      const w = want.current;
      if (w != null && t != null && Math.abs(t - w) < 0.3) want.current = null;
      else if (w != null && on) {
        // 첫 재생 전엔 원본 플레이어가 아직 없어 이동이 먹지 않는다 — 재생이 시작되면 그 시각으로
        stage.current?.seek(w);
        pin.current = { t: w, until: performance.now() + 500 };
        want.current = null;
      }
      setNow(want.current ?? t);
      setPlaying(on);
    }, 50);
    return () => clearInterval(id);
  }, []);

  const dirty = lines !== null && snapshot(lines, cues) !== saved;
  const cueProblems = useMemo(() => badCues(cues), [cues]);
  const liveCues = useMemo(() => cueValues(cues), [cues]);
  const items = useMemo(() => (lines ? lyricItems(lines) : []), [lines]);
  /** 시각이 있는 효과(박 보정 제외)를 시각 순으로 */
  const cueOrder = useMemo(
    () => cues.map((c, k) => ({ k, t: c.t, offset: c.offset })).filter((c) => !c.offset).sort((a, b) => a.t - b.t || a.k - b.k),
    [cues],
  );

  // 선택 항목 = 지금 시점의 항목. 재생·원본 영상 조작으로 시각이 바뀌면 따라간다
  useEffect(() => {
    if (now == null || !lines) return;
    const p = pin.current;
    if (p && (performance.now() < p.until || Math.abs(now - p.t) < 0.15)) return;
    pin.current = null;
    if (mode === 'lyrics') {
      const k = itemAt(items, now);
      const s = k >= 0 ? items[k] : { i: 0, j: 0 };
      if (s.i !== sel.i || s.j !== sel.j) setSel({ i: s.i, j: s.j });
    } else if (!cues[cueSel]?.offset) {
      // 박 보정 항목은 시각이 없어서, 고른 동안엔 그대로 둔다
      const k = cueAt(cues, now);
      if (k >= 0 && k !== cueSel) setCueSel(k);
    }
  }, [now, lines, items, mode, sel, cues, cueSel]);

  /** 그 시각으로 옮긴다 — 재생 중이면 계속 재생, 정지 중이면 정지 그대로 */
  const seekTo = useCallback((t: number) => {
    stage.current?.seek(t);
    pin.current = { t, until: performance.now() + 500 };
    want.current = t;
    setNow(t);
  }, []);

  const goLyric = useCallback((s: Sel) => {
    if (!lines) return;
    setSel(s);
    setLastTap(null);
    seekTo(timeAt(lines, s));
  }, [lines, seekTo]);

  const goCue = useCallback((k: number) => {
    const c = cues[k];
    if (!c) return;
    setCueSel(k);
    setLastTap(null);
    if (!c.offset) seekTo(c.t);
  }, [cues, seekTo]);

  /** 재생 중이면 탭이 찍힐 항목(미리 보기) */
  const tapKey = useMemo(() => {
    if (!playing || now == null) return null;
    const at = now - tapLag;
    if (mode === 'lyrics') {
      const k = tapTarget(items, at, items.findIndex((x) => selKey(x) === lastTap));
      return k >= 0 ? selKey(items[k]) : null;
    }
    if (cues[cueSel]?.offset) return null;
    const k = tapTarget(cueOrder, at, cueOrder.findIndex((x) => cues[x.k].id === lastTap));
    return k >= 0 ? cues[cueOrder[k].k].id : null;
  }, [playing, now, tapLag, mode, items, cueOrder, cues, cueSel, lastTap]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // 상태 갱신 함수 안에서 다른 상태를 바꾸지 않는다(개발 모드 StrictMode가 두 번 실행해 되돌리기가 꼬임)
  const remember = useCallback(() => {
    if (lines) setHistory((h) => [...h.slice(-299), { lines, cues }]);
  }, [lines, cues]);

  const commit = useCallback((next: MvLyricLine[]) => {
    remember();
    setLines(next);
  }, [remember]);

  const commitCues = useCallback((next: MvCue[]) => {
    remember();
    setCues(next);
  }, [remember]);

  const undo = useCallback(() => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setLines(prev.lines);
    setCues(prev.cues);
    setHistory(history.slice(0, -1));
  }, [history]);

  const save = useCallback(async () => {
    if (!lines) return;
    const bad = lines.findIndex(lineProblem);
    if (bad >= 0) {
      showError('저장할 수 없습니다', `${bad + 1}번째 줄의 시각 순서를 확인하세요.`);
      return;
    }
    if (cueProblems.size) {
      showError('저장할 수 없습니다', '효과 탭에서 빨간 장면 경계의 순서를 확인하세요.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/dev/mv-timing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ songId: clip.songId, ...fromLines(lines), ...(cues.length ? { cues: liveCues } : {}) }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? '저장 실패');
      setSaved(snapshot(lines, cues));
      const written: string[] = json.data.files;
      showSuccess('저장했습니다', written.length ? `${written.join(', ')} — 커밋하면 배포에 반영됩니다.` : '바뀐 내용이 없습니다.');
    } catch (e) {
      showError('저장 실패', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [lines, cues, liveCues, cueProblems, clip.songId, showSuccess, showError]);

  const listen = useCallback((t: number) => {
    seekTo(Math.max(0, t - 1.5));
    stage.current?.play();
  }, [seekTo]);

  /** 선택한 효과의 시각을 바꾼다 — "이후 전체"면 그 시각 이후의 효과도 함께 */
  const shiftCues = useCallback((next: (t: number) => number, all: boolean) => {
    const sel = cues[cueSel];
    if (!sel) return cues;
    if (sel.offset) return cues.map((c, k) => (k === cueSel ? { ...c, t: round(Math.max(-2, Math.min(2, next(c.t)))) } : c));
    return cues.map((c, k) =>
      k === cueSel || (all && !c.offset && c.t >= sel.t) ? { ...c, t: round(Math.max(0, next(c.t))) } : c,
    );
  }, [cues, cueSel]);

  /**
   * 키보드 단축키와 터치 버튼이 같이 쓰는 동작. 처리했으면 true.
   * k: ' '(재생/정지) · 't'(탭) · 'ArrowLeft'/'ArrowRight'(미세조정) · 'ArrowUp'/'ArrowDown'(이전/다음) · 'r'(듣기)
   * 선택 항목은 늘 지금 시점의 항목이다. 이전/다음은 그 항목의 시작으로 시점을 옮긴다.
   */
  const act = useCallback((k: string, fine = false) => {
    if (!lines) return false;
    const lyricsMode = mode === 'lyrics';
    const isPlaying = stage.current?.isPlaying() ?? false;
    const nudge = k === 'ArrowLeft' || k === 'a' ? -1 : k === 'ArrowRight' || k === 'd' ? 1 : 0;
    const move = k === 'ArrowUp' || k === 'w' ? -1 : k === 'ArrowDown' || k === 's' ? 1 : 0;
    if (k === ' ') {
      if (isPlaying) stage.current?.pause();
      else stage.current?.play();
    } else if (k === 'Enter' || k === 't') {
      // 탭: 지금 시각(재생 중이면 반응 지연 보정)을 지금·다음 항목 중 가까운 쪽에 찍는다
      const t = stage.current?.getTime();
      if (t == null) return true;
      const at = round(Math.max(0, t - (isPlaying ? tapLag : 0)));
      if (lyricsMode) {
        const target = items[tapTarget(items, at, items.findIndex((x) => selKey(x) === lastTap))];
        if (!target) return true;
        commit(applyTime(lines, target, () => at, false));
        setLastTap(selKey(target));
      } else if (cues[cueSel]?.offset) {
        // 박자에 맞춰 여러 번 두드리면 평균으로 보정(2초 넘게 쉬면 새로 잰다, 최근 16번까지)
        if (!beat) return true;
        const taps = [...(beatTaps.length && at - beatTaps[beatTaps.length - 1] > 2 ? [] : beatTaps), at].slice(-16);
        setBeatTaps(taps);
        if (taps.length >= 4) {
          const off = measureBeatOffset(taps, beat);
          if (off !== cues[cueSel].t) commitCues(shiftCues(() => off, false));
        }
      } else {
        const target = cueOrder[tapTarget(cueOrder, at, cueOrder.findIndex((x) => cues[x.k].id === lastTap))];
        if (!target) return true;
        commitCues(cues.map((c, j) => (j === target.k ? { ...c, t: at } : c)));
        setLastTap(cues[target.k].id);
      }
    } else if (nudge) {
      // 정지 중이면 시점도 바뀐 시작으로 따라간다(선택이 다른 항목으로 넘어가지 않게)
      const d = nudge * (fine ? 0.01 : 0.05);
      if (lyricsMode) {
        const next = applyTime(lines, sel, (t) => Math.max(0, t + d), following);
        commit(next);
        if (!isPlaying) seekTo(timeAt(next, sel));
      } else if (cues[cueSel]) {
        const next = shiftCues((t) => t + d, following);
        commitCues(next);
        if (!isPlaying && !next[cueSel].offset) seekTo(next[cueSel].t);
      }
    } else if (move) {
      if (lyricsMode) goLyric(step(lines, sel, move === 1 ? 1 : -1));
      else goCue(Math.max(0, Math.min(cues.length - 1, cueSel + move)));
    } else if (k === 'r') {
      const c = cues[cueSel];
      if (lyricsMode) listen(timeAt(lines, sel));
      else if (c && !c.offset) listen(c.t);
    } else {
      return false;
    }
    return true;
  }, [mode, lines, items, sel, cues, cueOrder, cueSel, tapLag, following, beat, beatTaps, lastTap, commit, commitCues, shiftCues, listen, seekTo, goLyric, goCue]);

  // 단축키 — 방향키와 WASD는 같은 동작
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!lines) return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && k === 's') {
        e.preventDefault();
        void save();
        return;
      }
      if (ctrl && k === 'z') {
        e.preventDefault();
        undo();
        return;
      }
      if (ctrl || e.altKey) return;
      if (act(k, e.shiftKey)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lines, act, undo, save]);

  // 반복할 때마다 직전 수정이 반영된 동작을 사용한다.
  const currentAct = useRef(act);
  useLayoutEffect(() => { currentAct.current = act; }, [act]);
  const hold = useRef<{ pointer: number; timer: number } | null>(null);
  const stopHold = useCallback(() => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  }, []);
  const targetKey = mode === 'lyrics' ? selKey(sel) : cues[cueSel]?.id;
  useLayoutEffect(() => {
    window.addEventListener('blur', stopHold);
    document.addEventListener('visibilitychange', stopHold);
    return () => {
      stopHold();
      window.removeEventListener('blur', stopHold);
      document.removeEventListener('visibilitychange', stopHold);
    };
  }, [mode, targetKey, following, stopHold]);

  const release = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (hold.current?.pointer === e.pointerId) stopHold();
  };

  // 탭 시각이 늦어지지 않게 누르는 순간 처리하고 시간 조절만 길게 누르면 반복한다.
  const touch = (k: string, fine = false) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    stopHold();
    act(k, fine);
    if (k !== 'ArrowLeft' && k !== 'ArrowRight') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const repeat = () => {
      if (!hold.current) return;
      hold.current.timer = window.setTimeout(repeat, 65);
      currentAct.current(k, fine);
    };
    hold.current = { pointer: e.pointerId, timer: window.setTimeout(repeat, 350) };
  };

  // 선택한 항목이 보이도록 목록 상자 안에서만 스크롤(scrollIntoView는 페이지 전체까지 끌어내린다)
  useEffect(() => {
    if (mode === 'lyrics') scrollWithin(lyricBox.current, rowRefs.current[sel.i]);
  }, [sel.i, mode]);

  useEffect(() => {
    if (mode === 'cues') scrollWithin(cueBox.current, cueRefs.current[cueSel]);
  }, [cueSel, mode]);

  const playingLine = useMemo(() => {
    if (!lines || now == null) return -1;
    for (let i = lines.length - 1; i >= 0; i--) if (now >= lines[i].t) return now <= lines[i].end ? i : -1;
    return -1;
  }, [lines, now]);

  const passedCue = useMemo(() => (now == null ? -1 : cueAt(cues, now)), [cues, now]);

  return (
    <div className="space-y-4">
      <MvStage ref={stage} clip={clip} lyrics={lines ?? undefined} cues={cues.length ? liveCues : undefined} />

      <div className="mx-auto max-w-6xl rounded-xl border border-white/10 bg-black/40 p-4 text-sm text-white">
        <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex overflow-hidden rounded-lg border border-white/15">
            {(['lyrics', 'cues'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={(e) => {
                  // 탭을 바꾸면 그 탭에서 지금 시점의 항목이 선택된다
                  setMode(m);
                  pin.current = null;
                  setLastTap(null);
                  // 포커스가 남으면 Space가 버튼을 눌러 버린다
                  e.currentTarget.blur();
                }}
                className={`px-3 py-1 font-semibold ${mode === m ? 'bg-white/20' : 'text-white/60 hover:bg-white/10'}`}
              >
                {m === 'lyrics' ? '가사' : `효과${cueProblems.size ? ' ⚠' : ''}`}
              </button>
            ))}
          </div>
          <span className="font-mono text-lg tabular-nums text-lime-300">t = {now == null ? '—' : fmt(now)}</span>
          <label className="flex items-center gap-2">
            탭 보정
            <input
              type="number"
              step={0.01}
              value={tapLag}
              onChange={(e) => setTapLag(Number(e.target.value) || 0)}
              className="w-20 rounded bg-white/10 px-2 py-1 font-mono"
            />
            초
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={following} onChange={(e) => setFollowing(e.target.checked)} />
            미세조정 시 이후 전체 함께 이동
          </label>
          <div className="flex-1" />
          <span className={dirty ? 'text-amber-300' : 'text-white/50'}>{dirty ? '저장 안 됨' : '저장됨'}</span>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!dirty || saving}
            className="rounded-lg bg-dark-primary px-4 py-1.5 font-semibold disabled:opacity-40"
          >
            {saving ? '저장 중…' : '저장 (Ctrl+S)'}
          </button>
        </div>
        <p className="mb-3 text-xs leading-relaxed text-white/60">
          선택(초록 테두리)은 늘 지금 시점의 항목입니다 · <b>Space</b> 재생/정지 · <b>↑/↓</b>·<b>W/S</b> 이전/다음 항목 시작으로 이동
          (재생·정지 상태 유지, 항목 클릭도 같음) · <b>←/→</b>·<b>A/D</b> 선택 항목 ±0.05초 (<b>Shift</b> ±0.01초) · 하단 ± 버튼 길게 눌러 연속 조절 ·{' '}
          <b>Enter</b>/<b>T</b> 탭 — 지금 시각을 점선 항목(지금·다음 중 가까운 쪽, 연달아 치면 차례로)에 찍기 ·{' '}
          <b>R</b> 선택 항목 1.5초 전부터 듣기 · 항목 더블클릭도 듣기 · <b>Ctrl+Z</b> 되돌리기
          {mode === 'cues' && (
            <>
              <br />
              효과는 시작 시각만 바뀌고 연출 길이는 그대로입니다. 가사에 붙은 효과(「サムライハート」 칼베기, 「勘違いだよ」 정적,
              빠른 구간 단어)는 가사 탭에서 그 가사를 옮기면 따라갑니다. <b>장면 경계</b>끼리 순서가 뒤집히면 빨갛게 표시됩니다.
            </>
          )}
        </p>

        {mode === 'cues' && (
          <div ref={cueBox} className="max-h-[50vh] space-y-1 overflow-y-auto pr-1">
            {cues.map((c, k) => (
              <button
                key={c.id}
                ref={(el) => {
                  cueRefs.current[k] = el;
                }}
                type="button"
                onClick={(e) => {
                  goCue(k);
                  e.currentTarget.blur();
                }}
                onDoubleClick={() => !c.offset && listen(c.t)}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left ${k === passedCue ? 'bg-white/10' : ''} ${
                  cueSel === k ? 'ring-2 ring-lime-300' : cueProblems.has(k) ? 'ring-1 ring-red-500' : ''
                } ${tapKey === c.id ? 'outline-dashed outline-1 outline-offset-1 outline-lime-300/70' : ''}`}
              >
                <span className="w-16 shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-right font-mono text-xs text-lime-200/80">
                  {fmtCue(c)}
                </span>
                <span className={c.section ? 'font-semibold' : 'text-white/85'}>{c.label}</span>
                {c.section && <span className="rounded bg-white/10 px-1.5 text-[10px] text-white/60">장면 경계</span>}
                {c.offset && (
                  <span className="text-xs text-white/50">
                    선택하고 재생하며 박자에 맞춰 <b>T</b>를 4번 이상 두드리면 자동으로 맞춥니다
                    {cueSel === k && beatTaps.length > 0 && ` · 탭 ${beatTaps.length}회`}
                  </span>
                )}
                <span className="ml-auto font-mono text-[10px] text-white/30">{c.id}</span>
              </button>
            ))}
          </div>
        )}

        <div ref={lyricBox} className={`max-h-[50vh] space-y-1 overflow-y-auto pr-1 ${mode === 'lyrics' ? '' : 'hidden'}`}>
          {lines?.map((l, i) => {
            const bad = lineProblem(l);
            return (
              <div
                key={i}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
                className={`rounded-lg px-2 py-1.5 ${i === playingLine ? 'bg-white/10' : ''} ${bad ? 'ring-1 ring-red-500' : ''}`}
              >
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-7 shrink-0 text-right font-mono text-xs text-white/40">{i + 1}</span>
                  {[...l.ja.map((c) => ({ t: c.t, text: c.text })), { t: l.end, text: '⏹ 끝' }].map((c, j) => {
                    const selected = sel.i === i && sel.j === j;
                    const isEnd = j === l.ja.length;
                    const active = !isEnd && now != null && i === playingLine && now >= c.t && (j + 1 >= l.ja.length || now < l.ja[j + 1].t);
                    return (
                      <button
                        key={j}
                        type="button"
                        onClick={(e) => {
                          goLyric({ i, j });
                          e.currentTarget.blur();
                        }}
                        onDoubleClick={() => listen(c.t)}
                        className={`rounded-md px-2 py-0.5 text-left transition-colors ${
                          selected ? 'ring-2 ring-lime-300' : ''
                        } ${tapKey === `${i}:${j}` ? 'outline-dashed outline-1 outline-offset-1 outline-lime-300/70' : ''} ${
                          active ? 'bg-dark-primary/70' : isEnd ? 'bg-white/5 text-white/50' : 'bg-white/10'
                        }`}
                      >
                        <span className="mr-1.5 font-mono text-xs text-lime-200/80">{fmt(c.t)}</span>
                        {c.text.trim()}
                      </button>
                    );
                  })}
                </div>
                {l.ko && <p className="ml-8 mt-0.5 text-xs text-white/40">{l.ko}</p>}
              </div>
            );
          })}
        </div>
      </div>

      {/* 아래 고정 막대: 지금 항목 라벨(항상) + 터치 조작(휴대폰·태블릿 — 마우스 화면에서는 숨김) */}
      <div className="h-56 [@media(pointer:fine)]:h-32" />
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-white/15 bg-black/85 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 text-white backdrop-blur">
        <div className="mx-auto mb-2 flex max-w-xl items-start gap-2 px-1 text-sm">
          <span className="shrink-0 font-mono tabular-nums text-lime-300">{now == null ? '—' : fmt(now)}</span>
          {mode === 'lyrics' && lines?.[sel.i] ? (
            <>
              <span className="shrink-0 pt-px text-xs text-white/50">
                {sel.i + 1}/{lines.length}줄
              </span>
              <span className="line-clamp-2 min-w-0">
                {[...lines[sel.i].ja.map((c) => c.text.trim()), '⏹'].map((text, j) => (
                  <span
                    key={j}
                    className={`mr-1 rounded px-1 ${
                      sel.j === j ? 'bg-lime-300 font-semibold text-black' : 'text-white/80'
                    } ${tapKey === `${sel.i}:${j}` ? 'outline-dashed outline-1 outline-lime-300/70' : ''}`}
                  >
                    {text}
                  </span>
                ))}
              </span>
            </>
          ) : mode === 'cues' && cues[cueSel] ? (
            <span className="line-clamp-2 min-w-0">
              <span className="mr-1.5 font-mono text-xs text-lime-200/80">{fmtCue(cues[cueSel])}</span>
              {cues[cueSel].label}
            </span>
          ) : null}
        </div>
        <div className="mx-auto grid max-w-xl grid-cols-5 gap-1.5 text-sm font-semibold [@media(pointer:fine)]:grid-cols-4 [@media(pointer:fine)]:[&>:not([data-nudge])]:hidden">
          {[
            { k: 'ArrowUp', label: '▲ 이전' },
            { k: 'ArrowLeft', label: '−0.05' },
            { k: 'ArrowLeft', label: '−0.01', fine: true },
            { k: 'ArrowRight', label: '+0.01', fine: true },
            { k: 'ArrowRight', label: '+0.05' },
            { k: 'ArrowDown', label: '▼ 다음' },
          ].map((b, n) => (
            <button
              key={n}
              type="button"
              data-nudge={b.k === 'ArrowLeft' || b.k === 'ArrowRight' ? '' : undefined}
              onPointerDown={touch(b.k, b.fine)}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={release}
              onContextMenu={(e) => e.preventDefault()}
              className="touch-none select-none rounded-lg bg-white/10 py-2.5 active:bg-white/25 [-webkit-touch-callout:none]"
            >
              {b.label}
            </button>
          ))}
          {/* 재생이 들어가는 버튼은 click — 터치의 pointerdown은 브라우저가 '사용자 동작'으로 치지 않아 재생이 막힐 수 있다 */}
          <button
            type="button"
            onClick={() => act('r')}
            className="touch-manipulation select-none rounded-lg bg-white/10 py-2.5 active:bg-white/25"
          >
            듣기
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              undo();
            }}
            className="touch-manipulation select-none rounded-lg bg-white/10 py-2.5 active:bg-white/25"
          >
            되돌리기
          </button>
          <button
            type="button"
            onClick={() => act(' ')}
            className="col-span-2 touch-manipulation select-none rounded-lg bg-white/15 py-2.5 active:bg-white/30"
          >
            ▶ / ❚❚
          </button>
          <button
            type="button"
            onPointerDown={touch('t')}
            className="col-span-3 touch-manipulation select-none rounded-lg bg-lime-500/80 py-4 text-lg text-black active:bg-lime-300"
          >
            탭
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              void save();
            }}
            disabled={!dirty || saving}
            className="col-span-2 touch-manipulation select-none rounded-lg bg-dark-primary py-4 disabled:opacity-40"
          >
            {saving ? '저장 중' : '저장'}
          </button>
        </div>
      </div>
    </div>
  );
}
