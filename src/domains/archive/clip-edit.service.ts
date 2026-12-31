import mongoose from 'mongoose';
import SongVideo from './schemas/song-video.schema';
import ParsedTimeline from './schemas/parsed-timeline.schema';
import ClipReport from './schemas/clip-report.schema';
import ChzzkVideo from './schemas/chzzk-video.schema';
import SongDetail from '@/domains/catalog/song.schema';
import ClipPlaylist from '@/domains/engagement/clip-playlist.schema';
import { applySourceStatus } from './clip-source.service';
import { recalculateSongStats } from '@/domains/operations/recalc.service';
import { logMaintenance } from '@/domains/operations/maintenance-log.service';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/shared/api/errors';
import { canManageClips } from '@/lib/permissions';
import type { ClipSourceFields } from '@/shared/utils/clip-source.mjs';
import { clipSourceMigration } from './clip-source-migration.mjs';
import { parseVideoUrl } from '@/shared/utils/video-url';
import { matchSongs, type MatchableSong } from '@/shared/utils/song-match';

/**
 * 클립 편집 — 수정·삭제·다른 곡으로 옮기기·원본 재생 불가 처리.
 * 권한(등록자 또는 클립 관리자)과 부수효과(곡 통계, 클립 만들기 타임라인 매칭,
 * 신고 정리, 작업 기록)를 한 곳에서 처리해 노래책과 관리자 화면이 같은 규칙을 쓴다.
 */

export interface ClipActor {
  userId?: string;
  channelId?: string;
  name: string;
  canManage: boolean;
}

type SessionUser = { userId?: string; channelId?: string; channelName?: string; displayName?: string; name?: string | null; role?: string; adminScopes?: readonly string[] };

export function actorFrom(user: SessionUser | undefined | null): ClipActor {
  return {
    userId: user?.userId,
    channelId: user?.channelId,
    name: user?.displayName || user?.channelName || user?.name || '알 수 없음',
    canManage: canManageClips(user as Parameters<typeof canManageClips>[0]),
  };
}

interface ClipDoc extends ClipSourceFields {
  _id: mongoose.Types.ObjectId;
  songId: string;
  title: string;
  artist: string;
  platform?: 'youtube' | 'chzzk' | null;
  videoId: string;
  videoUrl: string;
  startTime?: number;
  endTime?: number | null;
  addedBy?: unknown;
  addedByName?: string;
  likeCount?: number;
  isVerified?: boolean;
  sourceUnavailable?: boolean;
}

/** 타임라인 항목과 클립을 같은 공연으로 보는 시작 시각 차이(클립 만들기와 같은 기준) */
const SAME_PERFORMANCE_SECONDS = 30;

const isId = (id: string) => mongoose.Types.ObjectId.isValid(id);
const platformOf = (clip: { platform?: string | null }) => (clip.platform === 'chzzk' ? 'chzzk' : 'youtube');
/** 옛 데이터는 platform이 비어 있으면 유튜브다 */
const platformFilter = (platform: 'youtube' | 'chzzk') => (platform === 'youtube' ? { $in: ['youtube', null] } : 'chzzk');

export function isClipOwner(clip: { addedBy?: unknown }, actor: ClipActor): boolean {
  const by = clip.addedBy == null ? '' : String(clip.addedBy);
  return !!by && (by === actor.userId || by === actor.channelId);
}

function assertCanEdit(clip: ClipDoc, actor: ClipActor) {
  if (!actor.canManage && !isClipOwner(clip, actor)) throw new ForbiddenError('이 클립을 수정할 권한이 없습니다.');
}

function assertManager(actor: ClipActor) {
  if (!actor.canManage) throw new ForbiddenError('클립 관리 권한이 필요합니다.');
}

async function loadClip(clipId: string): Promise<ClipDoc> {
  if (!isId(clipId)) throw new NotFoundError('클립을 찾을 수 없습니다.');
  const clip = await SongVideo.findById(clipId).lean<ClipDoc>();
  if (!clip) throw new NotFoundError('클립을 찾을 수 없습니다.');
  return clip;
}

