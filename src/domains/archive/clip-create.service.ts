import mongoose from 'mongoose';
import SongVideo from './schemas/song-video.schema';
import ParsedTimeline from './schemas/parsed-timeline.schema';
import ChzzkVideo from './schemas/chzzk-video.schema';
import YouTubeVideo from './schemas/youtube-video.schema';
import { fetchVideoStreamInfo } from './chzzk.client';
import SongDetail from '@/domains/catalog/song.schema';
import { recalculateSongStats } from '@/domains/operations/recalc.service';
import { AppError, ConflictError, NotFoundError, UnauthorizedError, ValidationError } from '@/shared/api/errors';
import { buildChzzkVideoUrl, parseVideoUrl, type VideoPlatform } from '@/shared/utils/video-url';
import { parseTitleDate, toKstDateString } from '@/shared/utils/stream-date';
export { sungDateFor } from '@/shared/utils/stream-date';
import { matchSongs } from '@/shared/utils/song-match';
import type { ClipActor } from './clip-edit.service';

/**
 * 라이브 클립 새로 만들기 — 노래책에서 누구나(로그인) 쓰는 흐름.
 * 방송 고르기(최근 방송 목록 / 링크 붙여넣기) → 그 방송의 댓글 타임라인·기존 클립으로 구간 추천 → 등록.
 */

export interface ClipSource {
  platform: VideoPlatform;
  videoId: string;
  videoUrl: string;
  title: string;
  /** 방송 날짜(KST, YYYY-MM-DD). 알 수 없으면 null — 사용자가 고른다 */
  date: string | null;
  thumbnailUrl?: string;
  durationSec?: number | null;
  /** 방송을 시작한 시각(ISO) — 알면 '부른 날짜'를 노래 시각(시작 + 구간 시작)으로 맞춘다 */
  startedAt?: string;
}


/** 같은 공연으로 보는 시작 시각 차이(클립 만들기·중복 검사와 같은 기준) */
const SAME_PERFORMANCE_SECONDS = 30;
const platformFilter = (p: VideoPlatform) => (p === 'youtube' ? { $in: ['youtube', null] } : 'chzzk');

type ChzzkDoc = { videoNo: number; videoTitle?: string; publishDate?: string; duration?: number; thumbnailImageUrl?: string };
type YouTubeDoc = { videoId: string; title?: string; publishedAt?: Date; thumbnailUrl?: string };

/** 치지직 다시보기의 publishDate는 방송이 끝난 시각 — 방송을 시작한 날로 맞춘다(유튜브 제목 날짜와 같은 기준) */
export function chzzkBroadcastDate(publishDate?: string | Date | null, durationSec?: number | null): string | null {
  if (!publishDate) return null;
  const end = new Date(publishDate).getTime();
  if (Number.isNaN(end)) return null;
  return toKstDateString(new Date(end - Math.max(0, durationSec ?? 0) * 1000));
}

const chzzkStartedAt = (v: ChzzkDoc) => {
  const end = v.publishDate ? new Date(v.publishDate).getTime() : NaN;
  return Number.isNaN(end) ? undefined : new Date(end - Math.max(0, v.duration ?? 0) * 1000).toISOString();
};

const fromChzzk = (v: ChzzkDoc): ClipSource => ({
  platform: 'chzzk',
  startedAt: chzzkStartedAt(v),
  videoId: String(v.videoNo),
  videoUrl: buildChzzkVideoUrl(v.videoNo),
  title: v.videoTitle || `치지직 다시보기 ${v.videoNo}`,
  date: chzzkBroadcastDate(v.publishDate, v.duration),
  thumbnailUrl: v.thumbnailImageUrl,
  durationSec: v.duration ?? null,
});

