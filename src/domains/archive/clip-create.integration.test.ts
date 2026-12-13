import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  chzzkBroadcastDate, createClip, dateNeedle, getCreateContext, listRecentSources, resolveSource, startFromUrl, sungDateFor,
} from './clip-create.service';
import { NextRequest } from 'next/server';
import { POST as createBulkClips } from '@/app/api/admin/clips/bulk/route';
import { POST as createTimelineClips } from '@/app/api/admin/clip-workflow/create/route';
import { getVideoDetail, getSongWork } from './clip-workflow.service';
import SongVideo from './schemas/song-video.schema';
import { getPublicClip, listClips } from './clip.service';
import type { ClipActor } from './clip-edit.service';

vi.mock('next-auth/next', () => ({
  getServerSession: async () => ({
    user: { role: 'super_admin', userId: String(ids.user), displayName: '관리자' },
  }),
}));
vi.mock('@/lib/authOptions', () => ({ authOptions: {} }));

vi.mock('@/shared/db/mongodb', () => ({
  connectDB: async () => {
    const { default: connection } = await import('mongoose');
    return connection;
  },
}));

let server: MongoMemoryServer;
const oid = () => new mongoose.Types.ObjectId();
const ids = { song: oid(), other: oid(), user: oid() };
const fan: ClipActor = { userId: String(ids.user), channelId: 'fan', name: '팬', canManage: false };

async function seed() {
  const db = mongoose.connection.db!;
  await Promise.all(['songdetails', 'chzzkvideos', 'youtubevideos', 'songvideos', 'parsedtimelines']
    .map(name => db.collection(name).deleteMany({})));
  await db.collection('songdetails').insertMany([
    { _id: ids.song, title: 'When We Were Young', artist: 'Adele', titleAlias: '웬위워영', status: 'active', sungCount: 0 },
    { _id: ids.other, title: 'Hello', artist: 'Adele', status: 'active', sungCount: 0 },
  ]);
  // 12-01 16:40 KST에 시작해 12-02 02:32 KST에 끝난 방송 (publishDate = 끝난 시각)
  await db.collection('chzzkvideos').insertOne({
    videoNo: 100, videoTitle: '노래 방송', publishDate: '2026-12-01T17:32:33.000Z', duration: 35503, thumbnailImageUrl: 'thumb',
  });
  await db.collection('youtubevideos').insertOne({
    videoId: 'abcdefghijk', channelId: 'c', title: '[26.11.20] 노래 다시보기', publishedAt: new Date('2026-11-21T03:00:00Z'), thumbnailUrl: 'yt',
  });
  await db.collection('songvideos').insertMany([
    { _id: oid(), songId: String(ids.song), title: 'When We Were Young', artist: 'Adele', platform: 'chzzk', videoId: '100', videoUrl: 'https://chzzk.naver.com/video/100', sungDate: new Date('2026-12-01'), startTime: 1000, endTime: 1240, addedBy: oid(), addedByName: '다른 팬', isVerified: true, rangeVersion: 0, sourceVersion: 0 },
    ...[200, 210, 220].map((len, i) => ({ _id: oid(), songId: String(ids.song), title: 'When We Were Young', artist: 'Adele', platform: 'youtube', videoId: `v${i}`, videoUrl: `https://www.youtube.com/watch?v=v${i}xxxxxxxx`, sungDate: new Date('2025-01-01'), startTime: 0, endTime: len, addedBy: oid(), addedByName: 'x', isVerified: false, rangeVersion: 0, sourceVersion: 0 })),
  ]);
  await db.collection('parsedtimelines').insertMany([
    { id: 'a', platform: 'chzzk', videoId: '100', startTimeSeconds: 1010, artist: 'Adele', songTitle: 'When We Were Young', commentAuthor: '댓글1', matchedSong: { songId: String(ids.song) } },
    { id: 'b', platform: 'chzzk', videoId: '100', startTimeSeconds: 5000, endTimeSeconds: 5230, artist: '아델', songTitle: 'when we were young', commentAuthor: '댓글2' },
    { id: 'c', platform: 'chzzk', videoId: '100', startTimeSeconds: 5003, artist: 'Adele', songTitle: 'When We Were Young', commentAuthor: '댓글3' },
    { id: 'd', platform: 'chzzk', videoId: '100', startTimeSeconds: 7000, artist: 'Adele', songTitle: 'Hello', commentAuthor: '댓글4', matchedSong: { songId: String(ids.other) } },
  ]);
}

beforeAll(async () => {
  // 일회용 DB만 쓴다. 실제 데이터에는 닿지 않는다.
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri());
  await SongVideo.init();
}, 60_000);
afterAll(async () => {
  await mongoose.disconnect();
  await server?.stop();
});
beforeEach(seed);