async function recalcSongs(songIds: Iterable<string>) {
  await Promise.all([...new Set(songIds)].filter(Boolean).map((id) => recalculateSongStats(id).catch(() => undefined)));
}

// ── 옮길 곡 ────────────────────────────────────────────────────────

export interface MoveTarget {
  id: string;
  title: string;
  artist: string;
  titleAlias?: string;
  artistAlias?: string;
  sungCount: number;
  lastSungDate: string | null;
}

const TARGET_FIELDS = 'title artist titleAlias artistAlias searchTags sungCount lastSungDate';

type SongLean = {
  _id: mongoose.Types.ObjectId; title: string; artist: string; titleAlias?: string; artistAlias?: string;
  searchTags?: string[]; sungCount?: number; lastSungDate?: string | null;
};

const toTarget = (s: SongLean): MoveTarget => ({
  id: String(s._id),
  title: s.title,
  artist: s.artist,
  ...(s.titleAlias ? { titleAlias: s.titleAlias } : {}),
  ...(s.artistAlias ? { artistAlias: s.artistAlias } : {}),
  sungCount: s.sungCount ?? 0,
  lastSungDate: s.lastSungDate ?? null,
});

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 곡 검색 — 단어마다 제목·가수·별칭·태그 중 하나에 들어 있어야 한다 */
export async function searchMoveTargets(q: string, limit = 20): Promise<MoveTarget[]> {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (words.length === 0) return [];
  const fields = ['title', 'artist', 'titleAlias', 'artistAlias', 'searchTags'];
  const songs = await SongDetail.find({
    status: { $ne: 'deleted' },
    $and: words.map((w) => ({ $or: fields.map((f) => ({ [f]: { $regex: escapeRegex(w), $options: 'i' } })) })),
  }).select(TARGET_FIELDS).limit(80).lean<SongLean[]>();
  const needle = q.trim().toLowerCase();
  const rank = (s: SongLean) => {
    const names = [s.title, s.titleAlias].filter(Boolean).map((v) => v!.toLowerCase());
    if (names.some((n) => n === needle)) return 0;
    if (names.some((n) => n.startsWith(needle))) return 1;
    return 2;
  };
  return songs
    .sort((a, b) => rank(a) - rank(b) || (b.sungCount ?? 0) - (a.sungCount ?? 0))
    .slice(0, limit)
    .map(toTarget);
}

export interface MoveSuggestion extends MoveTarget {
  reason: 'timeline' | 'artist';
}

export interface MoveConflict {
  id: string;
  startTime: number;
  endTime: number | null;
  addedByName: string;
  isVerified: boolean;
}

export interface MovePreview {
  clip: { id: string; songId: string; title: string; artist: string; startTime: number; endTime: number | null };
  /** 클립 만들기에서 만든 클립이면 원래 댓글에 적힌 곡 */
  timelineHint: { artist: string; songTitle: string } | null;
  /** 댓글 타임라인도 지금 곡을 가리키면 true — 이때는 타임라인 추천을 내지 않는다 */
  timelineAgrees: boolean;
  suggestions: MoveSuggestion[];
  impact: { likes: number; playlists: number };
  target: (MoveTarget & { conflicts: MoveConflict[] }) | null;
}

const overlaps = (a: { startTime?: number; endTime?: number | null }, b: { startTime?: number; endTime?: number | null }) => {
  const s1 = a.startTime ?? 0, s2 = b.startTime ?? 0;
  const e1 = a.endTime ?? s1 + 1, e2 = b.endTime ?? s2 + 1;
  return Math.abs(s1 - s2) <= SAME_PERFORMANCE_SECONDS || Math.max(s1, s2) < Math.min(e1, e2);
};

