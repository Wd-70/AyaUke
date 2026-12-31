'use client';

import { useState, useEffect, useLayoutEffect, useCallback, useId, useMemo, type Dispatch, type Ref, type SetStateAction } from 'react';
import { SongVideo } from '@/types';
import {
  PlayIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import SongbookClipEditor from './clip/edit/SongbookClipEditor';
import SongbookClipCreator from './clip/edit/SongbookClipCreator';
import { clipEditApi } from './clip/edit/clip-edit-client';
import { useBulkClipLikes } from '@/hooks/useClipLikes';
import { useSession } from 'next-auth/react';
import { canManageClips } from '@/lib/permissions';
import { useToast } from './Toast';
import { useConfirm } from './ConfirmDialog';
import { formatOriginalDateForDisplay } from '@/utils/dateUtils';
import { formatPreciseTime } from '@/shared/utils/clip-time';
import ClipViewer, { type ClipSort } from './clip/viewer/ClipViewer';
import { clipKey, getClipNote } from './clip/viewer/clip-viewer-utils';
import { useClipViewerMode } from './clip/viewer/useClipViewerMode';


interface LiveClipManagerProps {
  songId: string;
  songTitle: string;
  songArtist: string;
  /** 곡 기본 클립 길이 (편집기에 표시) */
  songClipDuration?: number | null;
  songVideos: SongVideo[];
  setSongVideos: Dispatch<SetStateAction<SongVideo[]>>;
  videosLoading: boolean;
  loadSongVideos: () => Promise<void>;
  continueClipRef?: Ref<() => void>;
  onEditingStateChange?: (isEditing: boolean) => void;
  onLargeViewChange?: (close: (() => void) | null) => void;
}

export default function LiveClipManager({ 
  songId, 
  songTitle, 
  songArtist,
  songClipDuration,
  songVideos, 
  setSongVideos, 
  videosLoading, 
  loadSongVideos,
  continueClipRef,
  onEditingStateChange,
  onLargeViewChange,
}: LiveClipManagerProps) {
  const { data: session } = useSession();
  const rangeSessionId = useId();
  const { showSuccess, showError, showToast } = useToast();
  const confirm = useConfirm();
  const { loadClipLikes } = useBulkClipLikes();

  // 목록의 클립 좋아요 여부를 한 번에 로딩 (캐시에 병합)
  useEffect(() => {
    const ids = songVideos.map((v) => v._id).filter(Boolean) as string[];
    if (ids.length > 0) void loadClipLikes(ids);
  }, [songVideos, loadClipLikes]);

  // 클립 화면이 열려 있는 동안 영상 도메인에 미리 연결(preconnect)해 둔다. 미디어 바이트는
  // 받지 않고 TCP/TLS만 미리 → facade에서 재생 클릭 시 첫 로딩이 체감상 빨라진다.
  useEffect(() => {
    const origins = [
      'https://i.ytimg.com',      // 유튜브 썸네일(facade 포스터)
      'https://www.youtube.com',  // 유튜브 iframe
      'https://googleads.g.doubleclick.net',
    ];
    const links = origins.map((href) => {
      const l = document.createElement('link');
      l.rel = 'preconnect';
      l.href = href;
      l.crossOrigin = '';
      document.head.appendChild(l);
      return l;
    });
    return () => links.forEach((l) => l.remove());
  }, []);

  // 시간 표기는 공통 유틸(formatPreciseTime) 사용 — 0.1초 단위
  const formatTime = formatPreciseTime;

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<ClipSort>('recent');
  const [showAddVideoForm, setShowAddVideoForm] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [isDeletingVideo, setIsDeletingVideo] = useState<string | null>(null);
  const { large, setLarge } = useClipViewerMode(songVideos.length > 0, onLargeViewChange);

  const displayVideos = useMemo(() => {
    const recent = (a: SongVideo, b: SongVideo) => new Date(b.sungDate).getTime() - new Date(a.sungDate).getTime();
    const verificationRank = (video: SongVideo) => video.isVerified ? 2 : video.isAiVerified ? 1 : 0;
    return [...songVideos].sort((a, b) => {
      if (sortBy === 'oldest') return recent(b, a);
      if (sortBy === 'popular') return (b.likeCount ?? 0) - (a.likeCount ?? 0) || recent(a, b);
      if (sortBy === 'verified') return verificationRank(b) - verificationRank(a) || recent(a, b);
      return recent(a, b);
    });
  }, [songVideos, sortBy]);

  const selectedIndex = Math.max(0, displayVideos.findIndex((video) => clipKey(video) === selectedKey));
  const selectedVideo = displayVideos[selectedIndex];

  // 클립 관리자(검증·주소·재생 불가 등) / 등록자(자기 클립 수정·옮기기·삭제)
  const canManage = canManageClips(session?.user);
  const canEditVideo = useCallback((video: SongVideo): boolean => {
    const user = session?.user;
    if (!user) return false;
    return canManage || video.addedBy === user.userId || video.addedBy === user.channelId;
  }, [session, canManage]);

  // 편집: 표시 목록 순서로 연다(이전·다음 이동이 목록 순서를 따른다)
  const editingIndex = editingVideoId ? displayVideos.findIndex((v) => v._id === editingVideoId) : -1;
  const editingVideo = editingIndex >= 0 ? displayVideos[editingIndex] : null;

  // 곡 기본 클립 길이 — 노래책 곡 데이터에는 없어서 편집기를 열 때마다 서버에서 읽는다.
  // 편집기에서 새로 정하면 여기로 올라와, 다른 클립으로 넘어가거나 다시 열어도 유지된다.
  const [clipDuration, setClipDuration] = useState<number | null>(songClipDuration ?? null);
  useEffect(() => { setClipDuration(songClipDuration ?? null); }, [songId, songClipDuration]);
  const editorOpen = !!editingVideoId && !!session?.user;
  useEffect(() => {
    if (!editorOpen) return;
    let alive = true;
    clipEditApi.songClipDuration(songId).then((d) => { if (alive) setClipDuration(d); }).catch(() => {});
    return () => { alive = false; };
  }, [editorOpen, songId]);
  const openEditor = (index: number) => {
    const v = displayVideos[index];
    if (!v?._id) return;
    setSelectedKey(clipKey(v));
    setEditingVideoId(v._id);
  };
  const startEditVideo = (video: SongVideo) => {
    const index = displayVideos.findIndex((v) => v._id === video._id);
    if (index >= 0) openEditor(index);
  };
  const closeEditor = () => setEditingVideoId(null);

  // 편집하던 클립이 목록에서 사라지면(다른 곳에서 지움 등) 편집을 닫는다
  useEffect(() => {
    if (editingVideoId && editingIndex < 0 && !videosLoading) setEditingVideoId(null);
  }, [editingVideoId, editingIndex, videosLoading]);

  // 편집·추가 상태를 상위 컴포넌트에 알림 (Escape를 이 화면 닫기로 돌린다)
  const clipFormOpen = !!editingVideoId || showAddVideoForm;
  useLayoutEffect(() => {
    if (!clipFormOpen) return;
    onEditingStateChange?.(true);
    return () => onEditingStateChange?.(false);
  }, [clipFormOpen, onEditingStateChange]);

  // 방금 추가한 클립이 목록에 들어오면 그 클립을 고른다
  const [pendingSelectId, setPendingSelectId] = useState<string | null>(null);
  useEffect(() => {
    if (!pendingSelectId) return;
    const index = displayVideos.findIndex((v) => v._id === pendingSelectId);
    if (index >= 0) { setSelectedKey(clipKey(displayVideos[index])); setPendingSelectId(null); }
  }, [pendingSelectId, displayVideos]);

  // 관리자 전용: 같은 곡의 다른 모든 클립들에게 현재 클립의 길이 적용
  const applyDurationToSameSongClips = async (currentVideoId: string, duration: number) => {
    try {
      const confirmed = await confirm.confirm({
        title: '같은 곡 클립들에 길이 일괄 적용',
        message: `현재 클립의 길이(${formatTime(duration)})를 "${songTitle}" 곡의 다른 모든 클립들에게 적용하시겠습니까?\n\n시작시간은 그대로 유지되고 종료시간만 조정됩니다.`,
        confirmText: '적용',
        cancelText: '취소',
        type: 'warning'
      });

      if (!confirmed) return;

      const response = await fetch('/api/admin/clips', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          clipId: currentVideoId, // 더미 값 (사실상 사용되지 않음)
          action: 'bulkUpdateDuration',
          data: {
            songId,
            duration,
            excludeVideoId: currentVideoId // 현재 편집 중인 클립은 제외
          }
        }),
      });

      if (response.ok) {
        const result = await response.json();
        showSuccess('성공', `${result.updatedCount}개의 클립에 길이가 적용되었습니다.`);
        // 데이터 새로고침
        await loadSongVideos();
      } else {
        const error = await response.json();
        // withApi 오류는 { error: { message } }, 옛 형태는 { error: '...' }
        showError('적용 실패', error?.error?.message || (typeof error?.error === 'string' ? error.error : '') || '길이 일괄 적용에 실패했습니다.');
      }
    } catch (error) {
      console.error('길이 일괄 적용 오류:', error);
      showError('오류 발생', '길이 일괄 적용 중 오류가 발생했습니다.');
    }
  };

  // 영상 삭제 핸들러
  const handleDeleteVideo = async (videoId: string) => {
    const video = songVideos.find(v => v._id === videoId);
    if (!video) return;

    const note = getClipNote(video);
    const clipInfo = [
      `부른날: ${formatOriginalDateForDisplay(video.originalDateString, video.sungDate)}`,
      `시간: ${formatTime(video.startTime || 0)} - ${formatTime(video.endTime || 0)}`,
      note ? `설명: ${note}` : '설명: 없음'
    ].join('\n');

    const confirmed = await confirm.confirm({
      title: '이 클립을 지울까요?',
      message: `${clipInfo}\n\n좋아요와 플레이리스트 항목도 함께 사라지고 되돌릴 수 없어요.\n다른 곡의 클립이라면 지우지 말고 편집에서 ‘다른 곡으로 옮기기’를 쓰세요.`,
      confirmText: '지우기',
      cancelText: '취소',
      type: 'danger'
    });
    
    if (!confirmed) return;

    setIsDeletingVideo(videoId);
    try {
      await clipEditApi.remove(videoId);
      await loadSongVideos();
      // 지운 클립이 선택돼 있었다면 첫 클립으로
      if (selectedVideo?._id === videoId) setSelectedKey((current) => current === videoId ? null : current);
      showSuccess('클립을 지웠어요');
    } catch (error) {
      showError('지우지 못했어요', error instanceof Error ? error.message : undefined);
    } finally {
      setIsDeletingVideo(null);
    }
  };

  return (
    <>
      <div className="flex flex-col h-full min-h-0 p-0 pb-1">
        {!showAddVideoForm ? (
          videosLoading ? (
            // 빈 스피너 대신 클립 화면(플레이어 + 목록) 모양의 스켈레톤 — 체감 속도↑
            <div className="flex-1 min-h-0 p-2 space-y-2">
              <div className="w-full aspect-video max-h-[40vh] min-h-[140px] sm:min-h-[250px] rounded-lg bg-gray-200/70 dark:bg-gray-700/50 animate-pulse" />
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 rounded-lg bg-gray-200/60 dark:bg-gray-700/40 animate-pulse"
                />
              ))}
            </div>
          ) : editingVideo ? (
            <SongbookClipEditor
              video={editingVideo}
              songTitle={songTitle}
              songArtist={songArtist}
              songClipDuration={clipDuration}
              onSongClipDurationChange={setClipDuration}
              canManage={canManage}
              position={{ index: editingIndex, count: displayVideos.length }}
              onPrev={editingIndex > 0 ? () => openEditor(editingIndex - 1) : undefined}
              onNext={editingIndex < displayVideos.length - 1 ? () => openEditor(editingIndex + 1) : undefined}
              onClose={closeEditor}
              onSaved={(updated) => setSongVideos((prev) => prev.map((v) => (v._id === updated._id ? { ...v, ...updated } : v)))}
              onRemoved={(reason) => {
                if (reason) closeEditor();
                void loadSongVideos();
              }}
              onApplyDurationToSong={canManage && editingVideo._id ? (d) => { void applyDurationToSameSongClips(editingVideo._id!, d); } : undefined}
            />
          ) : selectedVideo ? (
            <ClipViewer
              videos={displayVideos}
              songTitle={songTitle}
              songArtist={songArtist}
              continueClipRef={continueClipRef}
              selectedIndex={selectedIndex}
              sort={sortBy}
              rangeSessionId={rangeSessionId}
              large={large}
              onLargeChange={setLarge}
              onSelect={(index) => setSelectedKey(clipKey(displayVideos[index]))}
              onSort={(sort) => { setSortBy(sort); setSelectedKey(null); }}
              canEdit={canEditVideo}
              onEdit={() => startEditVideo(selectedVideo)}
              onDelete={() => { if (selectedVideo._id) void handleDeleteVideo(selectedVideo._id); }}
              deleting={isDeletingVideo === selectedVideo._id}
              onAdd={session ? () => setShowAddVideoForm(true) : undefined}
            />
        ) : (
          <div className="flex-1 flex items-center justify-center text-light-text/50 dark:text-dark-text/50 min-h-0">
            <div className="text-center">
              <PlayIcon className="w-16 h-16 mb-4 opacity-30 mx-auto" />
              <p className="text-lg mb-2">아직 이 곡의 라이브 클립이 없어요</p>
              <p className="text-sm">방송에서 부른 장면을 클립으로 남겨 주세요. 다시보기 링크나 방송 날짜만 있으면 돼요.</p>
              {session ? (
                <button
                  onClick={() => setShowAddVideoForm(true)}
                  className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-light-accent px-5 font-semibold text-white hover:brightness-105 dark:bg-dark-accent"
                >
                  <PlusIcon className="h-4 w-4" />
                  첫 클립 추가하기
                </button>
              ) : (
                <a href="/auth/signin" className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-light-primary/30 px-5 font-medium text-light-text/80 hover:bg-light-primary/10 dark:border-dark-primary/30 dark:text-dark-text/80">
                  로그인하고 클립 추가하기
                </a>
              )}
            </div>
          </div>
        )
      ) : (
        <SongbookClipCreator
          songId={songId}
          songTitle={songTitle}
          songArtist={songArtist}
          onClose={() => setShowAddVideoForm(false)}
          onCreated={(video) => {
            setShowAddVideoForm(false);
            setSortBy('recent');
            setPendingSelectId(video._id ?? null);
            void loadSongVideos();
            showToast({
              type: 'success',
              title: '클립을 추가했어요',
              message: '노래책에 바로 보여요. 관리자가 구간을 확인하면 검증 표시가 붙어요.',
              action: { label: '하나 더 추가', onClick: () => setShowAddVideoForm(true) },
            });
          }}
        />
      )}
    </div>
    </>
  );
}
