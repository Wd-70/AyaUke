export type Bounds = [number, number | null];
export type ReviewRow = {
  shareId: string;
  videoId: string;
  platform: string;
  song: string;
  date: string;
  title: string;
  batch: string;
  original: Bounds;
  saved: Bounds | null;
  humanRange?: Bounds;
  marker: number | null;
  timelineId?: string;
  note: string | null;
  music: [number, number] | null;
  margins: [number, number] | null;
  reviewedAt: string | null;
};
export type ReviewItem = ReviewRow & {
  clipId?: string;
  currentReviewedAt?: string | null;
  human: boolean;
  ai: boolean;
  stale: boolean;
  unavailable: boolean;
};
export type AudioNeed = {
  videoId: string;
  platform: string;
  time: string;
  song: string;
  missing: string;
  task: string;
};
export type WorkSummary = {
  audio: AudioNeed[];
  importedAt: string;
  groups: {
    song: string;
    kept: number;
    candidates: { videoId: string; platform: string; start: number; note: string; valid: boolean }[];
  }[];
};

export function reviewReason(row: ReviewRow) {
  const n = row.note ?? "";
  if (/이중 등록|같은 구간의/.test(n)) return "중복 의심";
  if (!row.saved && /혼자 노래|단독 가창/.test(n)) return "합방 참여";
  if (/시험 재생|다시 튼|재시작|재시도/.test(n)) return "재시작";
  if (!row.saved && /중단|1절|일부|연습|후렴|반주를 끄/.test(n)) return "부분 가창·중단";
  if (row.saved && Math.abs(row.saved[0] - row.original[0]) >= 30) return "시작 이동";
  if (/말|대화|웃음|인사/.test(n)) return "대화·웃음";
  return row.note ? "기타" : "";
}

export function reviewStatus(row: ReviewItem) {
  if (row.unavailable) return "재생 불가";
  if (row.human) return "사람 검증";
  if (row.ai) return "AI 검증";
  if (row.stale || row.saved || row.humanRange) return "재검수 필요";
  return row.note ? "보류" : "대기";
}

export function previewRanges([start, end]: Bounds, edge: "start" | "end" | "both", context: boolean) {
  const pad = context ? 5 : 0;
  const first = { from: Math.max(0, start - pad), to: Math.min(start + 10, end ?? Infinity) };
  if (end == null || edge === "start") return [first];
  const last = { from: Math.max(start, end - 10), to: end + pad };
  if (edge === "end") return [last];
  return last.from <= first.to ? [{ from: first.from, to: last.to }] : [first, last];
}

export function isHeldReview(row: ReviewRow) {
  return Boolean(row.note && !row.saved && !row.humanRange);
}

const priorityReasons = ["중복 의심", "합방 참여", "재시작", "시작 이동"];

export function isPriorityReview(row: ReviewRow) {
  return isHeldReview(row) || priorityReasons.includes(reviewReason(row));
}

export function reviewOverview(rows: ReviewRow[]) {
  const done = rows.filter((r) => r.note);
  const ai = done.filter((r) => r.saved).length;
  const human = done.filter((r) => r.humanRange).length;
  const held = done.filter(isHeldReview).length;
  const videos = new Map<
    string,
    { day: string; title: string; total: number; done: number; held: number; ai: number; human: number }
  >();
  for (const r of rows) {
    const v = videos.get(r.videoId) ?? {
      day: r.date,
      title: r.title,
      total: 0,
      done: 0,
      held: 0,
      ai: 0,
      human: 0,
    };
    v.total++;
    if (r.note) {
      v.done++;
      if (r.saved) v.ai++;
      if (r.humanRange) v.human++;
      if (isHeldReview(r)) v.held++;
    }
    videos.set(r.videoId, v);
  }
  const examples = new Map<string, ReviewRow>();
  for (const r of [...done].reverse()) {
    const reason = reviewReason(r);
    if (!examples.has(reason)) examples.set(reason, r);
  }
  const focus = priorityReasons.flatMap((k) => examples.get(k) ?? []);
  return {
    focus,
    priorityCount: done.filter(isPriorityReview).length,
    total: rows.length,
    done: done.length,
    ai,
    human,
    held,
    videos: [...videos]
      .filter(([, v]) => v.done)
      .reverse()
      .slice(0, 6),
  };
}
