import SongVideo from './schemas/song-video.schema';
import ChzzkVideo from './schemas/chzzk-video.schema';
import SongDetail from '@/domains/catalog/song.schema';
import { parseVideoUrl } from '@/shared/utils/video-url';
import { toKstDateString } from '@/shared/utils/stream-date';
import { revalidateSongbook } from '@/domains/catalog/songbook.revalidate';
import type { ClipSource } from '@/types';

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
  const results = { success: 0, failed: 0, errors: [] as string[], duplicates: 0 };
  const failClip = (index: number, message: string) => {
    results.errors.push(`클립 ${index + 1}: ${message}`);
    results.failed++;
  };

  const startsByVideo = new Map<string, number[]>();
  const existingClips = await SongVideo.find({}, 'songId platform videoId startTime').lean();
  for (const clip of existingClips) {
    const key = `${clip.songId}-${clip.platform || 'youtube'}-${clip.videoId}`;
    const starts = startsByVideo.get(key) ?? [];
    starts.push(clip.startTime ?? 0);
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
      const clipKey = `${songId}-${video.platform}-${video.videoId}`;
      const existingStarts = startsByVideo.get(clipKey) ?? [];
      updatedSongs.add(songId);
      if (existingStarts.some((existing) => Math.abs(existing - start) <= 30)) {
        results.errors.push(`클립 ${index + 1}: 같은 시간대의 클립이 이미 있어요. (${song.artist} - ${song.title})`);
        results.duplicates++;
        continue;
      }

      let thumbnailUrl = video.thumbnailUrl;
      if (video.platform === 'chzzk' && video.videoNo) {
        const chzzkVideo = await ChzzkVideo.findOne({ videoNo: video.videoNo })
          .select('thumbnailImageUrl').lean<{ thumbnailImageUrl?: string }>();
        thumbnailUrl = chzzkVideo?.thumbnailImageUrl;
      }

      await SongVideo.create({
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
        startTime: start,
        endTime,
        addedBy: actor.userId,
        addedByName: actor.name,
        isVerified: Boolean(isVerified),
        ...(isVerified ? { verifiedBy: actor.userId, verifiedAt: new Date() } : {}),
        thumbnailUrl,
      });

      existingStarts.push(start);
      startsByVideo.set(clipKey, existingStarts);
      results.success++;
    } catch (error) {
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