/** 옮기기 창에 필요한 정보: 추천 곡, 따라가는 데이터, (곡을 골랐다면) 겹치는 클립 */
export async function getMovePreview(clipId: string, actor: ClipActor, targetSongId?: string): Promise<MovePreview> {
  const clip = await loadClip(clipId);
  assertCanEdit(clip, actor);
  const platform = platformOf(clip);
  const start = clip.startTime ?? 0;

  const [timeline, playlists, sameArtist] = await Promise.all([
    ParsedTimeline.findOne({
      platform: platformFilter(platform), videoId: clip.videoId,
      startTimeSeconds: { $gte: start - SAME_PERFORMANCE_SECONDS, $lte: start + SAME_PERFORMANCE_SECONDS },
    }).select('artist songTitle').lean<{ artist?: string; songTitle?: string } | null>(),
    ClipPlaylist.countDocuments({ 'clips.clipId': clip._id }),
    SongDetail.find({
      status: { $ne: 'deleted' }, _id: { $ne: clip.songId },
      $or: [{ artist: clip.artist }, { artistAlias: clip.artist }],
    }).select(TARGET_FIELDS).sort({ sungCount: -1 }).limit(6).lean<SongLean[]>(),
  ]);

  const suggestions: MoveSuggestion[] = [];
  const timelineHint = timeline?.songTitle ? { artist: timeline.artist || '', songTitle: timeline.songTitle } : null;
  let timelineAgrees = false;
  if (timelineHint) {
    const all = await SongDetail.find({ status: { $ne: 'deleted' } }).select(TARGET_FIELDS).lean<SongLean[]>();
    const matchable: MatchableSong[] = all.map((s) => ({ id: String(s._id), title: s.title, artist: s.artist, titleAlias: s.titleAlias, artistAlias: s.artistAlias, searchTags: s.searchTags }));
    const byId = new Map(all.map((s) => [String(s._id), s]));
    const matches = matchSongs(timelineHint.artist, timelineHint.songTitle, matchable, { minConfidence: 0.5, limit: 3 });
    // 타임라인이 가장 닮은 곡이 지금 곡이면 다른 곡을 '타임라인 추천'으로 내밀지 않는다
    timelineAgrees = matches[0]?.songId === clip.songId;
    if (!timelineAgrees) {
      for (const m of matches) {
        const song = byId.get(m.songId);
        if (song && m.songId !== clip.songId) suggestions.push({ ...toTarget(song), reason: 'timeline' });
      }
    }
  }
  for (const s of sameArtist) {
    if (!suggestions.some((x) => x.id === String(s._id))) suggestions.push({ ...toTarget(s), reason: 'artist' });
  }

  let target: MovePreview['target'] = null;
  if (targetSongId) {
    if (!isId(targetSongId)) throw new NotFoundError('옮길 곡을 찾을 수 없습니다.');
    const song = await SongDetail.findOne({ _id: targetSongId, status: { $ne: 'deleted' } }).select(TARGET_FIELDS).lean<SongLean | null>();
    if (!song) throw new NotFoundError('옮길 곡을 찾을 수 없습니다.');
    const sameVideo = await SongVideo.find({
      songId: targetSongId, videoId: clip.videoId, platform: platformFilter(platform), _id: { $ne: clip._id },
    }).select('startTime endTime addedByName isVerified').lean<ClipDoc[]>();
    target = {
      ...toTarget(song),
      conflicts: sameVideo.filter((c) => overlaps(c, clip)).map((c) => ({
        id: String(c._id), startTime: c.startTime ?? 0, endTime: c.endTime ?? null,
        addedByName: c.addedByName || '', isVerified: !!c.isVerified,
      })),
    };
  }

  return {
    clip: { id: String(clip._id), songId: clip.songId, title: clip.title, artist: clip.artist, startTime: start, endTime: clip.endTime ?? null },
    timelineHint,
    timelineAgrees,
    suggestions: suggestions.slice(0, 8),
    impact: { likes: clip.likeCount ?? 0, playlists },
    target,
  };
}

