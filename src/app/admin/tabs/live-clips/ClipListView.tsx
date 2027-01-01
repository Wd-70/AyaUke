"use client";
import ClipMetadata from "./ClipMetadata";
import AiClipBadge from "./AiClipBadge";

/**
 * 전체 클립 목록 — 서버 페이지네이션 + 필터(검증/플랫폼/검색/등록자/정렬).
 */

import { useEffect, useRef, useState } from "react";
import { adminControl, adminPanel } from "@/components/admin/AdminPrimitives";
import { useOverlayHistory } from "@/shared/motion/useOverlayHistory";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ClipSourceDetails } from '@/components/clip/ClipSourceDetails';
import Image from "next/image";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { CheckCircleIcon as CheckCircleSolid } from "@heroicons/react/24/solid";
import { useDebounce } from "@/hooks/useDebounce";
import ClipDetailPanel from "./ClipDetailPanel";
import PaginationControl from "./PaginationControl";
import {
  type ClipData,
  type Pagination,
  platformBadgeClass,
  platformLabel,
  thumbnailSrc,
} from "./clip-types";

const selectClass = adminControl;

type FilterBy = "all" | "verified" | "ai" | "unverified" | "unavailable" | "recommended";
type Platform = "all" | "youtube" | "chzzk";
/** 탭 위 숫자 카드에서 들어올 때의 조건 */
export type ClipListFilter = { filterBy?: FilterBy; platform?: Platform };

