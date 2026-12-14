import SongVideo from './schemas/song-video.schema';
import ChzzkVideo from './schemas/chzzk-video.schema';
import SongDetail from '@/domains/catalog/song.schema';
import { parseVideoUrl } from '@/shared/utils/video-url';
import { toKstDateString } from '@/shared/utils/stream-date';
import { revalidateSongbook } from '@/domains/catalog/songbook.revalidate';
import type { ClipSource } from '@/types';
import type { ExistingClip } from '@/app/admin/tabs/clip-workflow/types';
import { LEGACY_CLIP_WINDOW, workflowTimelineKey } from './workflow-clip-link';

interface BulkClipInput {
  songId: string;
  videoUrl: string;
  sungDate: string;
  description?: string;
  source?: ClipSource;
  startTime?: number;
  endTime?: number | null;
  isVerified?: boolean;
}

type BulkClipEntry = { clip: BulkClipInput } | { error: string };

function parseSungDate(input: string): Date | undefined {
  const value = input.trim();
  let date: Date;
  if (value.includes('T') || value.includes('Z')) {
    date = new Date(value);
  } else if (value.includes('.')) {
    const parts = value.split('.');
    if (parts.length !== 3) return undefined;
    let year = parseInt(parts[0], 10);
    if (year < 100) year += year <= 30 ? 2000 : 1900;
    date = new Date(year, parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  } else if (value.includes('-')) {
    date = new Date(value + 'T00:00:00');
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) return undefined;
  const today = new Date();
  return date > today ? today : date;
}

export async function createBulkClips(entries: BulkClipEntry[], actor: { userId: string; name: string }) {
  const results = { success: 0, failed: 0, errors: [] as string[], duplicates: 0, created: [] as ExistingClip[] };
  const failClip = (index: number, message: string) => {
    results.errors.push(`클립 ${index + 1}: ${message}`);
    results.failed++;
  };

  const linked = new Set<string>();
  const startsByVideo = new Map<string, { start: number; linked: boolean }[]>();
  const existingClips = await SongVideo.find({}, 'songId platform videoId startTime source.timelineItemId source.timelinePlatform').lean();
  for (const clip of existingClips) {
    const platform = clip.platform || 'youtube';
    const itemId = clip.source?.timelineItemId;
    if (itemId) linked.add(workflowTimelineKey(clip.source?.timelinePlatform ?? platform, itemId));
    const key = JSON.stringify([clip.songId, platform, clip.videoId]);
    const starts = startsByVideo.get(key) ?? [];
    starts.push({ start: clip.startTime ?? 0, linked: Boolean(itemId) });
    startsByVideo.set(key, starts);
  }

  type Song = { title: string; artist: string; titleAlias?: string; artistAlias?: string };
  const songCache = new Map<string, Song>();
  const updatedSongs = new Set<string>();

  for (const [index, entry] of entries.entries()) {
    if ('error' in entry) {
      failClip(index, entry.error);
      continue;
    }
    const { songId, videoUrl, sungDate, description, source, startTime, endTime, isVerified } = entry.clip;
    let creationKey: string | undefined;

    try {
      let song = songCache.get(songId);
      if (!song) {
        const found = await SongDetail.findById(songId).select('title artist titleAlias artistAlias').lean<Song>();
        if (!found) {
          failClip(index, '곡을 찾을 수 없어요.');
          continue;
        }
        song = found;
        songCache.set(songId, song);
      }

      const date = parseSungDate(sungDate);
      if (!date) {
        failClip(index, '올바른 날짜를 입력해 주세요.');
        continue;
      }

      const video = parseVideoUrl(videoUrl);
      if (!video) {
        failClip(index, '유튜브나 치지직 다시보기 주소를 입력해 주세요.');
        continue;
      }

      const start = startTime ?? 0;
      const itemKey = source?.timelineItemId
        ? workflowTimelineKey(source.timelinePlatform ?? video.platform, source.timelineItemId) : undefined;
      creationKey = source?.kind === 'timeline' ? itemKey : undefined;
      const clipKey = JSON.stringify([songId, video.platform, video.videoId]);
      const existingStarts = startsByVideo.get(clipKey) ?? [];
      updatedSongs.add(songId);
      if ((itemKey && linked.has(itemKey)) || existingStarts.some(existing =>
        (!itemKey || !existing.linked) && Math.abs(existing.start - start) <= LEGACY_CLIP_WINDOW)) {
        results.duplicates++;
        continue;
      }

      let thumbnailUrl = video.thumbnailUrl;
      if (video.platform === 'chzzk' && video.videoNo) {
        const chzzkVideo = await ChzzkVideo.findOne({ videoNo: video.videoNo })
          .select('thumbnailImageUrl').lean<{ thumbnailImageUrl?: string }>();
        thumbnailUrl = chzzkVideo?.thumbnailImageUrl;
      }

      // Cross-request retries cannot race past the read above: wait for the unique index.
      if (creationKey) await SongVideo.init();
      const saved = await SongVideo.create({
        songId,
        title: song.title,
        artist: song.artist,
        titleAlias: song.titleAlias || undefined,
        artistAlias: song.artistAlias || undefined,
        platform: video.platform,
        videoUrl,
        videoId: video.videoId,
        sungDate: date,
        description: description || undefined,
        source,
        workflowCreationKey: creationKey,
        startTime: start,
        endTime,
        addedBy: actor.userId,
        addedByName: actor.name,
        isVerified: Boolean(isVerified),
        ...(isVerified ? { verifiedBy: actor.userId, verifiedAt: new Date() } : {}),
        thumbnailUrl,
      });

      if (itemKey) linked.add(itemKey);
      existingStarts.push({ start, linked: Boolean(itemKey) });
      startsByVideo.set(clipKey, existingStarts);
      results.created.push({
        id: String(saved._id), platform: video.platform, videoId: video.videoId, songId, startTime: start,
        timelineItemId: source?.timelineItemId, timelinePlatform: source?.timelinePlatform,
      });
      results.success++;
    } catch (error) {
      const duplicate = error as { code?: number; keyPattern?: { workflowCreationKey?: number } } | null;
      if (creationKey && duplicate?.code === 11000 && duplicate.keyPattern?.workflowCreationKey) {
        results.duplicates++;
        continue;
      }
      console.error(`클립 ${index + 1} 등록 오류:`, error);
      failClip(index, '등록 중 오류가 생겼어요.');
    }
  }

  await Promise.allSettled([...updatedSongs].map(async (songId) => {
    try {
      const filter = { songId, sourceUnavailable: { $ne: true } };
      const [sungCount, latestClip] = await Promise.all([
        SongVideo.countDocuments(filter),
        SongVideo.findOne(filter).sort({ sungDate: -1 }).select('sungDate').lean(),
      ]);
      await SongDetail.findByIdAndUpdate(songId, {
        $set: { sungCount, ...(latestClip?.sungDate && { lastSungDate: toKstDateString(latestClip.sungDate) }) },
      });
    } catch (error) {
      console.error(`곡 통계 업데이트 오류 (${songId}):`, error);
    }
  }));

  // 부른 횟수·최근 부른 날은 노래책 목록 지문에 들어간다
  if (updatedSongs.size > 0) revalidateSongbook();

  return results;
}
