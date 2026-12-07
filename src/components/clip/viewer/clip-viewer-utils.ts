
import type { SongVideo } from '@/types';
import { formatPreciseTime } from '@/shared/utils/clip-time';
import { formatOriginalDateForDisplay } from '@/utils/dateUtils';
import { clipNoteOf, clipSourceDescription, clipSourceOf } from '@/shared/utils/clip-source.mjs';

/** 사람이 쓴 메모만 — 옛 자동 문구("…님의 댓글로부터 생성되었습니다")는 출처로 따로 보여 준다 */
export function getClipNote(video: SongVideo) {
  return clipNoteOf(video);
}

/** 예: "@OO님의 타임라인 댓글로 만든 클립" */
export function getClipSourceText(video: SongVideo) {
  return clipSourceDescription(clipSourceOf(video));
}

export function clipKey(video: SongVideo) {
  return video._id ?? [video.platform, video.videoId, video.startTime, video.endTime].join(':');
}

export function clipDate(video: SongVideo) {
  return formatOriginalDateForDisplay(video.originalDateString, video.sungDate);
}

export function clipShortDate(video: SongVideo) {
  const date = clipDate(video);
  const parts = date.match(/^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?$/);
  return parts ? [parts[1], parts[2].padStart(2, '0'), parts[3].padStart(2, '0')].join('.') : date;
}

export function clipLength(video: SongVideo) {
  const start = video.startTime ?? 0;
  if (video.endTime == null || video.endTime <= start) return null;
  return formatPreciseTime(video.endTime - start).replace(/\.0$/, '');
}

export function readClipViewerPreference(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeClipViewerPreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 저장을 사용할 수 없어도 현재 세션의 보기와 재생 설정은 유지한다.
  }
}