export default function ClipListView({ initialFilter }: { initialFilter?: ClipListFilter } = {}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filterBy, setFilterBy] = useState<FilterBy>(initialFilter?.filterBy ?? "all");
  const [platform, setPlatform] = useState<Platform>(initialFilter?.platform ?? "all");
  const [sortBy, setSortBy] = useState<"recent" | "sungDate" | "songTitle" | "addedBy" | "verified" | "reviewed" | "rangeSupport" | "rangeTrim">("recent");
  // 선택 클립은 id만 보관하고 실제 데이터는 쿼리 결과에서 파생한다.
  // (객체를 복사해 두면 편집 저장 후 목록만 refetch되어 선택 클립이 옛 값으로 남음)
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  // 열린 상세 패널은 뒤로가기로 닫힌다(관리자 페이지를 떠나지 않게)
  useOverlayHistory(!!selectedClipId, () => setSelectedClipId(null));
  // 상세 패널은 목록 위에 열리므로, 아래쪽 클립을 골랐으면 패널로 올려 준다
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedClipId) return;
    const el = panelRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [selectedClipId]);

  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-clips", "list", page, debouncedSearch, filterBy, platform, sortBy],
    queryFn: async () => {
      const params = new URLSearchParams({
        view: "clips",
        page: String(page),
        limit: "20",
        sortBy,
        filterBy,
        platform,
        ...(debouncedSearch && { search: debouncedSearch }),
      });
      const res = await fetch(`/api/admin/clips?${params}`, { cache: "no-store" });
      const result = await res.json();
      if (!result.success) throw new Error(result.error?.message || "클립을 불러오지 못했습니다.");
      return result.data as { clips: ClipData[]; pagination: Pagination };
    },
    placeholderData: keepPreviousData,
  });

  const resetPage = () => setPage(1);

  // 소스 숨김 해제(복구)
  const restoreSource = async (clipId: string) => {
    await fetch("/api/admin/clips/check-sources", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clipId }),
    }).catch(() => {});
    refetch();
  };

  // 현재 페이지 데이터에서 선택 클립을 파생 → 저장 후 refetch되면 자동으로 새 값 반영
  const selectedClip = data?.clips.find((c) => c._id === selectedClipId) ?? null;

  return (
    <div className="space-y-4">
      {/* 필터 바 */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-light-text/40 dark:text-dark-text/40" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPage();
            }}
            placeholder="곡명, 아티스트, 등록자 검색"
            aria-label="클립 검색"
            className={`${adminControl} w-full pl-9`}
          />
        </div>
        <select aria-label="상태" value={filterBy} onChange={(e) => { setFilterBy(e.target.value as typeof filterBy); resetPage(); }} className={selectClass}>
          <option value="all">전체 상태</option>
          <option value="verified">사람 검증</option>
          <option value="ai">AI 검증</option>
          <option value="unverified">미검증</option>
          <option value="recommended">커뮤니티 추천 있음</option>
          <option value="unavailable">재생불가(소스없음)</option>
        </select>
        <select aria-label="플랫폼" value={platform} onChange={(e) => { setPlatform(e.target.value as typeof platform); resetPage(); }} className={selectClass}>
          <option value="all">모든 플랫폼</option>
          <option value="youtube">유튜브</option>
          <option value="chzzk">치지직</option>
        </select>
        <select aria-label="정렬" value={sortBy} onChange={(e) => { setSortBy(e.target.value as typeof sortBy); resetPage(); }} className={selectClass}>
          <option value="recent">등록 최신순</option>
          <option value="sungDate">부른 날짜순</option>
          <option value="songTitle">곡명순</option>
          <option value="addedBy">등록자순</option>
          <option value="verified">검증 우선</option>
          <option value="reviewed">최근 검수순</option>
          <option value="rangeSupport">추천 확인 수순</option>
          <option value="rangeTrim">불필요한 끝부분 축소순</option>
        </select>
      </div>

      {/* 클립 상세 (선택 시) */}
      {selectedClip && (
        <div ref={panelRef} className="scroll-mt-28">
        <ClipDetailPanel
          clip={selectedClip}
          songClipDuration={selectedClip.songDetail?.clipDuration}
          onClose={() => setSelectedClipId(null)}
          onChanged={() => refetch()}
        />
        </div>
      )}

      {/* 목록 */}
      <div className={`${adminPanel} overflow-hidden`}>
        {isLoading ? (
          <div className="flex justify-center p-12">
            <div className="w-7 h-7 border-2 border-light-accent/30 dark:border-dark-accent/30 border-t-light-accent dark:border-t-dark-accent rounded-full animate-spin" />
          </div>
        ) : !data || data.clips.length === 0 ? (
          <p className="p-8 text-sm text-light-text/50 dark:text-dark-text/50 text-center">조건에 맞는 클립이 없습니다.</p>
        ) : (
          <ul className="divide-y divide-light-primary/10 dark:divide-dark-primary/10">
            {data.clips.map((clip) => (
              <li key={clip._id}>
                <button
                  onClick={() => setSelectedClipId(clip._id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-light-primary/5 dark:hover:bg-dark-primary/10 transition-colors ${
                    selectedClipId === clip._id ? "bg-light-accent/10 dark:bg-dark-accent/10" : ""
                  }`}
                >
                  <div className="relative w-20 h-12 flex-shrink-0 rounded overflow-hidden bg-gray-200 dark:bg-gray-700">
                    <Image src={thumbnailSrc(clip)} alt="" fill className="object-cover" unoptimized />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-light-text dark:text-dark-text truncate">
                      {clip.songDetail?.titleAlias || clip.title}
                      <span className="ml-1.5 font-normal text-light-text/50 dark:text-dark-text/50">
                        {clip.songDetail?.artistAlias || clip.artist}
                      </span>
                    </div>
                    <ClipMetadata clip={clip} />
                    {sortBy === "reviewed" && clip.currentReviewedAt && (
                      <div className="text-xs text-light-text/65 dark:text-dark-text/65">
                        검수 <time dateTime={clip.currentReviewedAt}>{new Date(clip.currentReviewedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</time>
                      </div>
                    )}
                    <ClipSourceDetails clip={clip} className="mt-0.5 space-y-0.5 text-xs text-light-text/65 dark:text-dark-text/65" />
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {clip.sourceUnavailable && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); restoreSource(clip._id); }}
                        className="px-1.5 py-0.5 rounded text-[11px] bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-900/60 cursor-pointer"
                        title="원본 소스 없음(숨김). 클릭하면 숨김 해제(복구)합니다."
                      >
                        재생불가 ↺
                      </span>
                    )}
                    <span className={`px-1.5 py-0.5 rounded text-[11px] ${platformBadgeClass(clip.platform)}`}>
                      {platformLabel(clip.platform)}
                    </span>
                    <AiClipBadge clip={clip} />
                    {clip.isVerified && <CheckCircleSolid className="w-4 h-4 text-emerald-500" />}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {data && <PaginationControl pagination={data.pagination} onPageChange={setPage} />}
      </div>
    </div>
  );
}
