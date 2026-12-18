'use client';

import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ClipSongSearchKeys, PublicClipSummary } from '@/domains/archive/clip.service';
import type { ClipCounts, ClipIndex, ClipIndexData } from '@/domains/archive/clip-index.types';
import { queryClipIndex } from '@/domains/archive/clip-index.query';
import { fetchEnvelope, peekSnapshot, syncSnapshot } from '@/shared/snapshot/store';

export interface ClipsFilters {
  sort: 'popular' | 'mostPlayed' | 'recent';
  platform: 'all' | 'youtube' | 'chzzk';
  verified: boolean;
  q: string;
  /** 내가 좋아요한 클립만 (로그인 필요) */
  liked: boolean;
}

interface ClipsPage {
  clips: PublicClipSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number; hasMore: boolean };
}

async function fetchClips(filters: ClipsFilters, page: number): Promise<ClipsPage> {
  const params = new URLSearchParams({
    sort: filters.sort,
    platform: filters.platform,
    page: String(page),
  });
  if (filters.verified) params.set('verified', 'true');
  if (filters.liked) params.set('liked', 'true');
  if (filters.q.trim()) params.set('q', filters.q.trim());

  const res = await fetch(`/api/clips?${params.toString()}`);
  if (!res.ok) throw new Error('클립 목록을 불러오지 못했습니다');
  const { data } = await res.json();
  return data as ClipsPage;
}

/** 공개 클립 갤러리 — 무한 스크롤. 필터가 바뀌면 새 쿼리키로 리셋. */
export function usePublicClips(filters: ClipsFilters) {
  const query = useInfiniteQuery({
    queryKey: ['publicClips', filters],
    queryFn: ({ pageParam }) => fetchClips(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
    staleTime: 5 * 60 * 1000, // 서버도 5분 캐시(/api/clips)
  });

  // 페이지 경계의 동률/데이터 변동으로 중복이 섞여도 키 충돌이 없도록 id 기준 중복 제거
  const seen = new Set<string>();
  const clips = (query.data?.pages.flatMap((p) => p.clips) ?? []).filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  const total = query.data?.pages[0]?.pagination.total ?? 0;

  return {
    clips,
    total,
    isLoading: query.isLoading,
    isError: query.isError,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
  };
}

type IndexFilters = Omit<ClipsFilters, 'q'>;

const INDEX_KEY = 'clips:index';
const COUNTS_FRESH_MS = 5 * 60 * 1000; // 서버도 5분 캐시(/api/clips/counts)

const EMPTY_KEYS: ClipSongSearchKeys = {};

// 옛 형식(클립 배열만)으로 저장된 색인은 통과하지 못해 버리고 새로 받는다
const isIndex = (d: unknown): d is ClipIndexData => {
  if (!d || typeof d !== 'object') return false;
  const { clips, songKeys } = d as Partial<ClipIndexData>;
  return Array.isArray(clips) && !!songKeys && typeof songKeys === 'object' &&
    clips.every((c) => !!c && typeof c === 'object' && typeof c.id === 'string' && typeof c.title === 'string' && typeof c.artist === 'string');
};

// 좋아요·재생 수는 탭 안에서 잠깐 다시 쓴다(검색을 지웠다 다시 쳐도 바로)
let lastCounts: { at: number; data: ClipCounts } | null = null;
async function loadCounts(): Promise<ClipCounts> {
  if (lastCounts && Date.now() - lastCounts.at < COUNTS_FRESH_MS) return lastCounts.data;
  const data = await fetchEnvelope<ClipCounts>('/api/clips/counts', '클립 목록을 불러오지 못했습니다');
  lastCounts = { at: Date.now(), data };
  return data;
}

interface IndexState { index: ClipIndexData; counts: [number, number][] | null }

/**
 * 검색 모드용 전체 클립 + 곡별 검색어 묶음(songKeys) — 노래책과 같은 규칙(제목·가수·별칭·태그)으로 브라우저에서 즉시 필터링하기 위함.
 * `enabled`(검색어 입력 시)일 때만 로딩한다.
 * 색인(압축 약 97KB)은 지문으로 브라우저에 저장해 두고 바뀌었을 때만 받는다. 좋아요·재생 수(약 1KB)만 매번.
 * 정렬·플랫폼·검증·좋아요 필터는 색인 하나로 브라우저에서 한다(예전엔 조합마다 1.4MB를 새로 받았다).
 */
export function useAllClips(filters: IndexFilters, enabled: boolean) {
  const [state, setState] = useState<IndexState | null>(() => {
    const mem = peekSnapshot<ClipIndexData>(INDEX_KEY);
    return mem && lastCounts?.data.indexVersion === mem.version ? { index: mem.data, counts: lastCounts.data.counts } : null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let shown: ClipIndexData | null = null;
    let current = false;
    setFailed(false);
    (async () => {
      const c = await loadCounts();
      await syncSnapshot(INDEX_KEY, c.indexVersion, isIndex,
        async () => {
          const d = await fetchEnvelope<ClipIndex>(`/api/clips/index/${encodeURIComponent(c.indexVersion)}`, '클립 목록을 불러오지 못했습니다');
          return { version: d.version, data: { clips: d.clips, songKeys: d.songKeys } };
        },
        (index, isCurrent) => {
          shown = index;
          // 옛 저장본은 숫자와 순서가 안 맞아 새 색인이 올 때까지 기다린다(정렬이 튀지 않게)
          if (isCurrent && alive) { current = true; setState({ index, counts: c.counts }); }
        },
      );
      // 그새 클립이 바뀌어 받은 색인의 지문이 숫자와 다르면 — 숫자 없이(날짜순) 보여 준다
      if (!current && alive && shown) setState({ index: shown, counts: null });
    })().catch(() => {
      if (!alive) return;
      if (shown) setState({ index: shown, counts: null });
      else setFailed(true);
    });
    return () => { alive = false; };
  }, [enabled]);

  const likedQuery = useQuery({
    queryKey: ['likedClipIds'],
    queryFn: async () => new Set((await fetchEnvelope<{ ids: string[] }>('/api/clips/liked-ids', '좋아요한 클립을 불러오지 못했습니다')).ids),
    enabled: enabled && filters.liked,
    staleTime: 5 * 60 * 1000,
  });

  const { sort, platform, verified, liked } = filters;
  const likedIds = liked ? likedQuery.data ?? null : null;
  const allClips = useMemo(
    () => (state && (!liked || likedIds) ? queryClipIndex(state.index.clips, state.counts, { sort, platform, verified, likedIds }) : []),
    [state, sort, platform, verified, liked, likedIds],
  );

  return {
    allClips,
    songKeys: state?.index.songKeys ?? EMPTY_KEYS,
    isLoading: enabled && ((!state && !failed) || (liked && likedQuery.isLoading)),
    isError: failed || (liked && likedQuery.isError),
  };
}