describe('pure helpers', () => {
  it('dates a Chzzk replay by when the broadcast started', () => {
    expect(chzzkBroadcastDate('2026-12-01T17:32:33.000Z', 35503)).toBe('2026-12-01');
    expect(chzzkBroadcastDate('2026-12-01T17:32:33.000Z', 0)).toBe('2026-12-02');
    // 16:40 KST에 시작한 방송: 1시간 23분째는 그날, 8시간째(00:40)는 다음 날
    const started = { date: '2026-12-01', startedAt: '2026-12-01T07:40:00.000Z' };
    expect(sungDateFor(started, 5000)).toBe('2026-12-01');
    expect(sungDateFor(started, 8 * 3600)).toBe('2026-12-02');
    expect(sungDateFor({ date: '2026-11-20' }, 99999)).toBe('2026-11-20');
  });
  it('reads dates and start positions people type or paste', () => {
    expect(dateNeedle('26.11.20')).toBe('2026-11-20');
    expect(dateNeedle('11.2')).toBe('-11-02');
    expect(dateNeedle('11월 20일')).toBe('-11-20');
    expect(dateNeedle('노래')).toBeNull();
    expect(startFromUrl('https://youtu.be/abcdefghijk?t=1h2m3s')).toBe(3723);
    expect(startFromUrl('https://chzzk.naver.com/video/100?currentTime=95')).toBe(95);
    expect(startFromUrl('https://www.youtube.com/watch?v=abcdefghijk')).toBe(0);
  });
});

describe('choosing a broadcast', () => {
  it('lists recent broadcasts from both platforms and finds them by date', async () => {
    const all = await listRecentSources();
    expect(all.map((s) => [s.platform, s.date])).toEqual([['chzzk', '2026-12-01'], ['youtube', '2026-11-20']]);
    expect((await listRecentSources('11.20')).map((s) => s.videoId)).toEqual(['abcdefghijk']);
    expect((await listRecentSources('노래 방송')).map((s) => s.videoId)).toEqual(['100']);
  });
  it('resolves a pasted link to a stored broadcast with its start position', async () => {
    const r = await resolveSource('https://chzzk.naver.com/video/100?currentTime=4990');
    expect(r).toMatchObject({ startAt: 4990, source: { platform: 'chzzk', videoId: '100', title: '노래 방송', date: '2026-12-01', startedAt: '2026-12-01T07:40:50.000Z' } });
    await expect(resolveSource('https://example.com/x')).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});

describe('suggesting the range', () => {
  it('offers timeline lines for this song, marks ones already clipped and picks a default length', async () => {
    const ctx = await getCreateContext(String(ids.song), 'chzzk', '100');
    expect(ctx.existing).toHaveLength(1);
    expect(ctx.timeline.map((t) => [t.start, t.exact, t.clipped])).toEqual([[1010, true, true], [5000, false, false]]);
    expect(ctx.timeline[1].end).toBe(5230);
    // 곡 기본 길이가 없으면 이 곡 클립들의 중간값
    expect(ctx.defaultLength).toBe(220);
  });
});

describe('creating', () => {
  const input = { videoUrl: 'https://chzzk.naver.com/video/100?currentTime=5000', sungDate: '2026-12-01', startTime: 5000, endTime: 5230, description: ' 앵콜 ' };

  it('creates the clip for a signed-in fan and recounts the song', async () => {
    const clip = await createClip(String(ids.song), input, fan);
    expect(clip).toMatchObject({
      songId: String(ids.song), platform: 'chzzk', videoId: '100', videoUrl: 'https://chzzk.naver.com/video/100',
      titleAlias: '웬위워영', description: '앵콜', startTime: 5000, endTime: 5230, addedByName: '팬', isVerified: false, thumbnailUrl: 'thumb',
      source: { kind: 'songbook', commentAuthor: '댓글2', timelineItemId: 'b', timelinePlatform: 'chzzk' },
    });
    const song = await mongoose.connection.db!.collection('songdetails').findOne({ _id: ids.song });
    expect(song).toMatchObject({ sungCount: 5, lastSungDate: '2026-12-01' });
  });

  it('ignores a timeline line matched to another song and client-supplied attribution', async () => {
    const forged = { ...input, startTime: 7000, endTime: 7230, source: { kind: 'timeline', commentAuthor: '다른 댓글' } };
    const clip = await createClip(String(ids.song), forged, fan);
    expect(clip.source).toEqual({ kind: 'songbook' });
    expect(await getPublicClip(clip._id)).toMatchObject({ source: { kind: 'songbook' } });
  });

  it('refuses the same performance, a bad range and anonymous users', async () => {
    await expect(createClip(String(ids.song), { ...input, startTime: 1020, endTime: 1250 }, fan)).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(createClip(String(ids.song), { ...input, endTime: 4000 }, fan)).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(createClip(String(ids.song), { ...input, sungDate: '2099-01-01' }, fan)).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(createClip(String(ids.song), input, { ...fan, userId: undefined })).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

it('validates bulk sources per clip, saves the note and searches by author', async () => {
  const input = {
    songId: String(ids.song),
    videoUrl: 'https://chzzk.naver.com/video/100',
    sungDate: '2026-12-01',
    isVerified: true,
  };
  const source = { kind: 'timeline', commentAuthor: '@팬', timelineItemId: 'line', timelinePlatform: 'chzzk' };
  const request = new NextRequest('http://clip.test/api/admin/clips/bulk', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ clips: [
      { ...input, source, description: '앵콜\n어쿠스틱', startTime: 5000 },
      { ...input, source: { kind: 'legacy-parser' }, startTime: 6000 },
      { ...input, source: { kind: 'unknown' }, startTime: 7000 },
      { ...input, source: { ...source, timelinePlatform: 'unknown' }, startTime: 8000 },
      { ...input, startTime: 9000 },
    ] }),
  });
  const response = await createBulkClips(request, { params: Promise.resolve({}) });
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ results: { success: 3, failed: 2, duplicates: 0 } });

  const clips = mongoose.connection.db!.collection('songvideos');
  expect(await clips.findOne({ startTime: 5000 })).toMatchObject({
    source, description: '앵콜\n어쿠스틱', verifiedBy: ids.user,
  });
  const parserClip = await clips.findOne({ startTime: 6000 });
  expect(parserClip?.source).toEqual({ kind: 'legacy-parser' });
  expect(parserClip).not.toHaveProperty('description');
  expect(await clips.findOne({ startTime: 9000 })).not.toHaveProperty('description');
  expect(await clips.countDocuments({ startTime: { $in: [7000, 8000] } })).toBe(0);

  const found = await listClips({ page: 1, limit: 10, search: '@팬' });
  expect(found.clips).toHaveLength(1);
  expect(found.clips[0].source).toEqual(source);
});

async function submitTimelineClips(itemIds: string[]) {
  const request = new NextRequest('http://clip.test/api/admin/clip-workflow/create', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ itemIds, scope: { kind: 'video', platform: 'chzzk', videoId: '100', date: '2026-12-01' } }),
  });
  const response = await createTimelineClips(request, { params: Promise.resolve({}) });
  expect(response.status).toBe(200);
  return (await response.json()).data;
}