// ── 옮기기 ────────────────────────────────────────────────────────

export interface MoveResult {
  moved: number;
  target: MoveTarget;
  /** 되돌리기용: 옮기기 전 곡 (여러 곡에서 옮겼으면 여러 개) */
  from: { songId: string; title: string; clipIds: string[] }[];
}

/**
 * 클립을 다른 곡으로 옮긴다. 클립 ID가 그대로라 좋아요·플레이리스트·메모·구간 제안이 따라간다.
 * 등록자는 자기 클립 하나를, 관리자는 여러 개를 한 번에 옮길 수 있다.
 */
export async function moveClips(
  clipIds: string[],
  targetSongId: string,
  actor: ClipActor,
  { reportId }: { reportId?: string } = {},
): Promise<MoveResult> {
  const ids = [...new Set(clipIds)];
  if (ids.length === 0) throw new ValidationError('옮길 클립을 골라 주세요.');
  if (ids.length > 1) assertManager(actor);
  if (!ids.every(isId)) throw new NotFoundError('클립을 찾을 수 없습니다.');
  if (!isId(targetSongId)) throw new NotFoundError('옮길 곡을 찾을 수 없습니다.');

  const song = await SongDetail.findOne({ _id: targetSongId, status: { $ne: 'deleted' } }).select(TARGET_FIELDS).lean<SongLean | null>();
  if (!song) throw new NotFoundError('옮길 곡을 찾을 수 없습니다.');
  const clips = await SongVideo.find({ _id: { $in: ids } }).lean<ClipDoc[]>();
  if (clips.length !== ids.length) throw new NotFoundError('클립을 찾을 수 없습니다.');
  clips.forEach((c) => assertCanEdit(c, actor));

  const moving = clips.filter((c) => c.songId !== targetSongId);
  if (moving.length === 0) return { moved: 0, target: toTarget(song), from: [] };
  const movingIds = moving.map((c) => c._id);

  const set: Record<string, unknown> = { songId: targetSongId, title: song.title, artist: song.artist };
  const unset: Record<string, ''> = {};
  if (song.titleAlias) set.titleAlias = song.titleAlias; else unset.titleAlias = '';
  if (song.artistAlias) set.artistAlias = song.artistAlias; else unset.artistAlias = '';
  // updateMany는 구간 버전 훅을 거치지 않는다 — 구간·검증은 그대로 두는 게 맞다(같은 공연이므로)
  await SongVideo.updateMany({ _id: { $in: movingIds } }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });

  // 클립 만들기의 타임라인 매칭도 함께 옮겨, 그 화면에서 '클립됨'이 유지되게 한다
  const now = new Date();
  await ParsedTimeline.bulkWrite(moving.map((c) => ({
    updateMany: {
      filter: {
        platform: platformFilter(platformOf(c)), videoId: c.videoId, 'matchedSong.songId': c.songId,
        startTimeSeconds: { $gte: (c.startTime ?? 0) - SAME_PERFORMANCE_SECONDS, $lte: (c.startTime ?? 0) + SAME_PERFORMANCE_SECONDS },
      },
      update: { $set: { matchedSong: { songId: targetSongId, title: song.title, artist: song.artist, confidence: 1 }, updatedAt: now } },
    },
  })), { ordered: false });

  // 곡 정보 오류 신고는 옮기면서 해결된 것으로 본다
  const reportFilter: Record<string, unknown>[] = [{ reason: 'wrong_song' }];
  if (reportId && isId(reportId)) reportFilter.push({ _id: new mongoose.Types.ObjectId(reportId) });
  await ClipReport.updateMany(
    { clipId: { $in: movingIds }, status: 'pending', $or: reportFilter },
    { $set: { status: 'resolved', resolvedAt: now, ...(actor.userId && isId(actor.userId) ? { resolvedBy: new mongoose.Types.ObjectId(actor.userId) } : {}) } },
  );

  const fromSongs = new Map<string, { songId: string; title: string; clipIds: string[] }>();
  for (const c of moving) {
    const entry = fromSongs.get(c.songId) ?? { songId: c.songId, title: c.title, clipIds: [] };
    entry.clipIds.push(String(c._id));
    fromSongs.set(c.songId, entry);
  }
  await recalcSongs([targetSongId, ...fromSongs.keys()]);
  const from = [...fromSongs.values()];
  await logMaintenance(
    'clip-move', moving.length > 1 ? `클립 ${moving.length}개 다른 곡으로 옮김` : '클립 다른 곡으로 옮김', actor.name,
    `${from.map((f) => f.title).join(', ')} → ${song.title}`,
  );
  const fresh = await SongDetail.findById(targetSongId).select(TARGET_FIELDS).lean<SongLean | null>();
  return { moved: moving.length, target: toTarget(fresh ?? song), from };
}

