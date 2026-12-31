"use client";
import { ReviewEvidence, useEvidence } from "./ReviewEvidence";
import AiClipBadge from "./AiClipBadge";
import { kstDay } from "./clip-types";

/**
 * 클립 상세 패널 — 곡별 보기/전체 목록 공용.
 * 시청 모드: ClipPlayer(구간 전용). 편집 모드: 전체 영상 플레이어 + 시간 편집기.
 */

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  XMarkIcon,
  PencilIcon,
  TrashIcon,
  ArrowsRightLeftIcon,
  NoSymbolIcon,
} from "@heroicons/react/24/outline";
import { CheckCircleIcon as CheckCircleSolid } from "@heroicons/react/24/solid";
import { ClipSourceDetails } from '@/components/clip/ClipSourceDetails';
import { clipNoteOf, clipSourceDescription, clipSourceOf } from '@/shared/utils/clip-source.mjs';
import ClipPlayer from "@/components/clip/ClipPlayer";
import EditVideoPlayer from "@/components/clip/edit/EditVideoPlayer";
import MoveClipDialog from "@/components/clip/edit/MoveClipDialog";
import ClipSourceDialog from "@/components/clip/edit/ClipSourceDialog";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ConfirmDialog";
import ClipTimeEditor from "./ClipTimeEditor";
import AdminRangePanel from '@/components/clip/range/AdminRangePanel';
import ClipVerifyButton, { useClipVerify } from "./ClipVerifyButton";
import {
  type ClipData,
  type EditPlayerAdapter,
  formatTime,
  platformBadgeClass,
  platformLabel,
} from "./clip-types";

interface ClipDetailPanelProps {
  clip: ClipData;
  /** 곡의 기본 클립 길이 (있으면 편집기에 표시) */
  songClipDuration?: number | null;
  onClose: () => void;
  /** 데이터 변경 후 목록 갱신용 */
  onChanged: () => void;
}

interface EditData {
  videoUrl: string;
  sungDate: string;
  startTime: number;
  endTime: number | null;
  description: string;
}

