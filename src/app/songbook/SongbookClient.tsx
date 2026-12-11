'use client';

import { motion } from 'framer-motion';
import { Song } from '@/types';
import Navigation from '@/components/Navigation';
import SongSearch from '@/components/SongSearch';
import SongCard from '@/components/SongCard';
import Footer from '@/components/Footer';
import SongbookHeader from '@/components/SongbookHeader';
import { MusicalNoteIcon, Squares2X2Icon, ListBulletIcon } from '@heroicons/react/24/outline';
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useSongbookList, useSongbookLyrics } from '@/domains/catalog/songbook.store';
import { useBulkLikes } from '@/hooks/useLikes';
import { useSongFilters, type SongFilterSnapshot } from '@/hooks/useSongFilters';
import { useHistoryRestore } from '@/shared/motion/historyRestore';
import { useScrollNav } from '@/hooks/useScrollNav';
import { prefetchSongVideos } from '@/hooks/useSongVideos';
import { useQueryClient } from '@tanstack/react-query';
import { useActivity } from '@/hooks/useActivity';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
// v2: 예전 키('songbookViewMode')는 고르지 않아도 'grid'가 자동 저장돼 사용자의 선택과 구분되지 않는다.
const VIEW_MODE_KEY = 'songbookViewMode.v2';

type SongbookRestore = { filters: SongFilterSnapshot; count: number };