// ── 원본 재생 불가 ─────────────────────────────────────────────────

export interface SourcePreview {
  platform: 'youtube' | 'chzzk';
  videoId: string;
  unavailable: boolean;
  /** 같은 영상에서 만든 클립 수(이 클립 포함, 현재 상태가 같은 것만) */
  sameVideoClips: number;
}

export async function getSourcePreview(clipId: string, actor: ClipActor): Promise<SourcePreview> {
  assertManager(actor);
  const clip = await loadClip(clipId);
  const platform = platformOf(clip);
  const unavailable = clip.sourceUnavailable === true;
  const sameVideoClips = await SongVideo.countDocuments({
    videoId: clip.videoId, platform: platformFilter(platform),
    sourceUnavailable: unavailable ? true : { $ne: true },
  });
  return { platform, videoId: clip.videoId, unavailable, sameVideoClips };
}

/**
 * 원본 재생 불가 표시/해제. 'video'는 같은 영상의 클립 전부(원본 점검과 같은 처리),
 * 'clip'은 이 클립만. 표시하면 노래책에서 숨겨지고 부른 횟수에서 빠진다.
 */
export async function setClipSourceUnavailable(
  clipId: string,
  unavailable: boolean,
  scope: 'clip' | 'video',
  actor: ClipActor,
): Promise<{ modified: number }> {
  assertManager(actor);
  const clip = await loadClip(clipId);
  const platform = platformOf(clip);
  let modified: number;
  let affectedIds: mongoose.Types.ObjectId[];
  if (scope === 'video') {
    affectedIds = (await SongVideo.find({ videoId: clip.videoId, platform: platformFilter(platform) }).select('_id').lean())
      .map((c) => c._id as mongoose.Types.ObjectId);
    modified = await applySourceStatus([{ platform, videoId: clip.videoId }], unavailable);
  } else {
    affectedIds = [clip._id];
    const r = await SongVideo.collection.updateOne(
      { _id: clip._id },
      { $set: { sourceUnavailable: unavailable, sourceCheckedAt: new Date() } },
    );
    modified = r.modifiedCount;
    await recalcSongs([clip.songId]);
  }
  if (unavailable) {
    await ClipReport.updateMany(
      { clipId: { $in: affectedIds }, status: 'pending', reason: 'broken' },
      { $set: { status: 'resolved', resolvedAt: new Date() } },
    );
  }
  await logMaintenance(
    unavailable ? 'clip-unavailable' : 'clip-restore',
    `${unavailable ? '재생 불가로 숨김' : '재생 불가 해제'} (${scope === 'video' ? '같은 영상 전체' : '클립 하나'})`,
    actor.name, `${clip.title} · ${platform} ${clip.videoId} · ${modified}개`,
  );
  return { modified };
}

// ── 수정·삭제 ─────────────────────────────────────────────────────

export interface ClipPatch {
  expectedUpdatedAt?: string;
  videoUrl?: string;
  /** YYYY-MM-DD */
  sungDate?: string;
  description?: string;
  startTime?: number;
  endTime?: number | null;
  isVerified?: boolean;
}

