import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Bounds, ReviewRow } from "@/domains/archive/review-history";
import type { ClipData } from "./clip-types";
import { adminMuted } from "@/components/admin/AdminPrimitives";

type Note = { body: string; createdAt: string; videoId: string; startTime: number; endTime: number | null };
export function useEvidence(shareId?: string) {
  return useQuery<{ row?: ReviewRow; comment?: string; notes: Note[] }>({
    queryKey: ["admin-clips", "evidence", shareId],
    enabled: !!shareId,
    queryFn: async () => {
      const res = await fetch("/api/admin/clip-reviews?view=detail&shareId=" + encodeURIComponent(shareId!));
      if (!res.ok) throw Error();
      return res.json();
    },
  });
}

const time = (s: number | null) => {
  if (s === null) return "끝 미설정";
  const n = Math.round(s * 100);
  const pad = (v: number) => String(v).padStart(2, "0");
  return (
    Math.floor(n / 360000) +
    ":" +
    pad(Math.floor(n / 6000) % 60) +
    ":" +
    pad(Math.floor(n / 100) % 60) +
    "." +
    pad(n % 100)
  );
};
function range(label: string, [a, b]: Bounds) {
  return (
    <div className="flex flex-wrap justify-between gap-1 text-xs tabular-nums">
      <b>{label}</b>
      <span>
        {time(a)} – {time(b)}
      </span>
      <span>{b == null ? "길이 미정" : Number((b - a).toFixed(2)) + "초"}</span>
    </div>
  );
}
function PrivateNotes({ clip }: { clip: ClipData }) {
  const [body, setBody] = useState("");
  const cache = useQueryClient();
  const { data } = useEvidence(clip.shareId);
  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/clip-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shareId: clip.shareId,
          videoId: clip.videoId,
          startTime: clip.startTime ?? 0,
          endTime: clip.endTime ?? null,
          body,
        }),
      });
      if (!res.ok)
        throw Error(
          res.status === 409 ? "구간이 변경됐습니다. 다시 확인하세요." : "메모를 저장하지 못했습니다.",
        );
    },
    onSuccess: () => {
      setBody("");
      cache.invalidateQueries({ queryKey: ["admin-clips", "evidence", clip.shareId] });
    },
  });
  return (
    <details>
      <summary className="cursor-pointer">관리자 메모 · 보류 사유 추가 ({data?.notes?.length ?? 0})</summary>
      <textarea
        className="mt-2 w-full rounded border bg-transparent p-2"
        placeholder="공개 설명과 별도로 저장됩니다"
        aria-label="관리자 메모"
        value={body}
        maxLength={500}
        disabled={save.isPending}
        onChange={(e) => setBody(e.target.value)}
      />
      <button
        type="button"
        disabled={save.isPending || !body.trim()}
        className="rounded bg-purple-600 px-3 py-2 text-white disabled:opacity-40"
        onClick={() => save.mutate()}
      >
        메모 추가
      </button>
      {save.error && <p role="alert">{save.error.message}</p>}
      {data?.notes?.map((n, i) => (
        <div key={n.createdAt + i} className="my-2 break-words">
          <small>
            {new Date(n.createdAt).toLocaleString("ko-KR")} · {n.videoId} · {time(n.startTime)} –{" "}
            {time(n.endTime)}
          </small>
          <p>{n.body}</p>
        </div>
      ))}
    </details>
  );
}
export function ReviewEvidence({
  clip,
  row,
  comment,
  draft,
}: {
  clip: ClipData;
  row?: ReviewRow;
  comment?: string;
  draft?: Bounds;
}) {
  const ai = clip.aiClipReview;
  const current: Bounds = [clip.startTime ?? 0, clip.endTime ?? null];
  const recorded = row?.saved ?? row?.humanRange ?? row?.original;
  const sameVideo = clip.videoId === (row?.videoId ?? ai?.videoId);
  const same = sameVideo && recorded?.[0] === current[0] && recorded?.[1] === current[1];
  const original: Bounds | undefined =
    row?.original ?? (ai?.previousStart != null ? [ai.previousStart, ai.previousEnd ?? null] : undefined);
  const music = sameVideo ? row?.music : null;
  const [s, e] = draft ?? current;
  const margins = music ? [music[0] - s, e == null ? null : e - music[1]] : null;
  const show = (n: number | null) =>
    n == null ? "미측정" : Math.abs(n).toFixed(2) + "초" + (n < 0 ? " 누락" : "");
  return (
    <section className="space-y-2 rounded-xl bg-purple-500/5 p-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2">
        <b>
          {row?.humanRange
            ? "사람 검증 유지 기록"
            : row?.note && !row.saved
              ? "보류 기록"
              : row?.saved || ai
                ? "검수 기록"
                : "클립 구간"}
        </b>
        <div className="flex flex-wrap gap-3 text-xs underline">
          {clip.shareId && (
            <a href={"/clip/" + encodeURIComponent(clip.shareId)} target="_blank" rel="noreferrer">
              공개 클립 ↗
            </a>
          )}
          <a
            href={
              "/admin?tab=clip-workflow&video=" +
              encodeURIComponent(clip.videoId) +
              "&platform=" +
              (clip.platform ?? "youtube")
            }
          >
            방송 타임라인
          </a>
        </div>
      </div>
      {original && range("변경 전", original)}
      {(row?.saved || row?.humanRange) && !same && recorded && range("이전 검수", recorded)}
      {range("현재 저장", current)}
      {draft && range("편집 중", draft)}
      {row && !same && (
        <p className="text-amber-700 dark:text-amber-300">과거 기록과 영상 또는 구간이 다릅니다.</p>
      )}
      {music && margins && original && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {margins.map((m, i) => (
              <div className="rounded-lg bg-white p-2 dark:bg-gray-900" key={i}>
                <div className="text-xs">
                  {i ? "뒤" : "앞"} 여백 · 목표 {i ? 3 : 2}초
                </div>
                <strong
                  className={
                    m != null && m < 0.99999
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-blue-600 dark:text-blue-400"
                  }
                >
                  {show(m)}
                </strong>
                <div className={adminMuted + " text-xs"}>
                  기존{" "}
                  {show(i ? (original[1] == null ? null : original[1] - music[1]) : music[0] - original[0])}
                </div>
              </div>
            ))}
          </div>
          <p className={adminMuted + " text-xs"}>
            청취 추정　{time(music[0])} – {time(music[1])}
          </p>
          {margins.some((m) => m != null && m < 0.99999) && (
            <p role="alert">여백 1초 미만 · 재시작 예외 또는 누락 여부를 확인하세요.</p>
          )}
        </>
      )}
      {row?.note && <p className="border-l-2 border-purple-400 pl-3 leading-relaxed">{row.note}</p>}
      {(row?.reviewedAt || ai?.reviewedAt) && (
        <div className={adminMuted + " text-xs"}>
          AI 검수　
          {new Date(row?.reviewedAt ?? ai!.reviewedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
        </div>
      )}
      {row?.marker != null && <small>댓글 기준　{time(row.marker)}</small>}
      {clip.shareId && <PrivateNotes key={clip.shareId} clip={clip} />}
      {comment && (
        <details>
          <summary className="cursor-pointer">팬 댓글 원문</summary>
          <div className="max-h-60 overflow-auto whitespace-pre-wrap break-words text-xs">{comment}</div>
        </details>
      )}
    </section>
  );
}
