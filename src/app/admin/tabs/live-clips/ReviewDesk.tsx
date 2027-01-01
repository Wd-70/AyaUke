"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminControl, adminMuted, adminPanel } from "@/components/admin/AdminPrimitives";
import {
  isHeldReview,
  isPriorityReview,
  reviewReason,
  reviewStatus,
  type ReviewItem,
  type reviewOverview,
} from "@/domains/archive/review-history";
import ClipDetailPanel from "./ClipDetailPanel";
import type { ClipData } from "./clip-types";

const base = "/admin?tab=clips&review=";
const statuses = ["전체", "먼저 확인할 클립", "검토한 클립", "AI 검증", "사람 검증", "보류", "대기", "재검수 필요", "재생 불가"];
const linkStyle = "block rounded-xl p-3 text-left transition hover:bg-purple-500/10 focus-visible:ring-2";
const lastKey = "admin.review.last";
const initial = {
  filter: "전체",
  video: "",
  id: "",
  search: "",
  reason: "",
  platform: "",
  sort: "최근 검수순",
};

function Overview() {
  const { data, isError } = useQuery<ReturnType<typeof reviewOverview> & { importedAt: string | null }>({
    queryKey: ["admin-clips", "review-overview"],
    queryFn: async () => {
      const res = await fetch("/api/admin/clip-reviews?view=overview", { cache: "no-store" });
      if (!res.ok) throw Error();
      return res.json();
    },
  });
  if (isError) return <p role="alert">검수 요약을 불러오지 못했습니다.</p>;
  if (!data) return <p role="status">검수 현황을 불러오는 중…</p>;
  const { focus, priorityCount, total, done, ai, held, human, importedAt, videos } = data;
  if (!total) return <p>가져온 검수 기록이 없습니다.</p>;
  const tiles: [string, number, string][] = [
    ["검토한 클립", done, "전체 " + total.toLocaleString() + "건"],
    ["AI 저장 기록", ai, "이 목록에서 AI 검증을 저장한 건"],
    ["보류 기록", held, "판단을 보류한 건"],
    ["대기", total - done, "검토 결과 미기록"],
  ];
  return (
    <section className={adminPanel + " p-4 sm:p-5"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">인계 목록 검수 진행</h3>
          <p className={adminMuted + " text-xs"}>
            2026. 12. 31. 인계 · {total.toLocaleString()}건 중 {((done / total) * 100).toFixed(1)}% 검토
            {human > 0 && <> · 사람 검증 유지 {human}건</>}
            {importedAt && (
              <>
                <br />
                이력 반영 {new Date(importedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
              </>
            )}
          </p>
        </div>
        <a className={adminControl + " inline-flex items-center"} href={base + "resume"}>
          이어서 검수 →
        </a>
      </div>
      <div className="my-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map(([label, n, hint], i) => (
          <a
            className={linkStyle + " bg-purple-500/5"}
            key={label}
            href={base + ["done", "saved", "held", "pending"][i]}
          >
            <span
              className={
                "text-sm " +
                (i === 1
                  ? "text-blue-600 dark:text-blue-400"
                  : i === 2
                    ? "text-amber-700 dark:text-amber-400"
                    : "")
              }
            >
              {label} ↗
            </span>
            <strong className="block text-2xl tabular-nums">{n.toLocaleString()}</strong>
            <small className={adminMuted}>{hint}</small>
          </a>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-semibold">먼저 확인할 클립</h4>
            {priorityCount > 0 && (
              <a className={adminControl + " inline-flex items-center"} href={base + "priority"}>
                전체 {priorityCount.toLocaleString()}건 보기 →
              </a>
            )}
          </div>
          <p className={adminMuted + " mt-1 text-xs"}>보류 및 중복·합방·재시작·시작 이동 기록</p>
          {priorityCount === 0 && <p className={adminMuted + " mt-2"}>해당 클립이 없습니다.</p>}
          {focus.map((r) => (
            <a
              key={r.shareId}
              href={base + "all&pick=" + encodeURIComponent(r.shareId)}
              className={linkStyle}
              title={r.note ?? r.song}
            >
              <div className="truncate text-sm font-semibold">
                <span className="mr-2 text-xs text-purple-700 dark:text-purple-300">{reviewReason(r)}</span>
                {r.song}
              </div>
              <div className={adminMuted + " truncate text-xs"}>{r.note}</div>
            </a>
          ))}
        </div>
        <div className="min-w-0">
          <h4 className="font-semibold">방송별 진행</h4>
          {videos.map(([id, v]) => (
            <a
              className={linkStyle + " !py-2"}
              key={id}
              href={base + "all&video=" + encodeURIComponent(id)}
              title={v.title}
            >
              <div className="flex flex-wrap justify-between gap-1 text-xs tabular-nums">
                <b>{v.day}</b>
                <span>
                  AI {v.ai}
                  {v.human ? " · 사람 유지 " + v.human : ""} · 보류 {v.held}　{v.done} / {v.total}
                </span>
              </div>
              <div className="mt-1 flex h-1.5 overflow-hidden rounded bg-gray-400/20">
                <div className="bg-blue-500" style={{ width: (v.ai / v.total) * 100 + "%" }} />
                {v.human > 0 && (
                  <div className="bg-emerald-500" style={{ width: (v.human / v.total) * 100 + "%" }} />
                )}
                <div className="bg-amber-500" style={{ width: (v.held / v.total) * 100 + "%" }} />
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function ReviewDesk({ overview = false }: { overview?: boolean }) {
  if (overview) return <Overview />;
  return <ReviewHistory />;
}
function ReviewHistory() {
  const { data, isError } = useQuery<ReviewItem[]>({
    queryKey: ["admin-clips", "reviews"],
    queryFn: async () => {
      const res = await fetch("/api/admin/clip-reviews", { cache: "no-store" });
      if (!res.ok) throw Error();
      return res.json();
    },
  });
  if (isError) return <p role="alert">검수 이력을 불러오지 못했습니다.</p>;
  if (!data) return <p role="status">검수 기록을 불러오는 중…</p>;
  if (!data.length) return <p>가져온 검수 기록이 없습니다.</p>;
  return (
    <>
      <p className={adminMuted}>
        2026. 12. 31. 인계 목록 {data.length.toLocaleString()}건 · 현재 검증 상태와 당시 작업 기록
      </p>
      <History rows={data} />
    </>
  );
}

function History({ rows }: { rows: ReviewItem[] }) {
  const [closed, setClosed] = useState(false);
  const params = useSearchParams();
  const client = useQueryClient();
  const [state, set] = useState(() => {
    const mode = params?.get("review");
    if (mode === "resume" || !mode) {
      try {
        const prev = JSON.parse(localStorage.getItem(lastKey) ?? "null");
        if (prev && Object.keys(initial).every((k) => typeof prev[k] === "string"))
          return { ...initial, ...prev } as typeof initial;
      } catch {}
    }
    const filter =
      (
        { priority: "먼저 확인할 클립", done: "검토한 클립", saved: "AI 저장 기록", held: "보류 기록", pending: "미확정 기록" } as Record<
          string,
          string
        >
      )[mode ?? ""] ?? "전체";
    return { ...initial, filter, id: params?.get("pick") ?? "", video: params?.get("video") ?? "" };
  });
  const update = (patch: Partial<typeof initial>) => {
    setClosed(false);
    set((prev) => ({ ...prev, id: "", ...patch }));
  };
  const { filter, video, search, reason, platform, sort } = state;
  const items = rows.filter((r) => {
    if (
      (video && r.videoId !== video) ||
      (platform && r.platform !== platform) ||
      (reason && reviewReason(r) !== reason)
    )
      return false;
    if (
      search &&
      !(r.song + " " + r.title + " " + (r.note ?? "") + " " + r.date)
        .toLowerCase()
        .includes(search.toLowerCase())
    )
      return false;
    switch (filter) {
      case "전체":
        return true;
      case "먼저 확인할 클립":
        return isPriorityReview(r);
      case "검토한 클립":
        return !!r.note;
      case "AI 저장 기록":
        return !!r.saved;
      case "보류 기록":
        return isHeldReview(r);
      case "미확정 기록":
        return !r.note;
      default:
        return reviewStatus(r) === filter;
    }
  });
  const score = (r: ReviewItem) =>
    sort === "앞 여백순"
      ? (r.margins?.[0] ?? Infinity)
      : sort === "뒤 여백순"
        ? (r.margins?.[1] ?? Infinity)
        : sort === "시작 이동순"
          ? r.saved
            ? -Math.abs(r.saved[0] - r.original[0])
            : Infinity
          : sort === "최근 검수순"
            ? -(Date.parse(r.currentReviewedAt ?? r.reviewedAt ?? "") || 0)
            : 0;
  items.sort((a, b) => score(a) - score(b));
  const index = Math.max(
      0,
      items.findIndex((r) => r.shareId === state.id),
    ),
    selected = items[index],
    offset = Math.floor(index / 8) * 8;
  const id = selected?.clipId;
  useEffect(() => {
    if (selected)
      try {
        localStorage.setItem(lastKey, JSON.stringify({ ...state, id: selected.shareId }));
      } catch {}
  }, [state, selected]);
  const clip = useQuery<ClipData>({
    queryKey: ["admin-clips", "single", id],
    enabled: !!id,
    queryFn: async () => {
      const res = await fetch("/api/admin/clips?clipId=" + id, { cache: "no-store" });
      const item = (await res.json()).data?.clips?.[0];
      if (!res.ok || item?._id !== id) throw Error();
      return item;
    },
  });
  const nav = (i: number, label: string) => (
    <button className={adminControl} disabled={!items[i]} onClick={() => update({ id: items[i].shareId })}>
      {label}
    </button>
  );
  const options = (values: string[]) => values.map((v) => <option key={v}>{v}</option>);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2 text-sm">
        <input
          className={adminControl + " min-w-0 flex-1"}
          type="search"
          placeholder="곡명, 가수, 방송일, 메모"
          aria-label="검수 내역 검색"
          value={search}
          onChange={(e) => update({ search: e.target.value })}
        />
        <select
          className={adminControl}
          aria-label="검수 상태"
          value={filter}
          onChange={(e) => update({ filter: e.target.value })}
        >
          {options([...statuses, "AI 저장 기록", "보류 기록", "미확정 기록"])}
        </select>
        <select
          className={adminControl}
          aria-label="플랫폼"
          value={platform}
          onChange={(e) => update({ platform: e.target.value })}
        >
          <option value="">전체 플랫폼</option>
          <option value="youtube">유튜브</option>
          <option value="chzzk">치지직</option>
        </select>
        <select
          className={adminControl}
          aria-label="메모 분류"
          value={reason}
          onChange={(e) => update({ reason: e.target.value })}
        >
          <option value="">전체 사유</option>
          {options([...new Set(rows.map(reviewReason).filter(Boolean))])}
        </select>
        <select
          className={adminControl}
          aria-label="정렬"
          value={sort}
          onChange={(e) => update({ sort: e.target.value })}
        >
          {options(["최근 검수순", "앞 여백순", "뒤 여백순", "시작 이동순", "목록 순서"])}
        </select>
        {video && (
          <button className={adminControl} onClick={() => update({ video: "" })}>
            방송 필터 해제 ×
          </button>
        )}
        <button className={adminControl} onClick={() => set(initial)}>
          초기화
        </button>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(240px,1fr)_2fr]">
        <div className={adminPanel + " min-w-0 p-2"}>
          <div className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
            {items.length.toLocaleString()}건 <small>기록상 앞 / 뒤 여백</small>
          </div>
          {items.slice(offset, offset + 8).map((r) => (
            <button
              key={r.shareId}
              type="button"
              aria-pressed={selected === r}
              onClick={() => update({ id: r.shareId })}
              className={linkStyle + " w-full text-sm aria-pressed:bg-purple-500/15"}
            >
              <span className="block truncate font-semibold">{r.song}</span>
              <span className="flex flex-wrap justify-between gap-1 text-xs">
                <span
                  className={
                    r.ai ? "text-blue-600 dark:text-blue-400" : r.human ? "text-emerald-600" : adminMuted
                  }
                >
                  {reviewStatus(r)}{filter === "먼저 확인할 클립" && reviewReason(r) ? " · " + reviewReason(r) : ""}
                </span>
                {r.margins ? r.margins.map((n) => n.toFixed(2)).join(" / ") + "초" : r.date}
              </span>
              {sort === "최근 검수순" && (r.currentReviewedAt ?? r.reviewedAt) && (
                <span className={adminMuted + " text-xs"}>
                  {r.currentReviewedAt ? "현재 검수 " : "이력 검수 "}
                  {new Date((r.currentReviewedAt ?? r.reviewedAt)!).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
                </span>
              )}
            </button>
          ))}
          <div className="flex flex-wrap justify-between gap-1 p-1 text-xs">
            {nav(offset - 1, "이전 쪽")}
            {nav(offset + 8, "다음 쪽")}
          </div>
        </div>
        <div className="order-first min-w-0 space-y-3 lg:order-last">
          {!selected ? (
            <p>해당하는 기록이 없습니다.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                {nav(index - 1, "← 이전")}
                <span>
                  {index + 1} / {items.length}
                </span>
                {nav(index + 1, "다음 클립 →")}
              </div>
              <button
                className={adminMuted + " text-left text-sm underline"}
                onClick={() => update({ video: selected.videoId, id: selected.shareId })}
              >
                {selected.date} · {selected.title} · {selected.batch}차
              </button>
              {selected.stale && (
                <p className="text-amber-700 dark:text-amber-300">
                  원본 또는 구간이 달라졌습니다. 이전 기록과 현재 클립을 구분해 주세요.
                </p>
              )}
              {closed ? (
                <button className={adminControl} onClick={() => setClosed(false)}>
                  상세 다시 열기
                </button>
              ) : !id || clip.isError ? (
                <p>현재 클립을 열 수 없습니다. {selected.note}</p>
              ) : clip.data ? (
                <ClipDetailPanel
                  key={id}
                  clip={clip.data}
                  onClose={() => setClosed(true)}
                  onChanged={() => client.invalidateQueries({ queryKey: ["admin-clips"] })}
                />
              ) : (
                <p>클립을 여는 중…</p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