export async function updateClip(clipId: string, patch: ClipPatch, actor: ClipActor) {
  const clip = await loadClip(clipId);
  assertCanEdit(clip, actor);
  const set: Record<string, unknown> = {};

  if (patch.videoUrl !== undefined && patch.videoUrl !== clip.videoUrl) {
    if (!actor.canManage) throw new ForbiddenError('영상 주소는 관리자만 바꿀 수 있어요.');
    const parsed = parseVideoUrl(patch.videoUrl);
    if (!parsed) throw new ValidationError('올바른 유튜브 또는 치지직 다시보기 주소를 입력해 주세요.');
    set.videoUrl = patch.videoUrl;
    set.platform = parsed.platform;
    set.videoId = parsed.videoId;
    if (parsed.thumbnailUrl) set.thumbnailUrl = parsed.thumbnailUrl;
    else if (parsed.platform === 'chzzk' && parsed.videoNo) {
      const chzzk = await ChzzkVideo.findOne({ videoNo: parsed.videoNo }).select('thumbnailImageUrl').lean<{ thumbnailImageUrl?: string } | null>();
      if (chzzk?.thumbnailImageUrl) set.thumbnailUrl = chzzk.thumbnailImageUrl;
    }
  }
  if (patch.sungDate !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(patch.sungDate)) throw new ValidationError('부른 날짜 형식이 올바르지 않아요.');
    set.sungDate = new Date(patch.sungDate);
  }
  if (patch.description !== undefined) set.description = patch.description;
  if (patch.startTime !== undefined) set.startTime = patch.startTime;
  if (patch.endTime !== undefined) set.endTime = patch.endTime;
  const start = patch.startTime ?? clip.startTime ?? 0;
  const end = patch.endTime !== undefined ? patch.endTime : clip.endTime ?? null;
  if (start < 0) throw new ValidationError('시작 시간은 0초 이상이어야 해요.');
  if (end != null && end <= start) throw new ValidationError('끝나는 시간은 시작 시간보다 뒤여야 해요.');
  if (patch.isVerified !== undefined) {
    if (!actor.canManage) throw new ForbiddenError('검증 표시는 관리자만 바꿀 수 있어요.');
    set.isVerified = patch.isVerified;
    set.verifiedBy = patch.isVerified ? actor.userId ?? null : null;
    set.verifiedAt = patch.isVerified ? new Date() : null;
  }
  if (Object.keys(set).length === 0) return { ...clip, _id: String(clip._id) };

  const migration = clipSourceMigration(clip);
  if (migration) {
    set.source = migration.source;
    set.description = patch.description ?? migration.description;
  }

  // 이전 설명과 출처를 함께 갱신한다. 이 사이에 다른 편집이나 마이그레이션이 끝났으면 덮어쓰지 않는다.
  const filter = { _id: clip._id, ...(patch.expectedUpdatedAt && { updatedAt: new Date(patch.expectedUpdatedAt) }), ...(migration && { source: null, description: clip.description }) };
  const updated = await SongVideo.findOneAndUpdate(filter, { $set: set }, { new: true, runValidators: true }).lean();
  if (!updated && (migration || patch.expectedUpdatedAt)) throw new ConflictError('다른 곳에서 먼저 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요.');
  if (!updated) throw new NotFoundError('다른 곳에서 먼저 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요.');
  if (patch.sungDate !== undefined) await recalcSongs([clip.songId]);
  return { ...updated, _id: String(updated._id) };
}

export async function deleteClip(clipId: string, actor: ClipActor): Promise<{ songId: string }> {
  const clip = await loadClip(clipId);
  assertCanEdit(clip, actor);
  await SongVideo.deleteOne({ _id: clip._id });
  // 한국 날짜 기준으로 다시 계산(숨김 클립 제외 규칙도 함께)
  await recalcSongs([clip.songId]);
  return { songId: clip.songId };
}
