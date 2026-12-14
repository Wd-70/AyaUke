"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion } from "framer-motion";
import { Song } from "@/types";
import {
  MusicalNoteIcon,
  MagnifyingGlassIcon,
  ArrowTopRightOnSquareIcon,
  QueueListIcon,
} from "@heroicons/react/24/outline";
import { MicrophoneIcon } from "@heroicons/react/24/solid";
import LikeHeart from "./LikeHeart";
import { useQueryClient } from "@tanstack/react-query";
import { useLike } from "@/hooks/useLikes";
import { useSongPlaylists } from "@/hooks/useGlobalPlaylists";
import { useSongVideos, prefetchSongVideos } from "@/hooks/useSongVideos";
import PlaylistContextMenu from "./PlaylistContextMenu";
import SongDetailModal from "./SongDetailModal";
import { useOverlayHistory } from "@/shared/motion/useOverlayHistory";
import { hasOverlayAbove } from "@/shared/motion/overlay-stack";
import { canMorph, morph } from "@/shared/motion/morph";
import { useClipRangeEditor } from './clip/range/ClipRangeProvider';
import OfficialCornerFold from "./OfficialCornerFold";
import { isOfficialSong } from "@/shared/utils/song-source";

/** 언어 짧은 표기(리스트 보기)와 글자색(모바일 카드 정보 줄) — 색은 데스크톱 언어 배지와 같은 계열 */
const LANGUAGE_LABELS: Record<string, { short: string; text: string }> = {
  Korean: { short: "KR", text: "text-blue-600 dark:text-blue-300" },
  English: { short: "EN", text: "text-purple-600 dark:text-purple-300" },
  Japanese: { short: "JP", text: "text-pink-600 dark:text-pink-300" },
  Chinese: { short: "CN", text: "text-gray-500 dark:text-gray-400" },
  Other: { short: "기타", text: "text-gray-500 dark:text-gray-400" },
};

interface SongCardProps {
  song: Song;
  showNumber?: boolean;
  number?: number;
  /** 리스트(compact) 보기: 슬림한 한 줄 행으로 렌더 */
  compact?: boolean;
  onDialogStateChange?: (isOpen: boolean) => void;
}