function useChunkedRender(items: Song[], chunkSize: number = 20, initialCount?: number) {
  // 뒤로가기로 돌아왔으면 떠날 때 불러와 있던 만큼 바로 그린다(스크롤 위치를 되돌릴 수 있게)
  const [visibleCount, setVisibleCount] = useState(initialCount ?? chunkSize);
  const keepInitial = useRef(!!initialCount);
  
  useEffect(() => {
    if (keepInitial.current) { keepInitial.current = false; return; }
    if (items.length <= chunkSize) {
      setVisibleCount(items.length);
    } else {
      setVisibleCount(chunkSize);
    }
  }, [items.length, chunkSize]);
  
  useEffect(() => {
    if (visibleCount >= items.length) return;
    
    const handleScroll = () => {
      const scrollTop = window.pageYOffset;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      
      if (scrollTop + windowHeight >= docHeight - 1000) {
        setVisibleCount(prev => Math.min(prev + chunkSize, items.length));
      }
    };
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [visibleCount, items.length, chunkSize]);
  
  return items.slice(0, visibleCount);
}

interface SongbookClientProps {
  /** HTML에 실린 첫 화면 곡(검색 노출·첫 그림용) */
  firstSongs: Song[];
  /** 전체 곡 수 */
  total: number;
  /** 노래책 목록·가사 지문 — 브라우저 저장본과 같으면 다시 받지 않는다(songbook.store.ts) */
  listVersion: string;
  lyricsVersion: string;
  error?: string | null;
}

export default function SongbookClient({ firstSongs, total, listVersion, lyricsVersion, error: serverError }: SongbookClientProps) {
  // songbook 페이지 활동 추적
  useActivity()
  // 전체 목록: 첫 곡들로 그린 뒤 저장본(지문이 같으면 그대로)이나 서버에서 받은 것으로 바꾼다
  const { songs: initialSongs } = useSongbookList(firstSongs, listVersion);

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showNumbers, setShowNumbers] = useState(false); // 번호 표시 상태
  // 보기 모드: grid(카드) | list(compact). 사용자가 고른 값만 브라우저에 저장.
  // 서버 HTML은 항상 grid → 저장값·모바일 기본값은 하이드레이션 직후(그리기 전) 적용해 불일치를 피한다.
  const [viewMode, setViewModeState] = useState<'grid' | 'list'>('grid');
  useIsoLayoutEffect(() => {
    let saved: string | null = null;
    try { saved = window.localStorage.getItem(VIEW_MODE_KEY); } catch { /* 저장소 차단 */ }
    if (saved === 'grid' || saved === 'list') setViewModeState(saved);
    // 모바일 첫 방문은 리스트 — 카드 보기는 한 화면에 한두 곡뿐이라 훑어보기 어렵다
    else if (window.matchMedia('(max-width: 767px)').matches) setViewModeState('list');
  }, []);
  const setViewMode = (mode: 'grid' | 'list') => {
    setViewModeState(mode);
    try { window.localStorage.setItem(VIEW_MODE_KEY, mode); } catch { /* 저장소 차단 */ }
  };
  // 보기 모드 토글 (그리드 / 리스트)
  const viewToggle = (
    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-light-primary/20 dark:border-dark-primary/20 bg-white/50 dark:bg-gray-800/50">
      <button
        onClick={() => setViewMode('grid')}
        title="카드 보기"
        aria-label="카드 보기"
        aria-pressed={viewMode === 'grid'}
        className={`min-h-11 min-w-11 flex items-center justify-center p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-light-cta-accent dark:bg-dark-accent text-white' : 'text-light-text/60 dark:text-dark-text/60 hover:bg-light-primary/10 dark:hover:bg-dark-primary/10'}`}
      >
        <Squares2X2Icon className="w-4 h-4" />
      </button>
      <button
        onClick={() => setViewMode('list')}
        title="리스트 보기"
        aria-label="리스트 보기"
        aria-pressed={viewMode === 'list'}
        className={`min-h-11 min-w-11 flex items-center justify-center p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-light-cta-accent dark:bg-dark-accent text-white' : 'text-light-text/60 dark:text-dark-text/60 hover:bg-light-primary/10 dark:hover:bg-dark-primary/10'}`}
      >
        <ListBulletIcon className="w-4 h-4" />
      </button>
    </div>
  );
  const [isLoading, setIsLoading] = useState(!initialSongs || initialSongs.length === 0); // 로딩 상태
  const [hasOpenDialog, setHasOpenDialog] = useState(false); // 다이얼로그 열림 상태
  const { loadLikes } = useBulkLikes();
  const queryClient = useQueryClient();
  // 필터/정렬 상태와 파생 결과를 부모가 소유(단일 진실원). SongSearch는 이걸 받아 렌더만.
  // (useSongFilters 내부에서 useGlobalPlaylists를 호출하므로 플레이리스트 프리페치도 포함)
  // 뒤로가기로 돌아오면 검색어·필터·불러온 곡 수·스크롤을 되살린다(탭·링크로 새로 열면 처음부터)
  const leaving = useRef<SongbookRestore | null>(null);
  const restored = useHistoryRestore<SongbookRestore>('songbook', () => leaving.current!);
  // 목록에는 가사가 빠져 있다 — "가사도 검색"을 한 번 켜면 그때 가사(저장본 또는 서버)를 받아 검색에만 붙인다.
  // (편집은 이 가사를 쓰지 않고 그 곡의 저장된 가사를 새로 받는다 — SongDetailModal)
  const [wantLyrics, setWantLyrics] = useState(restored?.filters.includeLyrics ?? false);
  const lyricsIndex = useSongbookLyrics(wantLyrics, lyricsVersion);
  const songs = useMemo(
    () => (lyricsIndex
      ? initialSongs.map((s) => (s.lyrics === undefined && lyricsIndex[s.id] ? { ...s, lyrics: lyricsIndex[s.id] } : s))
      : initialSongs),
    [initialSongs, lyricsIndex],
  );
  const filters = useSongFilters(songs, restored?.filters);
  useEffect(() => { if (filters.includeLyrics) setWantLyrics(true); }, [filters.includeLyrics]);
  const filteredSongs = filters.filteredSongs;
  // 스크롤 연동 네비/스티키 바 (songbook 한정). CSS 변수(--nav-shift/--nav-height)를
  // 갱신하면 네비·검색바가 이를 CSS로 읽어 함께 움직인다(props 불필요).
  // 검색 바 셀렉터를 넘겨, 필터 접힘 앵커링 보정 + 바 고정(stuck) 동기 계산.
  const barStuck = useScrollNav('[data-sticky-bar]');

  const visibleSongs = useChunkedRender(filteredSongs, 24, restored?.count);
  leaving.current = { filters: filters.snapshot(), count: visibleSongs.length };

  // initialSongs가 도착하면 로딩 해제 (filteredSongs는 useSongFilters에서 파생)
  useEffect(() => {
    if (initialSongs && initialSongs.length > 0) {
      setIsLoading(false);
    }
  }, [initialSongs]);

  // 초기 데이터 로딩 (좋아요만, 플레이리스트는 useGlobalPlaylists에서 자동 처리)
  useEffect(() => {
    if (filteredSongs.length > 0) {
      // 좋아요 데이터 로딩 (보이는 24곡 우선, 나머지는 낮은 우선순위)
      const initialSongIds = filteredSongs.slice(0, 24).map(song => song.id);
      loadLikes(initialSongIds, 'high').then(() => {
        if (filteredSongs.length > 24) {
          const remainingSongIds = filteredSongs.slice(24).map(song => song.id);
          loadLikes(remainingSongIds, 'low');
        }
      });
    }
  }, [filteredSongs.length, loadLikes]); // 필터된 곡 수와 loadLikes 함수에 의존

  // 클립 메타데이터 API 라우트/DB 연결을 미리 데운다(idle 시 첫 곡 videos 1회 프리페치).
  // 첫 호출은 (dev) 라우트 컴파일 / (prod) 서버리스 콜드스타트+연결로 느린데, 이걸
  // 백그라운드로 미리 치워 첫 다이얼로그의 클립 탭이 바로 뜨게 한다. 캐시에도 적재돼
  // 첫 곡을 열면 즉시 표시된다.
  useEffect(() => {
    const first = initialSongs?.[0];
    if (!first) return;
    const warm = () => prefetchSongVideos(queryClient, first.id);
    const ric = (window as typeof window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    }).requestIdleCallback;
    if (ric) {
      const id = ric(warm, { timeout: 2500 });
      return () => (window as typeof window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
    }
    const t = setTimeout(warm, 1000);
    return () => clearTimeout(t);
  }, [initialSongs, queryClient]);

  // 주석: 중복 로딩 방지를 위해 제거됨 - 초기 로딩에서 모든 곡 처리

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.pageYOffset;
      setShowScrollTop(scrollTop > 400);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };


  // 번호 표시 토글 함수
  const handleToggleNumbers = (show: boolean) => {
    setShowNumbers(show);
  };

  if (serverError) {
    return (
      <div className="min-h-screen bg-light-background dark:bg-dark-background">
        <Navigation currentPath="/songbook" />
        <div className="pt-16 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="w-24 h-24 mx-auto mb-8 bg-light-primary/20 dark:bg-dark-primary/20 
                           rounded-full flex items-center justify-center">
              <MusicalNoteIcon className="w-12 h-12 text-light-text/40 dark:text-dark-text/40" />
            </div>
            <h2 className="text-2xl font-bold text-light-text dark:text-dark-text mb-4">
              오류가 발생했습니다
            </h2>
            <p className="text-light-text/70 dark:text-dark-text/70 mb-4">
              {serverError}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background">
      <Navigation currentPath="/songbook" />

      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-20 w-96 h-96 bg-light-accent/5 dark:bg-dark-accent/5 
                        rounded-full mix-blend-multiply filter blur-3xl animate-blob animation-delay-2000"></div>
        <div className="absolute top-40 right-20 w-96 h-96 bg-light-secondary/5 dark:bg-dark-secondary/5 
                        rounded-full mix-blend-multiply filter blur-3xl animate-blob animation-delay-4000"></div>
        <div className="absolute -bottom-8 left-1/2 w-96 h-96 bg-light-purple/5 dark:bg-dark-purple/5 
                        rounded-full mix-blend-multiply filter blur-3xl animate-blob"></div>
      </div>

      <main className="relative z-10 pt-20 sm:pt-24 pb-8 sm:pb-12 px-3 sm:px-4 lg:px-6 xl:px-8 max-w-[1400px] mx-auto">
        <SongbookHeader 
          totalSongs={Math.max(total, initialSongs.length)}
          filteredSongs={filteredSongs.length || 0}
          isLoading={isLoading}
        />

        <SongSearch
          filters={filters}
          stuck={barStuck}
          showNumbers={showNumbers}
          onToggleNumbers={handleToggleNumbers}
          mobileTools={viewToggle}
        />

        {isLoading ? (
          // 데이터 로딩 중 — 단일 스피너 대신 카드 스켈레톤(체감 속도·완성도↑)
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-52 rounded-xl border border-light-primary/20 dark:border-dark-primary/20
                           bg-white/50 dark:bg-gray-900/40 p-6 flex flex-col animate-pulse"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="h-5 w-2/3 rounded bg-light-primary/15 dark:bg-dark-primary/20" />
                    <div className="h-3.5 w-1/3 rounded bg-light-primary/10 dark:bg-dark-primary/15" />
                  </div>
                  <div className="h-7 w-10 rounded-full bg-light-primary/10 dark:bg-dark-primary/15" />
                </div>
                <div className="h-6 w-16 rounded-full bg-light-primary/10 dark:bg-dark-primary/15" />
                <div className="mt-auto h-9 w-full rounded-lg bg-light-primary/10 dark:bg-dark-primary/15" />
              </div>
            ))}
          </div>
        ) : initialSongs && initialSongs.length > 0 ? (
          filteredSongs.length > 0 ? (
          <>
          {/* 보기 모드 토글 — 데스크톱은 목록 위 오른쪽. 모바일은 검색창 아래 도구 줄에 합쳐 빈 줄을 없앤다 */}
          <div className="hidden md:flex justify-end mb-3">{viewToggle}</div>
          <div className={viewMode === 'list'
            ? "grid grid-cols-1 lg:grid-cols-2 gap-2 sm:gap-3"
            : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-6"}>
            {visibleSongs.map((song, index) => (
              // CSS 등장 애니메이션 — 서버 HTML에서 카드가 opacity:0으로 굳지 않게(하이드레이션 전에도 보임)
              <div
                key={song.id}
                className="anim-card"
                style={{ animationDelay: `${Math.min(index % 24, 8) * 30}ms` }}
              >
                <SongCard
                  song={song}
                  showNumber={showNumbers}
                  number={index + 1}
                  compact={viewMode === 'list'}
                  onDialogStateChange={setHasOpenDialog}
                />
              </div>
            ))}
            
            {visibleSongs.length < filteredSongs.length && (
              <div className="col-span-full flex justify-center py-8">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-2 text-light-text/60 dark:text-dark-text/60"
                >
                  <div className="w-4 h-4 border-2 border-light-accent/30 dark:border-dark-accent/30 
                                  border-t-light-accent dark:border-t-dark-accent rounded-full animate-spin"></div>
                  <span>더 많은 노래 로딩 중...</span>
                </motion.div>
              </div>
            )}
          </div>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center py-16"
          >
            <div className="w-24 h-24 mx-auto mb-6 bg-light-primary/20 dark:bg-dark-primary/20 
                           rounded-full flex items-center justify-center">
              <MusicalNoteIcon className="w-12 h-12 text-light-text/40 dark:text-dark-text/40" />
            </div>
            <h3 className="text-xl font-semibold text-light-text dark:text-dark-text mb-2">
              검색 결과가 없습니다
            </h3>
            <p className="text-light-text/70 dark:text-dark-text/70 mb-6">
              다른 검색어나 필터를 시도해보세요
            </p>
            <button
              onClick={() => filters.clearFilters()}
              className="px-6 py-3 bg-gradient-to-r from-light-accent to-light-purple
                       dark:from-dark-accent dark:to-dark-purple text-white 
                       rounded-lg hover:shadow-lg transition-all duration-200"
            >
              모든 노래 보기
            </button>
          </motion.div>
        )
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center py-16"
          >
            <div className="w-24 h-24 mx-auto mb-6 bg-light-primary/20 dark:bg-dark-primary/20 
                           rounded-full flex items-center justify-center">
              <MusicalNoteIcon className="w-12 h-12 text-light-text/40 dark:text-dark-text/40" />
            </div>
            <h3 className="text-xl font-semibold text-light-text dark:text-dark-text mb-2">
              데이터가 없습니다
            </h3>
            <p className="text-light-text/70 dark:text-dark-text/70">
              노래 데이터를 불러올 수 없습니다
            </p>
          </motion.div>
        )}

        {!isLoading && initialSongs && initialSongs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-6"
          >
            <div className="text-center p-6 bg-white/30 dark:bg-gray-900/30 backdrop-blur-sm 
                            rounded-xl border border-light-primary/20 dark:border-dark-primary/20">
              <div className="text-2xl font-bold gradient-text mb-1">
                {initialSongs.filter(song => song.language === 'Korean').length}
              </div>
              <div className="text-sm text-light-text/70 dark:text-dark-text/70">
                한국어 노래
              </div>
            </div>
            <div className="text-center p-6 bg-white/30 dark:bg-gray-900/30 backdrop-blur-sm 
                            rounded-xl border border-light-primary/20 dark:border-dark-primary/20">
              <div className="text-2xl font-bold gradient-text mb-1">
                {initialSongs.filter(song => song.language === 'English').length}
              </div>
              <div className="text-sm text-light-text/70 dark:text-dark-text/70">
                영어 노래
              </div>
            </div>
            <div className="text-center p-6 bg-white/30 dark:bg-gray-900/30 backdrop-blur-sm 
                            rounded-xl border border-light-primary/20 dark:border-dark-primary/20">
              <div className="text-2xl font-bold gradient-text mb-1">
                {initialSongs.filter(song => song.language === 'Japanese').length}
              </div>
              <div className="text-sm text-light-text/70 dark:text-dark-text/70">
                일본어 노래
              </div>
            </div>
            {/* <div className="text-center p-6 bg-white/30 dark:bg-gray-900/30 backdrop-blur-sm 
                            rounded-xl border border-light-primary/20 dark:border-dark-primary/20">
              <div className="text-2xl font-bold gradient-text mb-1">
                {initialSongs.filter(song => song.tags?.includes('Original')).length}
              </div>
              <div className="text-sm text-light-text/70 dark:text-dark-text/70">
                오리지널 곡
              </div>
            </div> */}
          </motion.div>
        )}
      </main>


      <motion.button
        onClick={scrollToTop}
        initial={{ opacity: 0, scale: 0 }}
        animate={{ 
          opacity: (showScrollTop && !hasOpenDialog) ? 1 : 0, 
          scale: (showScrollTop && !hasOpenDialog) ? 1 : 0 
        }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="mobile-scroll-top fixed bottom-6 right-6 z-50 w-12 h-12 bg-gradient-to-r from-light-cta-accent to-light-cta-purple dark:from-dark-primary dark:to-dark-secondary
                   text-white rounded-full shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300
                   flex items-center justify-center group"
        aria-label="맨 위로 가기"
        tabIndex={showScrollTop && !hasOpenDialog ? 0 : -1}
        aria-hidden={!showScrollTop || hasOpenDialog}
      >
        <svg 
          className="w-6 h-6 transform group-hover:-translate-y-0.5 transition-transform duration-200" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor" 
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
        </svg>
      </motion.button>
      
      <Footer />
    </div>
  );
}