it('creates one timeline, then skips it in bulk even after its saved time changes', async () => {
  const db = mongoose.connection.db!;
  const timelines = db.collection('parsedtimelines');
  await timelines.updateMany({}, { $set: { videoUrl: 'https://chzzk.naver.com/video/100' } });
  await timelines.updateMany({ id: { $in: ['b', 'c'] } }, { $set: { 'matchedSong.songId': String(ids.song) } });
  await timelines.updateOne({ id: 'b' }, { $set: { startTimeSeconds: 5001.4, endTimeSeconds: 5234.6, isTimeVerified: true } });
  await timelines.updateOne({ id: 'd' }, { $set: { isExcluded: true } });

  const first = await submitTimelineClips(['b']);
  expect(first).toMatchObject({ success: 1, failed: 0, created: [{ timelineItemId: 'b', startTime: 5001 }] });
  await timelines.updateOne({ id: 'b' }, { $set: { startTimeSeconds: 5500, isTimeVerified: false } });
  await expect(submitTimelineClips(['a', 'b', 'c', 'd'])).resolves.toMatchObject({
    success: 1, duplicates: 2, failed: 1, created: [{ timelineItemId: 'c', startTime: 5003 }],
  });
  const clip = await db.collection('songvideos').findOne({ 'source.timelineItemId': 'b' });
  expect(clip).toMatchObject({ startTime: 5001, endTime: 5235, isVerified: true });
  expect(await db.collection('songvideos').countDocuments({ 'source.timelineItemId': 'b' })).toBe(1);
  const linked = { id: String(clip?._id), timelineItemId: 'b', startTime: 5001 };
  expect((await getVideoDetail('chzzk', '100')).existingClips).toContainEqual(expect.objectContaining(linked));
  expect((await getSongWork(String(ids.song))).clips).toContainEqual(expect.objectContaining(linked));
  expect((await listClips({ page: 1, limit: 10, clipId: linked.id })).clips).toHaveLength(1);
});

it('stores only one clip when two workflow requests create the same timeline concurrently', async () => {
  const db = mongoose.connection.db!;
  await db.collection('parsedtimelines').updateOne({ id: 'd' }, { $set: { videoUrl: 'https://chzzk.naver.com/video/100' } });
  const results = await Promise.all([submitTimelineClips(['d']), submitTimelineClips(['d'])]);
  expect(results.map(result => result.success).sort()).toEqual([0, 1]);
  expect(results.map(result => result.duplicates).sort()).toEqual([0, 1]);
  expect(await db.collection('songvideos').countDocuments({ 'source.timelineItemId': 'd' })).toBe(1);
});