export default function SongCard({
  song: initialSong,
  showNumber = false,
  number,
  compact = false,
  onDialogStateChange,
}: SongCardProps) {
  const [song, setSong] = useState(initialSong);
  useEffect(() => setSong(initialSong), [initialSong]);
  const queryClient = useQueryClient();
  const rangeEditor = useClipRangeEditor();
  const { liked, isLoading: likeLoading, toggleLike } = useLike(song.id);
  const { playlists: songPlaylists } = useSongPlaylists(song.id);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showPlaylistMenu, setShowPlaylistMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });

  // 라이브 클립 메타데이터 — TanStack Query 캐시(재오픈 즉시 + hover 프리페치).
  // 다이얼로그가 열리면(enabled) 자동 로드, 곡별 캐시는 query key로 분리된다.
  const { songVideos, videosLoading, setSongVideos, loadSongVideos } =
    useSongVideos(song.id, isExpanded);

  // 카드에 마우스를 올리면 그 곡의 클립 목록을 미리 받아둔다(열 때 즉시 표시).
  const prefetchClips = useCallback(
    () => prefetchSongVideos(queryClient, song.id),
    [queryClient, song.id]
  );

  // 카드 → 상세 모핑(View Transitions). 지원 여부는 하이드레이션 뒤에 정한다(서버엔 document가 없다).
  const cardRef = useRef<HTMLDivElement>(null);
  const continueClipRef = useRef<(() => void) | null>(null);
  const [morphable, setMorphable] = useState(false);
  useEffect(() => setMorphable(canMorph()), []);
  const openDialog = useCallback(() => {
    if (!morphable) return setIsExpanded(true);
    morph('song-morph', cardRef.current, () => setIsExpanded(true), () => document.querySelector('[data-song-sheet]'));
  }, [morphable]);

  // 다이얼로그 닫기 — 열린 상세가 카드 자리로 돌아가며 줄어든다
  const handleCloseDialog = useCallback(() => {
    continueClipRef.current?.();
    if (!morphable) return setIsExpanded(false);
    morph('song-morph', document.querySelector('[data-song-sheet]'), () => setIsExpanded(false), () => cardRef.current);
  }, [morphable]);
  // 열린 상세는 히스토리 한 칸 — 뒤로가기로 닫힌다.
  useOverlayHistory(isExpanded, handleCloseDialog);

  // ESC 키로 닫기
  useEffect(() => {
    if (!isExpanded || rangeEditor.isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // 상세 위에 뜬 창(시트·확인 창)이 있으면 그 창만 닫히게 둔다
        if (hasOverlayAbove(document.querySelector('[data-song-sheet]'))) return;
        event.preventDefault();
        handleCloseDialog();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded, handleCloseDialog, rangeEditor.isOpen]);

  const languageColors = {
    Korean: "bg-blue-500",
    English: "bg-purple-500",
    Japanese: "bg-pink-500",
  };

  // 키 조절 포맷팅 함수
  const formatKeyAdjustment = (keyAdjustment: number | null | undefined) => {
    if (keyAdjustment === null || keyAdjustment === undefined) return null;
    if (keyAdjustment === 0) return "원본키";
    return keyAdjustment > 0 ? `+${keyAdjustment}키` : `${keyAdjustment}키`;
  };

  // 표시할 제목과 아티스트 결정
  const displayTitle = song.titleAlias || song.title;
  const displayArtist = song.artistAlias || song.artist;

  // 이미지 없는 카드용: 제목 시드 기반 브랜드 계열 그라데이션 (곡마다 고유, 결정적)
  const noImageGradient = useMemo(() => {
    const palettes = [
      "from-light-accent/15 to-light-purple/10 dark:from-dark-accent/20 dark:to-dark-purple/15",
      "from-light-purple/15 to-light-secondary/10 dark:from-dark-purple/20 dark:to-dark-secondary/15",
      "from-light-secondary/15 to-light-accent/10 dark:from-dark-secondary/20 dark:to-dark-accent/15",
      "from-light-primary/15 to-light-accent/10 dark:from-dark-primary/25 dark:to-dark-accent/15",
    ];
    const seed = `${song.title}${song.artist}`;
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return palettes[h % palettes.length];
  }, [song.title, song.artist]);

  // YouTube URL에서 비디오 ID 추출
  const getYouTubeVideoId = (url: string) => {
    const regex =
      /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  // MR 링크에서 YouTube URL 찾기
  const getYouTubeMRLink = () => {
    // mrLinks 사용
    const mrLinks = song.mrLinks;
    if (!mrLinks || mrLinks.length === 0) return null;
    const selectedMR = mrLinks[song.selectedMRIndex || 0];
    if (!selectedMR) return null;

    // URL에 시간 파라미터 추가
    let urlWithTime = selectedMR.url;
    if (selectedMR.skipSeconds && selectedMR.skipSeconds > 0) {
      // 기존 URL에 t 파라미터가 있는지 확인
      const hasTimeParam =
        urlWithTime.includes("&t=") || urlWithTime.includes("?t=");
      if (!hasTimeParam) {
        const separator = urlWithTime.includes("?") ? "&" : "?";
        urlWithTime = `${urlWithTime}${separator}t=${selectedMR.skipSeconds}`;
      }
    }

    const videoId = getYouTubeVideoId(urlWithTime);
    return videoId
      ? {
          videoId,
          skipSeconds: selectedMR.skipSeconds || 0,
          fullUrl: urlWithTime,
        }
      : null;
  };

  const youtubeMR = getYouTubeMRLink();

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (youtubeMR) {
      // MR 링크가 있으면 새 창에서 열기
      window.open(youtubeMR.fullUrl, "_blank");
    } else {
      // MR 링크가 없으면 검색 기능 실행
      handleMRSearch(e);
    }
  };

  const handleMRSearch = (e: React.MouseEvent) => {
    e.stopPropagation();
    // 직접 YouTube 검색 수행 (더 안정적)
    const searchQuery = encodeURIComponent(
      `${displayTitle} ${displayArtist} karaoke MR`
    );
    window.open(
      `https://www.youtube.com/results?search_query=${searchQuery}`,
      "_blank"
    );
  };

  const [likePop, setLikePop] = useState(0);
  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!liked) setLikePop((p) => p + 1);
    await toggleLike();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuPosition({
      x: e.clientX,
      y: e.clientY,
    });
    setShowPlaylistMenu(true);
  };

  // 모달이 열린 동안 뷰포트 높이(--vh) 설정 + body 스크롤 잠금.
  // SongDetailModal이 높이 계산에 --vh에 의존하고 스크롤 잠금은 직접 하지 않으므로 여기서 관리.
  useEffect(() => {
    const setViewportHeight = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty("--vh", `${vh}px`);
    };
    const restore = () => {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
      document.body.style.touchAction = "";
      document.documentElement.style.overflow = "";
    };

    if (isExpanded) {
      setViewportHeight();
      window.addEventListener("resize", setViewportHeight);
      window.addEventListener("orientationchange", setViewportHeight);
      document.body.style.overflow = "hidden";
      document.body.style.paddingRight = "0px";
      document.body.style.touchAction = "none";
      document.documentElement.style.overflow = "hidden";
    } else {
      window.removeEventListener("resize", setViewportHeight);
      window.removeEventListener("orientationchange", setViewportHeight);
      restore();
    }

    return () => {
      window.removeEventListener("resize", setViewportHeight);
      window.removeEventListener("orientationchange", setViewportHeight);
      restore();
    };
  }, [isExpanded]);

  // 다이얼로그 상태 변경 시 부모 컴포넌트에 알림
  useEffect(() => {
    onDialogStateChange?.(isExpanded);
  }, [isExpanded, onDialogStateChange]);

  const handleCardClick = () => {
    // 다이얼로그 토글 — 닫을 때는 공통 함수 사용
    if (isExpanded) {
      handleCloseDialog();
    } else {
      openDialog();
    }
  };


  const keyLabel = formatKeyAdjustment(song.keyAdjustment);
  const language = song.language ? LANGUAGE_LABELS[song.language] ?? { short: song.language.slice(0, 2).toUpperCase(), text: "text-gray-500 dark:text-gray-400" } : null;
  const mrIcon = youtubeMR
    ? <ArrowTopRightOnSquareIcon className="w-4 h-4" aria-hidden="true" />
    : <MagnifyingGlassIcon className="w-4 h-4" aria-hidden="true" />;
  const mrLabel = youtubeMR ? "MR 열기" : "MR 검색";

  // 내 플레이리스트 배지(최대 2개 + 나머지 수) — 데스크톱 배지 줄과 모바일 정보 줄이 함께 쓴다
  const playlistBadges = (
    <>
      {songPlaylists.slice(0, 2).map((playlist) => (
        <span
          key={playlist._id}
          className="inline-flex max-w-[10rem] items-center gap-1 px-2 py-0.5 md:py-1 rounded-full text-xs font-medium
                   bg-light-purple/10 dark:bg-dark-secondary/20
                   text-light-purple dark:text-dark-secondary
                   border border-light-purple/20 dark:border-dark-secondary/25"
        >
          <QueueListIcon className="w-3 h-3 shrink-0" />
          <span className="truncate">{playlist.name}</span>
        </span>
      ))}
      {songPlaylists.length > 2 && (
        <span className="px-2 py-0.5 md:py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
          +{songPlaylists.length - 2}
        </span>
      )}
    </>
  );

  // 모바일 카드 정보 줄: 언어 · 부른 횟수 · 키
  const mobileMeta: { key: string; node: React.ReactNode }[] = [];
  if (song.language) mobileMeta.push({ key: "lang", node: <span className={`font-medium ${language?.text ?? ""}`}>{song.language}</span> });
  if (song.sungCount !== undefined && song.sungCount > 0) {
    mobileMeta.push({
      key: "sung",
      node: (
        <span className="inline-flex items-center gap-0.5 font-medium text-amber-600 dark:text-amber-300" title="부른 횟수">
          <MicrophoneIcon className="w-3 h-3" aria-hidden="true" />{song.sungCount}
        </span>
      ),
    });
  }
  if (keyLabel) mobileMeta.push({ key: "key", node: <span>{keyLabel}</span> });

  // SongCard 컴포넌트 메인 렌더링
  return (
    <>
      {/* 리스트(compact) 보기 — 슬림한 한 줄 행.
          상세가 열려도 카드는 그대로 둔다(빠지면 뒤 목록이 밀리고, 닫을 때 재등장한다). */}
      {compact && (
        <div
          ref={cardRef}
          onClick={handleCardClick}
          onContextMenu={handleContextMenu}
          onMouseEnter={prefetchClips}
          className="group relative flex items-center gap-3 rounded-lg border border-light-primary/20 dark:border-dark-primary/20
                     bg-white/60 dark:bg-gray-900/50 px-3 py-2.5 cursor-pointer overflow-hidden
                     can-hover:hover:border-light-accent/40 can-hover:dark:hover:border-dark-accent/40 can-hover:hover:bg-light-primary/5 can-hover:dark:hover:bg-dark-primary/10
                     transition-colors duration-200"
        >
          {isOfficialSong(song) && <OfficialCornerFold size={16} />}
          {showNumber && number && (
            <span className="shrink-0 w-6 text-center text-xs font-bold text-light-accent dark:text-dark-accent">{number}</span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-medium text-sm text-light-text dark:text-dark-text">{displayTitle}</span>
              {language && (
                <span className={`shrink-0 text-[10px] font-semibold leading-none ${language.text}`} title={song.language}>
                  {language.short}
                </span>
              )}
            </div>
            <p className="truncate text-xs text-light-text/55 dark:text-dark-text/55">
              {displayArtist}
              {keyLabel && <span className="text-light-text/45 dark:text-dark-text/45"> · {keyLabel}</span>}
            </p>
          </div>
          {song.sungCount !== undefined && song.sungCount > 0 && (
            <span className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-300">
              <MicrophoneIcon className="w-3 h-3" />{song.sungCount}
            </span>
          )}
          <button
            onClick={handleLike}
            disabled={likeLoading}
            // 손가락 크기 터치 영역(40px) — 행 높이는 음수 여백으로 그대로. 빗나가면 상세가 열려 버렸다
            className="shrink-0 -my-2.5 -mr-2 p-3 rounded-full can-hover:hover:bg-light-primary/10 can-hover:dark:hover:bg-dark-primary/15 disabled:opacity-50"
            title={liked ? "좋아요 취소" : "좋아요"}
            aria-label={liked ? "좋아요 취소" : "좋아요"}
          >
            <LikeHeart liked={liked} popKey={likePop} className={`w-4 h-4 ${liked ? "text-red-500" : "text-light-text/40 dark:text-dark-text/40"}`} />
          </button>
        </div>
      )}

      {/* 일반 카드 — 데스크톱(md~)은 높이 고정 카드, 모바일은 내용 높이에 맞춘 압축 카드(정보 한 줄 + 작은 MR 버튼).
          hover 효과는 마우스가 있는 기기에서만(can-hover) — 터치 뒤 강조가 남지 않게. */}
      {!compact && (
        <motion.div
          ref={cardRef}
          whileHover={{ y: -5 }}
          whileTap={{ scale: 0.98 }}
          transition={{ duration: 0.2 }}
          onClick={handleCardClick}
          onContextMenu={handleContextMenu}
          onMouseEnter={prefetchClips}
          className="group relative rounded-xl border border-light-primary/20 dark:border-dark-primary/20
                     can-hover:hover:border-light-accent/40 can-hover:dark:hover:border-dark-accent/40
                     can-hover:hover:shadow-xl can-hover:hover:shadow-light-accent/5 can-hover:dark:hover:shadow-dark-accent/10
                     transition-all duration-300 overflow-hidden cursor-pointer md:h-52"
        >
          {/* 공식 등록곡 — 좌상단 접힌 코너 (텍스트 없이 절제된 표식) */}
          {isOfficialSong(song) && <OfficialCornerFold size={22} />}
          {song.imageUrl ? (
            /* 앨범 이미지가 있을 때 */
            <>
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 can-hover:group-hover:scale-110"
                style={{ backgroundImage: `url(${song.imageUrl})` }}
              />
              {/* 라이트/다크모드별 오버레이 */}
              <div
                className="absolute inset-0 bg-white/30 dark:bg-black/20
                              can-hover:group-hover:bg-white/25 can-hover:dark:group-hover:bg-black/15
                              transition-colors duration-300"
              />
              {/* 하단 그라데이션 */}
              <div
                className="absolute inset-0 bg-gradient-to-t
                              from-white/60 via-white/15 to-transparent
                              dark:from-black/50 dark:via-black/10 dark:to-transparent"
              />
            </>
          ) : (
            /* 이미지가 없을 때 - 곡별 고유 그라데이션 + 음표 워터마크 */
            <>
              <div className={`absolute inset-0 bg-gradient-to-br ${noImageGradient}`}></div>
              <MusicalNoteIcon
                className="absolute -bottom-4 -right-3 w-28 h-28 text-light-accent/10 dark:text-dark-accent/10
                           rotate-12 pointer-events-none transition-transform duration-500 can-hover:group-hover:scale-110 can-hover:group-hover:rotate-6"
              />
              <div
                className="absolute inset-0 bg-gradient-to-br from-light-accent/5 to-light-purple/5
                              dark:from-dark-accent/5 dark:to-dark-purple/5 opacity-0
                              can-hover:group-hover:opacity-100 transition-opacity duration-300"
              ></div>
            </>
          )}

          <div
            className={`relative flex h-full flex-col p-4 md:p-6 ${
              song.imageUrl
                ? "bg-white/20 dark:bg-gray-900/20 backdrop-blur-[1px]"
                : "bg-white/45 dark:bg-gray-900/45 backdrop-blur-sm"
            }`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 md:mb-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 md:flex-wrap md:mb-2">
                  <h3
                    className="text-base md:text-lg font-semibold text-light-text dark:text-dark-text
                                 line-clamp-1 can-hover:group-hover:text-light-accent can-hover:dark:group-hover:text-dark-accent
                                 transition-colors duration-300 flex-1"
                  >
                    {showNumber && number && (
                      <span className="text-light-accent dark:text-dark-accent font-bold mr-2">
                        {number}.
                      </span>
                    )}
                    {displayTitle}
                  </h3>
                  {keyLabel && (
                    <span
                      className="hidden md:inline-block px-2 py-1 text-xs font-medium rounded-md
                                   bg-light-primary/10 dark:bg-dark-primary/25
                                   text-light-text/55 dark:text-dark-text/55 flex-shrink-0"
                    >
                      {keyLabel}
                    </span>
                  )}
                </div>
                <p className="text-sm text-light-text/70 dark:text-dark-text/70 md:mb-3 line-clamp-1">
                  {displayArtist}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button
                  onClick={handleLike}
                  disabled={likeLoading}
                  // 모바일: 테두리 없이 손가락 크기(44px) 터치 영역, 바깥 여백은 음수로 상쇄. 데스크톱: 작은 알약
                  className="-mr-2 -mt-2.5 md:m-0 flex min-h-11 min-w-11 md:min-h-0 md:min-w-[3rem] items-center justify-center gap-1
                             px-2.5 md:px-2 md:py-1 rounded-full border border-transparent
                             md:bg-white/10 md:dark:bg-gray-800/50 md:backdrop-blur-sm md:border-white/20 md:dark:border-gray-700/50
                             can-hover:hover:bg-light-primary/20 can-hover:dark:hover:bg-dark-primary/20
                             transition-all duration-200 disabled:opacity-50"
                  title={liked ? "좋아요 취소" : "좋아요"}
                  aria-label={liked ? "좋아요 취소" : "좋아요"}
                >
                  <LikeHeart liked={liked} popKey={likePop}
                    className={`w-4 h-4 transition-all duration-200 ${
                      likeLoading
                        ? "text-red-400 fill-current opacity-60 animate-pulse scale-110"
                        : liked
                        ? "text-red-500 fill-current"
                        : "text-light-text/60 dark:text-dark-text/60 can-hover:hover:text-red-400"
                    }`}
                  />
                  {/* 좋아요 수는 목록보다 늦게 오고 0이면 없다 — 데스크톱 알약은 폭을 고정해(min-w) 숫자가 붙어도 흔들리지 않게 */}
                  {!!song.likeCount && (
                    <span
                      className={`text-xs font-medium tabular-nums transition-all duration-200 ${
                        liked ? "text-red-500" : "text-light-text/70 dark:text-dark-text/70"
                      }`}
                    >
                      {song.likeCount}
                    </span>
                  )}
                </button>

                {/* 부른 횟수 — 데스크톱만(모바일은 아래 정보 줄) */}
                {song.sungCount !== undefined && song.sungCount > 0 && (
                  <div
                    className="hidden md:flex items-center justify-center gap-1 px-2 py-1 rounded-full
                                bg-amber-100/70 dark:bg-amber-500/15
                                border border-amber-200/50 dark:border-amber-400/20"
                  >
                    <MicrophoneIcon className="w-3 h-3 text-amber-600 dark:text-amber-300" />
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                      {song.sungCount}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 데스크톱: 언어·플레이리스트 배지 + 폭 전체 MR 버튼 */}
            <div className="hidden md:flex flex-wrap gap-2 mb-2">
              {song.language && (
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium text-white ${
                    languageColors[song.language as keyof typeof languageColors] || "bg-gray-500"
                  }`}
                >
                  {song.language}
                </span>
              )}
              {playlistBadges}
            </div>
            <div className="hidden md:block mt-auto pt-1 pb-2">
              <button
                onClick={handlePlay}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
                         text-light-accent dark:text-dark-accent
                         bg-light-accent/10 dark:bg-dark-accent/15
                         border border-light-accent/25 dark:border-dark-accent/30
                         can-hover:hover:bg-gradient-to-r can-hover:hover:from-light-accent can-hover:hover:to-light-purple
                         can-hover:dark:hover:from-dark-accent can-hover:dark:hover:to-dark-purple
                         can-hover:hover:text-white can-hover:hover:border-transparent can-hover:hover:shadow-md
                         transition-all duration-200"
              >
                {mrIcon}
                <span>{mrLabel}</span>
              </button>
            </div>

            {/* 모바일: 언어·부른 횟수·키·플레이리스트를 옅은 한 줄로 + 작은 MR 버튼(잘못 눌러 새 창이 열리지 않게) */}
            <div className="md:hidden mt-1 flex items-end gap-2">
              <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 pb-1 text-xs text-light-text/60 dark:text-dark-text/60">
                {mobileMeta.map((item, i) => (
                  <span key={item.key} className="inline-flex items-center gap-1.5">
                    {i > 0 && <span aria-hidden="true" className="text-light-text/30 dark:text-dark-text/30">·</span>}
                    {item.node}
                  </span>
                ))}
                {playlistBadges}
              </div>
              <button
                onClick={handlePlay}
                className="shrink-0 -mb-1 -mr-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-medium
                           text-light-accent dark:text-dark-accent bg-light-accent/10 dark:bg-dark-accent/15
                           border border-light-accent/25 dark:border-dark-accent/30 active:bg-light-accent/20 dark:active:bg-dark-accent/25"
              >
                {mrIcon}
                <span>{mrLabel}</span>
              </button>
            </div>
          </div>

          {/* Hover effect border */}
          <div
            className="absolute inset-0 rounded-xl border-2 border-transparent
                          can-hover:group-hover:border-light-accent/20 can-hover:dark:group-hover:border-dark-accent/20
                          transition-colors duration-300 pointer-events-none"
          ></div>
        </motion.div>
      )}


      {/* 플레이리스트 컨텍스트 메뉴 */}
      <PlaylistContextMenu
        songId={song.id}
        isOpen={showPlaylistMenu}
        position={menuPosition}
        onClose={() => setShowPlaylistMenu(false)}
      />

      {/* 새로운 SongDetailModal */}
      <SongDetailModal
        onSongUpdated={setSong}
        song={song}
        isExpanded={isExpanded}
        onClose={handleCloseDialog}
        continueClipRef={continueClipRef}
        instant={morphable}
        isMobileScreen={typeof window !== 'undefined' ? window.innerWidth < 768 : false}
        songVideos={songVideos}
        setSongVideos={setSongVideos}
        videosLoading={videosLoading}
        loadSongVideos={loadSongVideos}
      />
    </>
  );
}
