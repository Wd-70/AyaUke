'use client';

import { useState, useEffect, useCallback, useId, useMemo, type Dispatch, type SetStateAction } from 'react';
import { motion } from 'framer-motion';
import { SongVideo } from '@/types';
import {
  PlayIcon,
  PlusIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import ClipPlayer from './clip/range/ResolvedClipPlayer';
import ClipRangeButton from './clip/range/ClipRangeButton';
import ClipRow from './clip/ClipRow';
import SongbookClipEditor from './clip/edit/SongbookClipEditor';
import { clipEditApi } from './clip/edit/clip-edit-client';
import ClipLikeButton from './clip/ClipLikeButton';
import ClipShareButton from './clip/ClipShareButton';
import ClipReportButton from './clip/ClipReportButton';
import ClipSourceLink from './clip/ClipSourceLink';
import AddClipToPlaylistButton from './clip/AddClipToPlaylistButton';
import { useBulkClipLikes } from '@/hooks/useClipLikes';
import { useSession } from 'next-auth/react';
import { canManageClips } from '@/lib/permissions';
import { updateVideoData } from '@/lib/youtube';
import { useToast } from './Toast';
import { useConfirm } from './ConfirmDialog';
import { parseOriginalDateString, formatOriginalDateForDisplay } from '@/utils/dateUtils';
import { formatPreciseTime } from '@/shared/utils/clip-time';
import { checkTimeOverlap, getOverlapInfo } from '@/shared/utils/clip-overlap';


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
  onEditingStateChange?: (isEditing: boolean) => void;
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
  onEditingStateChange
}: LiveClipManagerProps) {
  const { data: session } = useSession();
  const rangeSessionId = useId();
  const { showSuccess, showError } = useToast();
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

  // YouTube URL에서 비디오 ID 추출
  const extractVideoId = (url: string): string => {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/);
    return match ? match[1] : '';
  };

  // YouTube URL에서 시간 파라미터 추출
  const extractTimeFromUrl = (url: string): number => {
    if (!url) return 0;
    
    const timeMatch = url.match(/[?&]t=(\d+)/);
    if (timeMatch) {
      return parseInt(timeMatch[1], 10);
    }
    
    const startMatch = url.match(/[?&]start=(\d+)/);
    if (startMatch) {
      return parseInt(startMatch[1], 10);
    }
    
    return 0;
  };

  // 시간 표기는 공통 유틸(formatPreciseTime) 사용 — 0.1초 단위
  const formatTime = formatPreciseTime;

  // 라이브 클립 관련 상태 (videos 탭의 상태만 유지)
  const [selectedVideoIndex, setSelectedVideoIndex] = useState(0);
  const [sortBy, setSortBy] = useState<'recent' | 'popular' | 'verified'>('recent');

  // 정렬된 표시 목록 — 선택/연속재생도 이 배열 기준으로 동작한다.
  const displayVideos = useMemo(() => {
    const arr = [...songVideos];
    if (sortBy === 'popular') {
      arr.sort((a, b) => (b.likeCount ?? 0) - (a.likeCount ?? 0) || new Date(b.sungDate).getTime() - new Date(a.sungDate).getTime());
    } else if (sortBy === 'verified') {
      arr.sort((a, b) => Number(b.isVerified) - Number(a.isVerified) || new Date(b.sungDate).getTime() - new Date(a.sungDate).getTime());
    }
    // 'recent'는 props 순서(최신순) 유지
    return arr;
  }, [songVideos, sortBy]);

  // 정렬이 바뀌면 선택을 첫 항목으로 초기화 (인덱스 기준 선택이 어긋나지 않도록)
  useEffect(() => {
    setSelectedVideoIndex(0);
  }, [sortBy]);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [showAddVideoForm, setShowAddVideoForm] = useState(false);
  const [addVideoData, setAddVideoData] = useState({
    videoUrl: '',
    endVideoUrl: '', // 종료 시간용 URL
    sungDate: '',
    description: '',
    startTime: 0,
    endTime: undefined as number | undefined
  });
  
  // 영상 메타데이터 상태
  const [videoMetadata, setVideoMetadata] = useState({
    title: '',
    extractedDate: '',
    parsedStartTime: 0,
    parsedEndTime: undefined as number | undefined
  });
  const [isAddingVideo, setIsAddingVideo] = useState(false);
  const [isPlayerMinimized, setIsPlayerMinimized] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [isDeletingVideo, setIsDeletingVideo] = useState<string | null>(null);
  const [expandedOverlapInfo, setExpandedOverlapInfo] = useState<string | null>(null);

  // 선택된 영상 정보
  const selectedVideo = displayVideos[selectedVideoIndex];

  // 시간 중복 검사: 순수 로직은 @/shared/utils/clip-overlap 사용
  const getVideoOverlapInfo = (video: SongVideo) => getOverlapInfo(video, songVideos);


  // YouTube URL에서 시간 파라미터 제거
  const cleanYouTubeUrl = (url: string): string => {
    if (!url) return url;
    
    // 시간 파라미터들 (&t=, ?t=, &start=, ?start=) 제거
    let cleanedUrl = url.replace(/[?&]t=\d+/g, '');
    cleanedUrl = cleanedUrl.replace(/[?&]start=\d+/g, '');
    
    // 연속된 &를 하나로 정리
    cleanedUrl = cleanedUrl.replace(/&+/g, '&');
    
    // URL 끝의 & 또는 ? 제거
    cleanedUrl = cleanedUrl.replace(/[?&]$/, '');
    
    // ? 뒤에 &가 오는 경우 정리 (?&param -> ?param)
    cleanedUrl = cleanedUrl.replace(/\?&/, '?');
    
    return cleanedUrl;
  };

  // YouTube 제목에서 날짜 추출
  const extractDateFromTitle = (title: string): string => {
    if (!title) return '';
    
    // [YY.MM.DD] 또는 [YYYY.MM.DD] 형식 찾기
    const dateMatch = title.match(/\[(\d{2,4})\.(\d{1,2})\.(\d{1,2})\]/);
    if (dateMatch) {
      let year = parseInt(dateMatch[1], 10);
      const month = parseInt(dateMatch[2], 10);
      const day = parseInt(dateMatch[3], 10);
      
      // 2자리 년도인 경우 20XX로 변환
      if (year < 100) {
        year += 2000;
      }
      
      // YYYY-MM-DD 형식으로 변환
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    
    return '';
  };

  // YouTube API로 영상 메타데이터 가져오기 (제목 추출용)
  const fetchVideoMetadata = async (videoUrl: string) => {
    try {
      const parsedStartTime = extractTimeFromUrl(videoUrl);
      
      // API로 메타데이터 가져오기
      const response = await fetch(`/api/youtube/metadata?url=${encodeURIComponent(videoUrl)}`);
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.success && data.metadata) {
          const metadata = data.metadata;
          
          
          setVideoMetadata(prev => ({
            ...prev,
            title: metadata.title,
            extractedDate: metadata.extractedDate,
            parsedStartTime
          }));
          
          // 자동 감지된 날짜가 있으면 설정
          if (metadata.extractedDate) {
            setAddVideoData(prev => ({
              ...prev,
              sungDate: metadata.extractedDate,
              startTime: parsedStartTime
            }));
          } else {
            setAddVideoData(prev => ({
              ...prev,
              startTime: parsedStartTime
            }));
          }
          
          return;
        }
      }
      
      
      // API 실패 시 기본 파싱만 수행
      setVideoMetadata(prev => ({
        ...prev,
        parsedStartTime
      }));
      
      setAddVideoData(prev => ({
        ...prev,
        startTime: parsedStartTime
      }));
      
    } catch (error) {
      console.error('영상 메타데이터 추출 실패:', error);
      
      // 오류 시에도 시간 파싱은 수행
      const parsedStartTime = extractTimeFromUrl(videoUrl);
      setVideoMetadata(prev => ({
        ...prev,
        parsedStartTime
      }));
      
      setAddVideoData(prev => ({
        ...prev,
        startTime: parsedStartTime
      }));
    }
  };

  // URL 변경 시 자동 파싱
  const handleVideoUrlChange = async (url: string) => {
    setAddVideoData(prev => ({
      ...prev,
      videoUrl: url
    }));
    
    if (url) {
      await fetchVideoMetadata(url);
    }
  };

  // 종료 URL 변경 시 종료 시간 추출
  const handleEndVideoUrlChange = (url: string) => {
    setAddVideoData(prev => ({
      ...prev,
      endVideoUrl: url,
      endTime: url ? extractTimeFromUrl(url) : undefined
    }));
  };

  // 데이터 로드 여부 추적 제거 - 상위 컴포넌트에서 관리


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
  const openEditor = (index: number) => {
    const v = displayVideos[index];
    if (!v?._id) return;
    setSelectedVideoIndex(index);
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

  // 클립 선택 (편집 중에는 목록이 보이지 않는다)
  const handleVideoSelect = (index: number) => {
    if (!editingVideoId) setSelectedVideoIndex(index);
  };

  // 편집 상태 변경을 상위 컴포넌트에 알림
  useEffect(() => {
    onEditingStateChange?.(!!editingVideoId);
  }, [editingVideoId, onEditingStateChange]);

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
        showError('적용 실패', error.error || '길이 일괄 적용에 실패했습니다.');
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

    const clipInfo = [
      `부른날: ${formatOriginalDateForDisplay(video.originalDateString, video.sungDate)}`,
      `시간: ${formatTime(video.startTime || 0)} - ${formatTime(video.endTime || 0)}`,
      video.description ? `설명: ${video.description}` : '설명: 없음'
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
      if (selectedVideo && selectedVideo._id === videoId) setSelectedVideoIndex(0);
      showSuccess('클립을 지웠어요');
    } catch (error) {
      showError('지우지 못했어요', error instanceof Error ? error.message : undefined);
    } finally {
      setIsDeletingVideo(null);
    }
  };

  // 새로 추가할 영상의 시간 중복 검사
  const getAddVideoOverlapInfo = () => {
    const videoData = updateVideoData(addVideoData.videoUrl);
    if (!videoData) return { hasOverlap: false, overlappingVideos: [], overlappingCount: 0 };
    
    // 추가할 영상 데이터로 임시 비디오 객체 생성
    const tempVideo = {
      _id: 'temp-add',
      videoId: videoData.videoId,
      startTime: addVideoData.startTime,
      endTime: addVideoData.endTime
    } as SongVideo;
    
    const overlappingVideos = songVideos.filter(otherVideo => 
      checkTimeOverlap(tempVideo, otherVideo)
    );
    
    return {
      hasOverlap: overlappingVideos.length > 0,
      overlappingVideos,
      overlappingCount: overlappingVideos.length
    };
  };

  // 라이브 클립 추가 핸들러
  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!songId || !addVideoData.videoUrl) return;
    
    // 영상 제목에서 자동 추출한 날짜를 우선 사용, 없으면 사용자가 입력한 sungDate로 폴백
    const sungDate = parseOriginalDateString(videoMetadata.extractedDate || undefined, addVideoData.sungDate) || new Date().toISOString().split('T')[0];

    setIsAddingVideo(true);
    try {
      const response = await fetch(`/api/songs/${songId}/videos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...addVideoData,
          videoUrl: cleanYouTubeUrl(addVideoData.videoUrl), // URL 정리
          sungDate: sungDate
        }),
      });

      if (response.ok) {
        const result = await response.json();
        // 상위 컴포넌트에서 데이터 새로고침
        await loadSongVideos();
        // 폼 초기화
        setAddVideoData({
          videoUrl: '',
          endVideoUrl: '',
          sungDate: '',
          description: '',
          startTime: 0,
          endTime: undefined
        });
        setVideoMetadata({
          title: '',
          extractedDate: '',
          parsedStartTime: 0,
          parsedEndTime: undefined
        });
        setShowAddVideoForm(false);
        console.log('라이브 클립이 성공적으로 추가되었습니다!');
      } else {
        const error = await response.json();
        console.error('라이브 클립 추가 실패:', error.error);
        showError('추가 실패', error.error || '라이브 클립 추가에 실패했습니다.');
      }
    } catch (error) {
      console.error('라이브 클립 추가 오류:', error);
      showError('오류 발생', '라이브 클립 추가 중 오류가 발생했습니다.');
    } finally {
      setIsAddingVideo(false);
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
              songClipDuration={songClipDuration}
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
          ) : songVideos.length > 0 ? (
            <div className="flex-1 min-h-0 overflow-y-auto" 
               style={{
                 scrollbarWidth: 'thin',
                 scrollbarColor: 'rgba(156, 163, 175, 0.5) transparent'
               }}>
            <div className="space-y-2 p-2 pb-4">
              {/* 유튜브 플레이어 */}
              <div className="relative">
              <div className={`w-full bg-gray-50 dark:bg-gray-800 rounded-lg overflow-hidden transition-all duration-300 ${
                isPlayerMinimized 
                  ? 'aspect-video max-h-[20vh] min-h-[120px]'
                  : 'aspect-video max-h-[40vh] sm:max-h-[45vh] min-h-[140px] sm:min-h-[250px]'
              }`}>
                {/* 시청 모드: 구간 전용 플레이어 (유튜브/치지직 공통) */}
                {selectedVideo && !editingVideoId && (
                  <ClipPlayer
                    rangeSessionId={rangeSessionId}
                    // 편집으로 시간이 바뀌면 key가 달라져 플레이어가 새 값으로 재마운트된다
                    key={`clip-player-${selectedVideo._id}-${selectedVideo.startTime ?? 0}-${selectedVideo.endTime ?? 'end'}`}
                    platform={selectedVideo.platform || 'youtube'}
                    videoId={selectedVideo.videoId}
                    startTime={selectedVideo.startTime || 0}
                    endTime={selectedVideo.endTime}
                    autoplay={shouldAutoPlay}
                    posterDate={formatOriginalDateForDisplay(selectedVideo.originalDateString, selectedVideo.sungDate)}
                    posterAddedBy={selectedVideo.addedByName}
                    posterThumbnail={selectedVideo.thumbnailUrl}
                    posterDescription={selectedVideo.description}
                    trackPlayClipId={selectedVideo._id}
                    onEnded={() => {
                      // 다음 클립 연속 재생
                      if (selectedVideoIndex < displayVideos.length - 1) {
                        setTimeout(() => {
                          setShouldAutoPlay(true);
                          setSelectedVideoIndex(selectedVideoIndex + 1);
                        }, 100);
                      }
                    }}
                    className="w-full h-full"
                  />
                )}

              </div>
              
              {/* 플레이어 크기 조절 버튼 */}
              <button
                onClick={() => setIsPlayerMinimized(!isPlayerMinimized)}
                className="absolute top-2 right-2 p-1.5 bg-black/50 hover:bg-black/70 text-white 
                         rounded-lg transition-colors duration-200 backdrop-blur-sm z-10"
                title={isPlayerMinimized ? "플레이어 확대" : "플레이어 축소"}
              >
                {isPlayerMinimized ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12l-5-5m5 5l-5 5m5-5H4" />
                  </svg>
                )}
              </button>
            </div>
            
              {/* 영상 목록 헤더 */}
              <div className="flex items-center justify-between gap-2">
                <h5 className="shrink-0 text-sm font-medium text-light-text/70 dark:text-dark-text/70">
                  라이브 클립 ({songVideos.length}개)
                </h5>
                <div className="flex items-center gap-2">
                  {/* 정렬 */}
                  {songVideos.length > 1 && (
                    <div className="flex items-center rounded-lg bg-light-primary/10 p-0.5 text-xs dark:bg-dark-primary/10">
                      {([
                        ['recent', '최신'],
                        ['popular', '인기'],
                        ['verified', '검증'],
                      ] as const).map(([key, label]) => (
                        <button
                          key={key}
                          onClick={() => setSortBy(key)}
                          className={`rounded-md px-2 py-1 font-medium transition-colors ${
                            sortBy === key
                              ? 'bg-white text-light-accent shadow-sm dark:bg-gray-700 dark:text-dark-accent'
                              : 'text-light-text/55 hover:text-light-accent dark:text-dark-text/55 dark:hover:text-dark-accent'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                  {session && (
                    <button
                      onClick={() => setShowAddVideoForm(true)}
                      className="flex items-center gap-1 rounded-lg bg-light-accent/20 px-3 py-1.5 text-xs font-medium text-light-accent transition-colors duration-200 hover:bg-light-accent/30 dark:bg-dark-accent/20 dark:text-dark-accent dark:hover:bg-dark-accent/30"
                    >
                      <PlusIcon className="h-3 w-3" />
                      추가
                    </button>
                  )}
                </div>
              </div>
              
              {/* 영상 목록 */}
              <div className="space-y-2">
                {displayVideos.map((video, index) => {
                  const overlapInfo = getVideoOverlapInfo(video);
                  
                  return (
                    <ClipRow
                      key={video._id}
                      video={video}
                      isSelected={selectedVideoIndex === index}
                      isDimmed={!!editingVideoId && selectedVideoIndex !== index}
                      canEdit={canEditVideo(video) && !editingVideoId}
                      isDeleting={isDeletingVideo === video._id}
                      showOverlap={canEditVideo(video)}
                      overlapInfo={overlapInfo}
                      overlapExpanded={expandedOverlapInfo === video._id}
                      onSelect={() => handleVideoSelect(index)}
                      onEdit={() => startEditVideo(video)}
                      onDelete={() => video._id && handleDeleteVideo(video._id)}
                      onToggleOverlap={() =>
                        setExpandedOverlapInfo(expandedOverlapInfo === video._id ? null : (video._id ?? null))
                      }
                      actions={
                        video._id ? (
                          <ClipLikeButton clipId={video._id} initialCount={video.likeCount ?? 0} />
                        ) : null
                      }
                      selectedActions={
                        video._id ? (
                          <>
                            <ClipSourceLink
                              platform={video.platform || 'youtube'}
                              videoId={video.videoId}
                              startTime={video.startTime || 0}
                            />
                            <AddClipToPlaylistButton clipId={video._id} />
                            <ClipShareButton clipId={video._id} shareId={video.shareId} title={video.title} />
                            <ClipReportButton clipId={video._id} />
                          </>
                        ) : null
                      }
                      selectedFooter={video._id && !editingVideoId ? (
                        <ClipRangeButton clipId={video._id} sessionId={rangeSessionId} variant="compact" />
                      ) : null}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-light-text/50 dark:text-dark-text/50 min-h-0">
            <div className="text-center">
              <PlayIcon className="w-16 h-16 mb-4 opacity-30 mx-auto" />
              <p className="text-lg mb-2">아직 등록된 라이브 클립이 없습니다</p>
              <p className="text-base">사용자가 라이브 클립을 추가할 수 있습니다</p>
              {session && (
                <button
                  onClick={() => setShowAddVideoForm(true)}
                  className="mt-4 px-4 py-2 bg-gradient-to-r from-light-accent to-light-purple 
                           dark:from-dark-accent dark:to-dark-purple text-white 
                           rounded-lg hover:shadow-lg transform hover:scale-105 
                           transition-all duration-200 font-medium"
                >
                  + 라이브 클립 추가
                </button>
              )}
            </div>
          </div>
        )
      ) : (
        /* 라이브 클립 추가 폼 */
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col flex-1 min-h-0 h-full"
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-2 pb-4 bg-gradient-to-br from-light-primary/10 to-light-accent/5 
                        dark:from-dark-primary/10 dark:to-dark-accent/5 
                        border border-light-accent/20 dark:border-dark-accent/20 
                        rounded-2xl backdrop-blur-sm"
               style={{
                 scrollbarWidth: 'thin',
                 scrollbarColor: 'rgba(156, 163, 175, 0.5) transparent'
               }}
          >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-light-accent to-light-purple 
                            dark:from-dark-accent dark:to-dark-purple 
                            flex items-center justify-center">
                <PlayIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <h4 className="text-lg font-semibold text-light-text dark:text-dark-text">
                  라이브 클립 추가
                </h4>
                <p className="text-sm text-light-text/60 dark:text-dark-text/60">
                  {songTitle}의 라이브 영상을 추가해보세요
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowAddVideoForm(false)}
              className="p-2 rounded-full hover:bg-light-primary/20 dark:hover:bg-dark-primary/20 
                       transition-colors duration-200"
            >
              <XMarkIcon className="w-5 h-5 text-light-text/60 dark:text-dark-text/60" />
            </button>
          </div>

          <form onSubmit={handleAddVideo} className="space-y-4 sm:space-y-6">
            {/* YouTube URL 입력 (시작 시간 포함) */}
            <div>
              <label className="block text-sm font-medium text-light-text/80 dark:text-dark-text/80 mb-2">
                시작 위치 유튜브 URL * 
                <span className="text-xs text-light-text/60 dark:text-dark-text/60 ml-2">
                  (시간 파라미터 포함된 링크를 붙여넣으세요)
                </span>
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={addVideoData.videoUrl}
                  onChange={(e) => handleVideoUrlChange(e.target.value)}
                  placeholder="https://youtu.be/DbMJrwTVf0Q?t=25416"
                  className="w-full px-4 py-3 pl-12 bg-white/50 dark:bg-gray-800/50 
                           border border-light-accent/30 dark:border-dark-accent/30 
                           rounded-xl outline-none 
                           focus:border-light-accent dark:focus:border-dark-accent 
                           focus:ring-2 focus:ring-light-accent/20 dark:focus:ring-dark-accent/20
                           text-light-text dark:text-dark-text"
                  required
                />
                <PlayIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-light-accent dark:text-dark-accent" />
              </div>
              {videoMetadata.parsedStartTime > 0 && (
                <div className="mt-2 text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 p-2 rounded-lg">
                  ✅ 시작 시간 자동 인식: {Math.floor(videoMetadata.parsedStartTime / 3600)}:{String(Math.floor((videoMetadata.parsedStartTime % 3600) / 60)).padStart(2, '0')}:{String(videoMetadata.parsedStartTime % 60).padStart(2, '0')} → 아래 시작 시간 필드에 자동 입력됨
                </div>
              )}
            </div>

            {/* 종료 URL 입력 (선택사항) */}
            <div>
              <label className="block text-sm font-medium text-light-text/80 dark:text-dark-text/80 mb-2">
                종료 위치 유튜브 URL (선택사항)
                <span className="text-xs text-light-text/60 dark:text-dark-text/60 ml-2">
                  (노래 끝나는 시점의 링크)
                </span>
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={addVideoData.endVideoUrl}
                  onChange={(e) => handleEndVideoUrlChange(e.target.value)}
                  placeholder="https://youtu.be/DbMJrwTVf0Q?t=25500"
                  className="w-full px-4 py-3 pl-12 bg-white/50 dark:bg-gray-800/50 
                           border border-light-accent/30 dark:border-dark-accent/30 
                           rounded-xl outline-none 
                           focus:border-light-accent dark:focus:border-dark-accent 
                           focus:ring-2 focus:ring-light-accent/20 dark:focus:ring-dark-accent/20
                           text-light-text dark:text-dark-text"
                />
                <PlayIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-red-500" />
              </div>
              {addVideoData.endTime && (
                <div className="mt-2 text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 p-2 rounded-lg">
                  ✅ 종료 시간 자동 인식: {Math.floor(addVideoData.endTime / 3600)}:{String(Math.floor((addVideoData.endTime % 3600) / 60)).padStart(2, '0')}:{String(addVideoData.endTime % 60).padStart(2, '0')} → 아래 종료 시간 필드에 자동 입력됨
                </div>
              )}
            </div>

            {/* 사용법 가이드 */}
            <div className="p-3 sm:p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
              <h5 className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-2">💡 사용법 가이드</h5>
              <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
                <li>• 유튜브에서 노래 시작 부분으로 이동 후 "공유" → "시작시간" 체크 → 링크 복사</li>
                <li>• 종료 시간도 설정하려면 노래 끝나는 부분에서 같은 방식으로 링크 복사</li>
                <li>• "[25.06.01]" 형식의 제목이면 날짜가 자동으로 인식됩니다</li>
                <li>• 날짜 인식에 실패하면 "재분석" 버튼으로 다시 시도하거나 수동 입력하세요</li>
              </ul>
            </div>

            {/* 메타데이터 분석 상태 */}
            {addVideoData.videoUrl && (
              <div className="p-3 sm:p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                <div className="flex items-center justify-between mb-2">
                  <h5 className="text-sm font-medium text-gray-800 dark:text-gray-200">📺 영상 정보</h5>
                  <button
                    type="button"
                    onClick={() => fetchVideoMetadata(addVideoData.videoUrl)}
                    disabled={!addVideoData.videoUrl}
                    className="px-3 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 
                             rounded-lg hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200
                             disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    🔄 재분석
                  </button>
                </div>
                {videoMetadata.title ? (
                  <>
                    <div className="text-xs text-gray-700 dark:text-gray-300 mb-2">
                      제목: {videoMetadata.title}
                    </div>
                    {videoMetadata.extractedDate ? (
                      <div className="text-xs text-green-600 dark:text-green-400">
                        ✅ 날짜 인식 성공: {videoMetadata.extractedDate}
                      </div>
                    ) : (
                      <div className="text-xs text-amber-600 dark:text-amber-400">
                        ⚠️ 날짜 자동 인식 실패 - 수동으로 입력해주세요
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    💡 "재분석" 버튼을 클릭하여 영상 제목과 날짜를 자동으로 추출하세요
                  </div>
                )}
              </div>
            )}

            {/* 날짜와 수동 시간 입력 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-light-text/80 dark:text-dark-text/80 mb-2">
                  부른 날짜 
                  <span className="text-xs text-light-text/60 dark:text-dark-text/60 ml-2">
                    (선택사항)
                  </span>
                </label>
                <input
                  type="date"
                  value={addVideoData.sungDate}
                  onChange={(e) => setAddVideoData(prev => ({...prev, sungDate: e.target.value}))}
                  className="w-full px-4 py-3 bg-white/50 dark:bg-gray-800/50 
                           border border-light-accent/30 dark:border-dark-accent/30 
                           rounded-xl outline-none 
                           focus:border-light-accent dark:focus:border-dark-accent 
                           focus:ring-2 focus:ring-light-accent/20 dark:focus:ring-dark-accent/20
                           text-light-text dark:text-dark-text"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-light-text/80 dark:text-dark-text/80 mb-2">
                  시작 시간 (초)
                  {addVideoData.startTime > 0 && (
                    <span className="text-xs text-green-600 dark:text-green-400 ml-2">
                      ({Math.floor(addVideoData.startTime / 3600)}:{String(Math.floor((addVideoData.startTime % 3600) / 60)).padStart(2, '0')}:{String(addVideoData.startTime % 60).padStart(2, '0')})
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  value={addVideoData.startTime}
                  onChange={(e) => setAddVideoData(prev => ({...prev, startTime: parseFloat(e.target.value) || 0}))}
                  placeholder="0"
                  min="0" step="0.1"
                  className="w-full px-4 py-3 bg-white/50 dark:bg-gray-800/50 
                           border border-light-accent/30 dark:border-dark-accent/30 
                           rounded-xl outline-none 
                           focus:border-light-accent dark:focus:border-dark-accent 
                           focus:ring-2 focus:ring-light-accent/20 dark:focus:ring-dark-accent/20
                           text-light-text dark:text-dark-text"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-light-text/80 dark:text-dark-text/80 mb-2">
                  종료 시간 (초)
                  {addVideoData.endTime && (
                    <span className="text-xs text-green-600 dark:text-green-400 ml-2">
                      ({Math.floor(addVideoData.endTime / 3600)}:{String(Math.floor((addVideoData.endTime % 3600) / 60)).padStart(2, '0')}:{String(addVideoData.endTime % 60).padStart(2, '0')})
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  value={addVideoData.endTime || ''}
                  onChange={(e) => setAddVideoData(prev => ({...prev, endTime: e.target.value ? parseFloat(e.target.value) : undefined}))}
                  placeholder="자동 (영상 끝까지)"
                  min="0" step="0.1"
                  className="w-full px-4 py-3 bg-white/50 dark:bg-gray-800/50 
                           border border-light-accent/30 dark:border-dark-accent/30 
                           rounded-xl outline-none 
                           focus:border-light-accent dark:focus:border-dark-accent 
                           focus:ring-2 focus:ring-light-accent/20 dark:focus:ring-dark-accent/20
                           text-light-text dark:text-dark-text"
                />
              </div>
            </div>

            {/* 시간 중복 경고 (클립 추가 시) */}
            {addVideoData.videoUrl && (() => {
              const addOverlapInfo = getAddVideoOverlapInfo();
              return addOverlapInfo.hasOverlap ? (
                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
                  <div className="text-sm font-medium text-amber-800 dark:text-amber-200 mb-2">
                    ⚠️ 시간 중복 경고 ({addOverlapInfo.overlappingCount}개 클립과 중복)
                  </div>
                  <div className="space-y-2">
                    {addOverlapInfo.overlappingVideos.map((overlappingVideo) => (
                      <div key={overlappingVideo._id} className="text-xs text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/50 p-2 rounded border border-amber-200 dark:border-amber-800">
                        <div className="font-medium">
                          📅 {formatOriginalDateForDisplay(overlappingVideo.originalDateString, overlappingVideo.sungDate)} ({overlappingVideo.addedByName})
                        </div>
                        <div className="text-amber-600 dark:text-amber-400">
                          기존 클립: {formatTime(overlappingVideo.startTime || 0)} ~ {overlappingVideo.endTime ? formatTime(overlappingVideo.endTime) : '∞'}
                        </div>
                        {overlappingVideo.description && (
                          <div className="italic whitespace-pre-line">"{overlappingVideo.description}"</div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                    💡 그래도 등록하시겠습니까? 관리자가 나중에 중복을 정리할 수 있습니다.
                  </div>
                </div>
              ) : null;
            })()}

            {/* 설명 입력 */}
            <div>
              <label className="block text-sm font-medium text-light-text/80 dark:text-dark-text/80 mb-2">
                설명 (선택사항)
              </label>
              <textarea
                value={addVideoData.description}
                onChange={(e) => setAddVideoData({...addVideoData, description: e.target.value})}
                placeholder="이 라이브 클립에 대한 간단한 설명을 적어주세요..."
                rows={3}
                className="w-full px-4 py-3 bg-white/50 dark:bg-gray-800/50 
                         border border-light-accent/30 dark:border-dark-accent/30 
                         rounded-xl outline-none resize-none
                         focus:border-light-accent dark:focus:border-dark-accent 
                         focus:ring-2 focus:ring-light-accent/20 dark:focus:ring-dark-accent/20
                         text-light-text dark:text-dark-text"
                maxLength={500}
              />
              <div className="text-xs text-light-text/50 dark:text-dark-text/50 mt-1 text-right">
                {addVideoData.description.length}/500
              </div>
            </div>

            {/* 버튼 */}
            <div className="flex gap-2 sm:gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddVideoForm(false);
                  // 폼 취소 시 초기화
                  setAddVideoData({
                    videoUrl: '',
                    endVideoUrl: '',
                    sungDate: '',
                    description: '',
                    startTime: 0,
                    endTime: undefined
                  });
                  setVideoMetadata({
                    title: '',
                    extractedDate: '',
                    parsedStartTime: 0,
                    parsedEndTime: undefined
                  });
                }}
                className="flex-1 px-4 py-2 sm:px-6 sm:py-3 bg-gray-100 dark:bg-gray-700 
                         text-gray-700 dark:text-gray-300 
                         rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 
                         transition-colors duration-200 font-medium"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={isAddingVideo || !addVideoData.videoUrl}
                className="flex-1 px-4 py-2 sm:px-6 sm:py-3 bg-gradient-to-r from-light-accent to-light-purple 
                         dark:from-dark-accent dark:to-dark-purple text-white 
                         rounded-xl hover:shadow-lg transform hover:scale-105 
                         transition-all duration-200 font-medium
                         disabled:opacity-50 disabled:transform-none disabled:shadow-none
                         flex items-center justify-center gap-2"
              >
                {isAddingVideo ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    추가 중...
                  </>
                ) : (
                  <>
                    <PlusIcon className="w-4 h-4" />
                    라이브 클립 추가
                  </>
                )}
              </button>
            </div>
          </form>
          </div>
        </motion.div>
      )}
    </div>
    </>
  );
}