const fromYouTube = (v: YouTubeDoc): ClipSource => ({
  platform: 'youtube',
  videoId: v.videoId,
  videoUrl: `https://www.youtube.com/watch?v=${v.videoId}`,
  title: v.title || '유튜브 영상',
  date: parseTitleDate(v.title || '') ?? (v.publishedAt ? toKstDateString(v.publishedAt) : null),
  thumbnailUrl: v.thumbnailUrl || `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
});

/** 검색어가 날짜처럼 생겼으면 'MM-DD'나 'YYYY-MM-DD' 조각으로 바꾼다 (26.11.12 / 11.12 / 11월 12일 / 2026-11-12) */
export function dateNeedle(q: string): string | null {
  const s = q.trim();
  let m = s.match(/^(\d{2,4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/);
  if (m) {
    const y = m[1].length === 2 ? `20${m[1]}` : m[1];
    return `${y}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  m = s.match(/^(\d{1,2})[.\-/](\d{1,2})$/) || s.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/);
  if (m) return `-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 최근 방송(치지직 다시보기 + 유튜브 다시보기 채널) — 날짜 내림차순, 날짜나 제목으로 찾기 */
export async function listRecentSources(q = '', limit = 24): Promise<ClipSource[]> {
  const needle = q.trim() ? dateNeedle(q) : null;
  const titleFilter = q.trim() && !needle ? { $regex: escapeRegex(q.trim()), $options: 'i' } : null;
  // 날짜로 찾을 땐 넉넉히 가져와 날짜로 거른다(날짜는 계산값이라 DB에서 거를 수 없다)
  const take = needle ? 600 : limit;
  const [chzzk, youtube] = await Promise.all([
    ChzzkVideo.find(titleFilter ? { videoTitle: titleFilter } : {})
      .select('videoNo videoTitle publishDate duration thumbnailImageUrl').sort({ publishDate: -1 }).limit(take).lean<ChzzkDoc[]>(),
    YouTubeVideo.find(titleFilter ? { title: titleFilter } : {})
      .select('videoId title publishedAt thumbnailUrl').sort({ publishedAt: -1 }).limit(take).lean<YouTubeDoc[]>(),
  ]);
  let list = [...chzzk.map(fromChzzk), ...youtube.map(fromYouTube)];
  if (needle) list = list.filter((s) => s.date?.includes(needle));
  return list
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, limit);
}

/** 링크의 시작 위치(t=, start=, currentTime=; 1h2m3s 형식 포함) */
export function startFromUrl(url: string): number {
  try {
    const u = new URL(url);
    const raw = u.searchParams.get('t') ?? u.searchParams.get('start') ?? u.searchParams.get('currentTime');
    if (!raw) return 0;
    if (/^\d+(\.\d+)?s?$/.test(raw)) return Math.max(0, parseFloat(raw));
    const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    if (!m) return 0;
    return (parseInt(m[1] || '0') * 3600) + (parseInt(m[2] || '0') * 60) + parseInt(m[3] || '0');
  } catch {
    return 0;
  }
}

/** 붙여 넣은 링크를 방송 정보로 — 저장된 방송이 없으면 플랫폼에 물어본다 */
export async function resolveSource(url: string): Promise<{ source: ClipSource; startAt: number }> {
  const parsed = parseVideoUrl(url.trim());
  if (!parsed) throw new ValidationError('유튜브나 치지직 다시보기 주소를 붙여 넣어 주세요.');
  const startAt = startFromUrl(url.trim());

  if (parsed.platform === 'chzzk') {
    const doc = await ChzzkVideo.findOne({ videoNo: parsed.videoNo })
      .select('videoNo videoTitle publishDate duration thumbnailImageUrl').lean<ChzzkDoc | null>();
    if (doc) return { source: fromChzzk(doc), startAt };
    try {
      const info = await fetchVideoStreamInfo(parsed.videoNo!);
      return {
        source: {
          platform: 'chzzk', videoId: parsed.videoId, videoUrl: buildChzzkVideoUrl(parsed.videoNo!),
          title: info.videoTitle || `치지직 다시보기 ${parsed.videoNo}`, date: null, durationSec: info.duration || null,
        },
        startAt,
      };
    } catch (e) {
      if (e instanceof AppError && e.code === 'NOT_FOUND') throw new ValidationError('만료됐거나 지워진 다시보기라 클립을 만들 수 없어요.');
      return {
        source: { platform: 'chzzk', videoId: parsed.videoId, videoUrl: buildChzzkVideoUrl(parsed.videoNo!), title: `치지직 다시보기 ${parsed.videoNo}`, date: null },
        startAt,
      };
    }
  }

  const doc = await YouTubeVideo.findOne({ videoId: parsed.videoId }).select('videoId title publishedAt thumbnailUrl').lean<YouTubeDoc | null>();
  if (doc) return { source: fromYouTube(doc), startAt };
  const fallback: ClipSource = {
    platform: 'youtube', videoId: parsed.videoId, videoUrl: `https://www.youtube.com/watch?v=${parsed.videoId}`,
    title: '유튜브 영상', date: null, thumbnailUrl: `https://i.ytimg.com/vi/${parsed.videoId}/mqdefault.jpg`,
  };
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return { source: fallback, startAt };
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${encodeURIComponent(parsed.videoId)}&key=${key}`, { signal: AbortSignal.timeout(8000) });
    const data = await res.json() as { items?: { snippet?: { title?: string; publishedAt?: string }; status?: { embeddable?: boolean } }[] };
    const item = data.items?.[0];
    if (res.ok && !item) throw new ValidationError('비공개이거나 지워진 유튜브 영상이에요.');
    if (item?.status?.embeddable === false) throw new ValidationError('다른 사이트에서 재생할 수 없게 막힌 영상이라 클립을 만들 수 없어요.');
    if (!item?.snippet) return { source: fallback, startAt };
    return {
      source: { ...fallback, title: item.snippet.title || fallback.title, date: fromYouTube({ videoId: parsed.videoId, title: item.snippet.title, publishedAt: item.snippet.publishedAt ? new Date(item.snippet.publishedAt) : undefined }).date },
      startAt,
    };
  } catch (e) {
    if (e instanceof ValidationError) throw e;
    return { source: fallback, startAt };
  }
}

export interface CreateContext {
  /** 이 곡이 이 방송에 이미 가진 클립 */
  existing: { id: string; startTime: number; endTime: number | null; addedByName: string; isVerified: boolean; hidden: boolean }[];
  /** 이 방송 댓글 타임라인에 이 곡으로 적힌 자리 */
  timeline: { start: number; end: number | null; label: string; author: string; exact: boolean; clipped: boolean }[];
  /** 끝 시간을 미리 채울 길이(곡 기본 길이 → 이 곡 클립들의 중간값) */
  defaultLength: number | null;
}

type SongLean = { _id: mongoose.Types.ObjectId; title: string; artist: string; titleAlias?: string; artistAlias?: string; searchTags?: string[]; clipDuration?: number };

type TimelineLine = {
  id?: string;
  startTimeSeconds: number;
  endTimeSeconds?: number | null;
  artist?: string;
  songTitle?: string;
  commentAuthor?: string;
  matchedSong?: { songId?: string };
};

function timelineMatchesSong(line: TimelineLine, songId: string, song: SongLean): boolean {
  if (line.matchedSong?.songId) return line.matchedSong.songId === songId;
  const { title, artist, titleAlias, artistAlias, searchTags } = song;
  return matchSongs(line.artist || '', line.songTitle || '', [
    { id: songId, title, artist, titleAlias, artistAlias, searchTags },
  ], { minConfidence: 0.6, limit: 1 }).length > 0;
}

export async function getCreateContext(songId: string, platform: VideoPlatform, videoId: string): Promise<CreateContext> {
  if (!mongoose.Types.ObjectId.isValid(songId)) throw new NotFoundError('곡을 찾을 수 없습니다.');
  const song = await SongDetail.findById(songId).select('title artist titleAlias artistAlias searchTags clipDuration').lean<SongLean | null>();
  if (!song) throw new NotFoundError('곡을 찾을 수 없습니다.');

  const [clips, lengths, items] = await Promise.all([
    SongVideo.find({ songId, videoId, platform: platformFilter(platform) })
      .select('startTime endTime addedByName isVerified sourceUnavailable').sort({ startTime: 1 })
      .lean<{ _id: mongoose.Types.ObjectId; startTime?: number; endTime?: number | null; addedByName?: string; isVerified?: boolean; sourceUnavailable?: boolean }[]>(),
    SongVideo.find({ songId, endTime: { $ne: null } }).select('startTime endTime').limit(200).lean<{ startTime?: number; endTime?: number | null }[]>(),
    ParsedTimeline.find({ platform: platformFilter(platform), videoId, isExcluded: { $ne: true } })
      .select('startTimeSeconds endTimeSeconds artist songTitle commentAuthor matchedSong').sort({ startTimeSeconds: 1 })
      .lean<TimelineLine[]>(),
  ]);

  const existing = clips.map((c) => ({
    id: String(c._id), startTime: c.startTime ?? 0, endTime: c.endTime ?? null,
    addedByName: c.addedByName || '', isVerified: !!c.isVerified, hidden: !!c.sourceUnavailable,
  }));

  const timeline: CreateContext['timeline'] = [];
  const seen = new Set<number>();
  for (const it of items) {
    const exact = it.matchedSong?.songId === songId;
    // 다른 곡으로 매칭된 줄은 건너뛰고, 매칭 안 된 줄은 이름이 닮았을 때만
    if (!timelineMatchesSong(it, songId, song)) continue;
    const start = Math.round(it.startTimeSeconds);
    if ([...seen].some((s) => Math.abs(s - start) <= 5)) continue; // 여러 댓글의 같은 자리
    seen.add(start);
    timeline.push({
      start: it.startTimeSeconds,
      end: it.endTimeSeconds ?? null,
      label: [it.artist, it.songTitle].filter(Boolean).join(' - '),
      author: it.commentAuthor || '',
      exact,
      clipped: existing.some((c) => Math.abs(c.startTime - it.startTimeSeconds) <= SAME_PERFORMANCE_SECONDS),
    });
  }

  let defaultLength: number | null = song.clipDuration && song.clipDuration > 0 ? song.clipDuration : null;
  if (!defaultLength) {
    const ds = lengths.map((c) => (c.endTime ?? 0) - (c.startTime ?? 0)).filter((d) => d > 30 && d < 1200).sort((a, b) => a - b);
    if (ds.length >= 3) defaultLength = Math.round(ds[Math.floor(ds.length / 2)]);
  }
  return { existing, timeline, defaultLength };
}

export interface CreateClipInput {
  videoUrl: string;
  sungDate: string;
  startTime: number;
  endTime: number | null;
  description?: string;
}

/** 로그인한 누구나 클립을 추가한다. 같은 방송의 비슷한 시작(±30초)이 이미 있으면 막는다 */
export async function createClip(songId: string, input: CreateClipInput, actor: ClipActor) {
  if (!actor.userId || !mongoose.Types.ObjectId.isValid(actor.userId)) throw new UnauthorizedError('로그인이 필요합니다.');
  if (!mongoose.Types.ObjectId.isValid(songId)) throw new NotFoundError('곡을 찾을 수 없습니다.');
  const song = await SongDetail.findById(songId).select('title artist titleAlias artistAlias searchTags').lean<SongLean | null>();
  if (!song) throw new NotFoundError('곡을 찾을 수 없습니다.');

  const parsed = parseVideoUrl(input.videoUrl.trim());
  if (!parsed) throw new ValidationError('유튜브나 치지직 다시보기 주소가 필요해요.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.sungDate)) throw new ValidationError('부른 날짜를 골라 주세요.');
  if (input.sungDate > toKstDateString(new Date(Date.now() + 86_400_000))) throw new ValidationError('부른 날짜가 미래예요.');
  const start = Math.max(0, input.startTime);
  if (input.endTime != null && input.endTime <= start) throw new ValidationError('끝나는 시간은 시작 시간보다 뒤여야 해요.');

  const duplicate = await SongVideo.findOne({
    songId, videoId: parsed.videoId, platform: platformFilter(parsed.platform),
    startTime: { $gte: start - SAME_PERFORMANCE_SECONDS, $lte: start + SAME_PERFORMANCE_SECONDS },
  }).select('_id').lean();
  if (duplicate) throw new ConflictError('이 방송의 같은 구간 클립이 이미 있어요. 목록에서 그 클립을 확인해 주세요.');

  let thumbnailUrl = parsed.thumbnailUrl;
  if (parsed.platform === 'chzzk') {
    const doc = await ChzzkVideo.findOne({ videoNo: parsed.videoNo }).select('thumbnailImageUrl').lean<{ thumbnailImageUrl?: string } | null>();
    thumbnailUrl = doc?.thumbnailImageUrl;
  }
  const videoUrl = parsed.platform === 'chzzk' ? buildChzzkVideoUrl(parsed.videoNo!) : `https://www.youtube.com/watch?v=${parsed.videoId}`;

  const nearbyLines = await ParsedTimeline.find({
    videoId: parsed.videoId,
    platform: platformFilter(parsed.platform),
    isExcluded: { $ne: true },
    startTimeSeconds: { $gte: start - SAME_PERFORMANCE_SECONDS, $lte: start + SAME_PERFORMANCE_SECONDS },
  }).select('id startTimeSeconds artist songTitle commentAuthor matchedSong').sort({ startTimeSeconds: 1, id: 1 }).lean<TimelineLine[]>();
  const line = nearbyLines
    .filter((item) => timelineMatchesSong(item, songId, song))
    .sort((a, b) => Math.abs(a.startTimeSeconds - start) - Math.abs(b.startTimeSeconds - start))[0];

  const clip = await SongVideo.create({
    songId,
    title: song.title,
    artist: song.artist,
    ...(song.titleAlias ? { titleAlias: song.titleAlias } : {}),
    ...(song.artistAlias ? { artistAlias: song.artistAlias } : {}),
    platform: parsed.platform,
    videoUrl,
    videoId: parsed.videoId,
    sungDate: new Date(input.sungDate),
    description: input.description?.trim() || undefined,
    source: {
      kind: 'songbook',
      ...(line && {
        commentAuthor: line.commentAuthor?.trim() || undefined,
        timelineItemId: line.id,
        timelinePlatform: parsed.platform,
      }),
    },
    startTime: Math.round(start * 10) / 10,
    endTime: input.endTime == null ? undefined : Math.round(input.endTime * 10) / 10,
    addedBy: new mongoose.Types.ObjectId(actor.userId),
    addedByName: actor.name,
    isVerified: false,
    thumbnailUrl,
  });
  await recalculateSongStats(songId).catch(() => undefined);
  const plain = clip.toObject();
  return { ...plain, _id: String(plain._id) };
}