export default function ClipDetailPanel({ clip, songClipDuration, onClose, onChanged }: ClipDetailPanelProps) {
  const { showSuccess, showError } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [editData, setEditData] = useState<EditData>(() => ({
    videoUrl: clip.videoUrl,
    sungDate: kstDay(clip.sungDate) || "",
    startTime: clip.startTime || 0,
    endTime: clip.endTime ?? null,
    description: clipNoteOf(clip) ?? "",
  }));

  // 표시/재생용 클립. 저장 성공 시 이 로컬 상태를 직접 갱신해 즉시 새 값으로 보인다.
  // 동기화는 '다른 클립으로 바뀔 때'(clip._id 변경)만 한다 — 같은 클립의 refetch가
  // (복제 지연으로) 옛 값을 줘도 방금 저장한 값이 되돌아가지 않도록.
  const [displayClip, setDisplayClip] = useState(clip);
  const evidence = useEvidence(clip.shareId);
  const row = evidence.data?.row;
  const old = displayClip.aiClipReview;
  const original = row?.videoId === displayClip.videoId ? row.original :
    old?.videoId === displayClip.videoId && old.previousStart != null ? [old.previousStart, old.previousEnd ?? null] as [number,number|null] : undefined;
  const attribution = clipSourceDescription(clipSourceOf(displayClip));
  useEffect(() => {
    setDisplayClip(clip);
  }, [clip._id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 편집용 플레이어 어댑터
  const [adapter, setAdapter] = useState<EditPlayerAdapter | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);

  // 클립 변경 시 편집 상태 초기화
  useEffect(() => {
    setEditing(false);
    setAdapter(null);
    setEditData({
      videoUrl: clip.videoUrl,
      sungDate: kstDay(clip.sungDate) || "",
      startTime: clip.startTime || 0,
      endTime: clip.endTime ?? null,
      description: clipNoteOf(clip) ?? "",
    });
  }, [clip._id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 뮤테이션 ────────────────────────────────────────────────────

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-clips"] });
    queryClient.invalidateQueries({ queryKey: ["admin-clip-range", clip._id] });
    queryClient.invalidateQueries({ queryKey: ['clip-range'] });
    onChanged();
  };

  // 검증 토글 — 낙관적 로컬 상태(복제 지연 방어)를 배지/버튼이 공유
  const verify = useClipVerify(clip._id, clip.isVerified, onChanged,displayClip.updatedAt, updatedAt=>setDisplayClip(c=>c._id===clip._id?{...c,updatedAt}:c));

  const dirtyRange = editData.startTime !== (displayClip.startTime??0) || editData.endTime !== (displayClip.endTime??null) || editData.videoUrl!==displayClip.videoUrl;
  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/clips", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clipId: clip._id,
          action: "updateClip",
          data: {
            expectedUpdatedAt: displayClip.updatedAt,
            ...(editData.sungDate && editData.sungDate !== kstDay(displayClip.sungDate) && {sungDate:editData.sungDate}),
            ...(editData.videoUrl !== displayClip.videoUrl && { videoUrl: editData.videoUrl }),
            startTime: editData.startTime,
            endTime: editData.endTime,
            description: editData.description,
          },
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error?.message || result.error || "저장 실패");

      return result.clip as ClipData;
    },
    onSuccess: (updated) => {
      showSuccess("저장 완료", "클립 정보가 수정되었습니다.");
      setEditing(false);
      // 패널/플레이어가 즉시 새 값으로 보이도록 로컬 표시 상태를 직접 갱신
      setDisplayClip((prev) => ({
        ...prev,
        ...updated,
      }));
      verify.setVerified(updated.isVerified);
      // 목록은 기존대로 invalidate→refetch로 갱신(원래 정상 동작했음).
      // 패널은 위 displayClip이 즉시 새 값을 유지하므로 refetch가 옛 값을 줘도 무방.
      invalidate();
    },
    onError: (e) => showError("저장 실패", e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/admin/clips?clipId=${clip._id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error || "삭제 실패");
    },
    onSuccess: () => {
      showSuccess("삭제 완료", "클립이 삭제되었습니다.");
      invalidate();
      onClose();
    },
    onError: (e) => showError("삭제 실패", e.message),
  });

  const defaultDurationMutation = useMutation({
    mutationFn: async (duration: number) => {
      const res = await fetch(`/api/songdetails/${clip.songId}/clip-duration`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipDuration: duration }),
      });
      const result = await res.json();
      if (!result.success) throw new Error(result.error?.message || "기본 길이 저장 실패");
      return duration;
    },
    onSuccess: (duration) => {
      showSuccess("기본 길이 등록", `"${clip.title}"의 기본 클립 길이가 ${formatTime(duration)}로 저장되었습니다.`);
      invalidate();
    },
    onError: (e) => showError("저장 실패", e.message),
  });

  const handleDelete = async () => {
    const ok = await confirm.confirm({
      title: "클립 삭제",
      message: `"${clip.title} - ${clip.artist}" 클립을 삭제하시겠습니까?\n되돌릴 수 없습니다.`,
      confirmText: "삭제",
      cancelText: "취소",
      type: "danger",
    });
    if (ok) deleteMutation.mutate();
  };

  return (
    <div className="rounded-2xl border border-light-primary/20 bg-white/80 shadow-sm dark:border-dark-primary/20 dark:bg-gray-900/70 overflow-hidden">
      {/* 헤더 */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-light-primary/15 dark:border-dark-primary/15">
        <div className="min-w-0 flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded text-xs flex-shrink-0 ${platformBadgeClass(clip.platform)}`}>
            {platformLabel(clip.platform)}
          </span>
          <AiClipBadge clip={displayClip} verified={verify.verified} />
          {verify.verified && (
            <span className="px-2 py-0.5 rounded text-xs bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center gap-1 flex-shrink-0">
              <CheckCircleSolid className="w-3 h-3" />
              검증됨
            </span>
          )}
          <h4 className="font-semibold text-light-text dark:text-dark-text truncate">
            {clip.title} <span className="font-normal text-light-text/60 dark:text-dark-text/60">— {clip.artist}</span>
          </h4>
        </div>
        <button onClick={onClose} disabled={publishing} className="p-1.5 rounded-lg hover:bg-light-primary/10 dark:hover:bg-dark-primary/20 text-light-text/60 dark:text-dark-text/60 transition-colors flex-shrink-0">
          <XMarkIcon className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {evidence.isError && <p role="alert">검수 기록을 불러오지 못했습니다.</p>}
        <ReviewEvidence clip={displayClip} row={row} comment={evidence.data?.comment}
          draft={editing ? [editData.startTime,editData.endTime] : undefined} />
        {/* 플레이어 */}
        {!editing ? (
          <ClipPlayer
            // 편집 저장으로 시간이 바뀌면 key가 달라져 새 구간으로 재마운트된다
            key={`view-${displayClip._id}-${displayClip.startTime ?? 0}-${displayClip.endTime ?? "end"}`}
            platform={displayClip.platform || "youtube"}
            videoId={displayClip.videoId}
            posterDescription={clipNoteOf(displayClip)}
            startTime={displayClip.startTime || 0}
            endTime={displayClip.endTime}
            extendedControls
            className="max-w-2xl mx-auto"
          />
        ) : (
          <EditVideoPlayer
            key={`edit-${clip._id}`}
            platform={displayClip.platform === "chzzk" ? "chzzk" : "youtube"}
            videoId={displayClip.videoId}
            videoUrl={displayClip.videoUrl}
            startTime={editData.startTime}
            onAdapter={setAdapter}
            onTime={setCurrentTime}
            onPlaying={setIsPlaying}
            className="max-w-2xl mx-auto"
          />
        )}

        {!editing ? (
          /* ── 정보 + 액션 ── */
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="text-sm text-light-text/70 dark:text-dark-text/70 space-y-1">
              <div>
                구간 <span className="font-mono text-light-text dark:text-dark-text">{formatTime(displayClip.startTime || 0)}</span>
                {displayClip.endTime != null && (
                  <>
                    {" ~ "}
                    <span className="font-mono text-light-text dark:text-dark-text">{formatTime(displayClip.endTime)}</span>
                    <span className="ml-2 text-xs">(길이 {formatTime(displayClip.endTime - (displayClip.startTime || 0))})</span>
                  </>
                )}
              </div>
              <div className="text-xs">
                {kstDay(clip.sungDate)} · 등록자 {clip.addedByName}
              </div>
            </div>
            <ClipSourceDetails clip={displayClip} detailed className="mt-1 space-y-0.5 text-xs text-light-text/65 dark:text-dark-text/65" />
            <div className="flex items-center gap-2 flex-wrap">
              <ClipVerifyButton verified={verify.verified} onToggle={verify.toggle} isPending={verify.isPending || publishing} />
              <button
                onClick={() => { setEditData({videoUrl:displayClip.videoUrl, sungDate:kstDay(displayClip.sungDate)||"",startTime:displayClip.startTime??0,endTime:displayClip.endTime??null,description:clipNoteOf(displayClip)??""});setEditing(true); }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-light-accent dark:bg-dark-accent text-white hover:shadow-md transition-all"
              >
                <PencilIcon className="w-4 h-4" />
                비교 청취 · 편집
              </button>
              <button
                onClick={() => setMoveOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-light-primary/30 dark:border-dark-primary/30 text-light-text/80 dark:text-dark-text/80 hover:bg-light-primary/10 dark:hover:bg-dark-primary/20 transition-colors"
              >
                <ArrowsRightLeftIcon className="w-4 h-4" />
                곡 바꾸기
              </button>
              <button
                onClick={() => setSourceOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-light-primary/30 dark:border-dark-primary/30 text-light-text/80 dark:text-dark-text/80 hover:bg-light-primary/10 dark:hover:bg-dark-primary/20 transition-colors"
              >
                <NoSymbolIcon className="w-4 h-4" />
                {clip.sourceUnavailable ? "재생 불가 해제" : "재생 불가로 표시"}
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50 transition-colors"
              >
                <TrashIcon className="w-4 h-4" />
                삭제
              </button>
            </div>
          </div>
        ) : (
          /* ── 편집 폼 ── */
          <div className="space-y-4 max-w-2xl mx-auto">
            <AdminRangePanel key={clip._id} clipId={clip._id} draft={editData}
              onBusy={setPublishing} disabled={publishing || saveMutation.isPending || verify.isPending || editData.videoUrl !== displayClip.videoUrl}
              onImport={range => setEditData(prev => ({ ...prev, ...range }))}
              preview={adapter ? time => { adapter.seekTo(time); adapter.play(); } : undefined}
              onSaved={saved => { const next = { ...displayClip, ...saved } as ClipData; setDisplayClip(next); verify.setVerified(true); onChanged(); }} />
            <ClipTimeEditor
              previewId={clip._id}
              original={original}
              compare
              startTime={editData.startTime}
              endTime={editData.endTime}
              onChange={(patch) => setEditData((prev) => ({ ...prev, ...patch }))}
              adapter={adapter}
              currentTime={currentTime}
              isPlaying={isPlaying}
              songClipDuration={songClipDuration ?? clip.songDetail?.clipDuration}
              onSetDefaultDuration={(d) => defaultDurationMutation.mutate(d)}
              savingDefault={defaultDurationMutation.isPending}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-light-text/60 dark:text-dark-text/60 mb-1">부른 날짜</label>
                <input
                  type="date"
                  value={editData.sungDate}
                  onChange={(e) => setEditData((prev) => ({ ...prev, sungDate: e.target.value }))}
                  className="w-full px-2 py-1.5 text-sm rounded border border-light-primary/20 dark:border-dark-primary/20 bg-white dark:bg-gray-800 text-light-text dark:text-dark-text"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-text/60 dark:text-dark-text/60 mb-1">영상 URL</label>
                <input
                  type="url"
                  value={editData.videoUrl}
                  onChange={(e) => setEditData((prev) => ({ ...prev, videoUrl: e.target.value }))}
                  className="w-full px-2 py-1.5 text-sm rounded border border-light-primary/20 dark:border-dark-primary/20 bg-white dark:bg-gray-800 text-light-text dark:text-dark-text"
                  placeholder="유튜브 또는 치지직 다시보기 URL"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-light-text/60 dark:text-dark-text/60 mb-1">메모</label>
              {attribution && <p className="mb-1 text-xs text-light-text/60 dark:text-dark-text/60">{attribution}</p>}
              <textarea
                rows={2}
                value={editData.description}
                onChange={(e) => setEditData((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full px-2 py-1.5 text-sm rounded border border-light-primary/20 dark:border-dark-primary/20 bg-white dark:bg-gray-800 text-light-text dark:text-dark-text"
                maxLength={500}
              />
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <ClipVerifyButton verified={verify.verified} onToggle={verify.toggle} isPending={verify.isPending || publishing || dirtyRange || saveMutation.isPending} />
              <div className="flex gap-2">
              <button
                onClick={() => setEditing(false)}
                disabled={publishing}
                className="px-4 py-2 text-sm rounded-lg border border-light-primary/30 dark:border-dark-primary/30 text-light-text/70 dark:text-dark-text/70 hover:bg-light-primary/10 dark:hover:bg-dark-primary/20 transition-colors"
              >
                취소
              </button>
              <button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || publishing}
                className="px-4 py-2 text-sm rounded-lg bg-light-accent dark:bg-dark-accent text-white hover:shadow-md disabled:opacity-50 transition-all"
              >
                {saveMutation.isPending ? "저장 중..." : "저장"}
              </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <MoveClipDialog
        open={moveOpen}
        clipIds={[clip._id]}
        currentSong={{ title: clip.title, artist: clip.artist }}
        onClose={() => setMoveOpen(false)}
        onMoved={(result) => { invalidate(); if (result) onClose(); }}
      />
      <ClipSourceDialog
        open={sourceOpen}
        clipId={clip._id}
        unavailable={!!clip.sourceUnavailable}
        onClose={() => setSourceOpen(false)}
        onChanged={() => invalidate()}
      />
    </div>
  );
}
