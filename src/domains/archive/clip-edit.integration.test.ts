import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  getMovePreview, moveClips, setClipSourceUnavailable, updateClip, searchMoveTargets, type ClipActor,
} from './clip-edit.service';

vi.mock('@/shared/db/mongodb', () => ({
  connectDB: async () => {
    const { default: connection } = await import('mongoose');
    return connection;
  },
}));

let server: MongoMemoryServer;
const oid = () => new mongoose.Types.ObjectId();
const ids = { wrong: oid(), right: oid(), other: oid(), c1: oid(), c2: oid(), c3: oid(), owner: oid(), stranger: oid(), report: oid(), broken: oid() };
const owner: ClipActor = { userId: String(ids.owner), channelId: 'owner-ch', name: '등록자', canManage: false };
const stranger: ClipActor = { userId: String(ids.stranger), channelId: 'x', name: '남', canManage: false };
const manager: ClipActor = { userId: String(oid()), channelId: 'm', name: '관리자', canManage: true };
// 치지직 클립은 KST 자정(= 전날 15:00Z)으로 저장된다
const kst = (day: string) => new Date(new Date(`${day}T00:00:00+09:00`).getTime());

async function seed() {
  const db = mongoose.connection.db!;
  await db.dropDatabase();
  await db.collection('songdetails').insertMany([
    { _id: ids.wrong, title: 'Wrong Song', artist: 'Singer', status: 'active', sungCount: 2, lastSungDate: '2026-11-12' },
    { _id: ids.right, title: 'Right Song', artist: 'Band', titleAlias: '맞는 곡', status: 'active', sungCount: 1, lastSungDate: '2026-11-12' },
    { _id: ids.other, title: 'Other Song', artist: 'Singer', status: 'active', sungCount: 0 },
  ]);
  const clip = (id: mongoose.Types.ObjectId, songId: mongoose.Types.ObjectId, title: string, start: number, day: string, addedBy: mongoose.Types.ObjectId, extra = {}) => ({
    _id: id, songId: String(songId), title, artist: title === 'Right Song' ? 'Band' : 'Singer', platform: 'chzzk', videoId: '100',
    videoUrl: 'https://chzzk.naver.com/video/100', sungDate: kst(day), startTime: start, endTime: start + 200,
    addedBy, addedByName: 'n', isVerified: false, likeCount: 0, sourceVersion: 0, rangeVersion: 0, ...extra,
  });
  await db.collection('songvideos').insertMany([
    clip(ids.c1, ids.wrong, 'Wrong Song', 600, '2026-11-12', ids.owner, { likeCount: 3, isVerified: true }),
    clip(ids.c2, ids.wrong, 'Wrong Song', 2000, '2026-11-01', ids.stranger),
    clip(ids.c3, ids.right, 'Right Song', 610, '2026-11-12', ids.stranger),
  ]);
  await db.collection('parsedtimelines').insertOne({
    id: 't1', platform: 'chzzk', videoId: '100', startTimeSeconds: 605, artist: 'Band', songTitle: 'Right Song',
    matchedSong: { songId: String(ids.wrong), title: 'Wrong Song', artist: 'Singer', confidence: 1 },
  });
  await db.collection('clipreports').insertMany([
    { _id: ids.report, clipId: ids.c1, reason: 'wrong_song', status: 'pending', createdAt: new Date() },
    { _id: ids.broken, clipId: ids.c2, reason: 'broken', status: 'pending', createdAt: new Date() },
  ]);
  await db.collection('clipplaylists').insertOne({ name: 'p', clips: [{ clipId: ids.c1, order: 0 }] });
}

const song = (id: mongoose.Types.ObjectId) => mongoose.connection.db!.collection('songdetails').findOne({ _id: id });
const clipDoc = (id: mongoose.Types.ObjectId) => mongoose.connection.db!.collection('songvideos').findOne({ _id: id });

beforeAll(async () => {
  // 일회용 DB만 쓴다. 실제 데이터에는 닿지 않는다.
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri());
}, 60_000);
afterAll(async () => {
  await mongoose.disconnect();
  await server?.stop();
});
beforeEach(seed);

describe('clip move', () => {
  it('suggests the song written in the timeline comment and finds overlapping clips', async () => {
    const preview = await getMovePreview(String(ids.c1), owner);
    expect(preview.timelineHint).toEqual({ artist: 'Band', songTitle: 'Right Song' });
    expect(preview.suggestions[0]).toMatchObject({ id: String(ids.right), reason: 'timeline' });
    expect(preview.suggestions.some((s) => s.id === String(ids.other) && s.reason === 'artist')).toBe(true);
    expect(preview.impact).toEqual({ likes: 3, playlists: 1 });
    expect(preview.timelineAgrees).toBe(false);
    // 타임라인이 지금 곡과 같으면 타임라인 추천을 내지 않는다
    const agreeing = await getMovePreview(String(ids.c3), manager);
    expect(agreeing.timelineAgrees).toBe(true);
    expect(agreeing.suggestions.some((s) => s.reason === 'timeline')).toBe(false);
    const withTarget = await getMovePreview(String(ids.c1), owner, String(ids.right));
    expect(withTarget.target?.conflicts.map((c) => c.id)).toEqual([String(ids.c3)]);
  });

  it('lets only the uploader or a manager move a clip, and only managers move several', async () => {
    await expect(getMovePreview(String(ids.c1), stranger)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(moveClips([String(ids.c1)], String(ids.right), stranger)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(moveClips([String(ids.c1), String(ids.c2)], String(ids.right), owner)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('moves the clip with its timeline match, closes the report and recounts both songs in KST', async () => {
    const result = await moveClips([String(ids.c1)], String(ids.right), owner);
    expect(result.moved).toBe(1);
    expect(result.from).toEqual([{ songId: String(ids.wrong), title: 'Wrong Song', clipIds: [String(ids.c1)] }]);
    expect(await clipDoc(ids.c1)).toMatchObject({ songId: String(ids.right), title: 'Right Song', artist: 'Band', titleAlias: '맞는 곡', isVerified: true, likeCount: 3 });
    const timeline = await mongoose.connection.db!.collection('parsedtimelines').findOne({ id: 't1' });
    expect(timeline?.matchedSong.songId).toBe(String(ids.right));
    expect((await mongoose.connection.db!.collection('clipreports').findOne({ _id: ids.report }))?.status).toBe('resolved');
    expect(await song(ids.wrong)).toMatchObject({ sungCount: 1, lastSungDate: '2026-11-01' });
    expect(await song(ids.right)).toMatchObject({ sungCount: 2, lastSungDate: '2026-11-12' });
    // 되돌리기 = 원래 곡으로 다시 옮기기
    await moveClips(result.from[0].clipIds, result.from[0].songId, owner);
    expect(await clipDoc(ids.c1)).toMatchObject({ songId: String(ids.wrong), title: 'Wrong Song' });
    expect((await clipDoc(ids.c1))?.titleAlias).toBeUndefined();
    expect(await song(ids.wrong)).toMatchObject({ sungCount: 2, lastSungDate: '2026-11-12' });
  });

  it('searches songs by every word across title, artist and alias', async () => {
    expect((await searchMoveTargets('맞는')).map((s) => s.id)).toEqual([String(ids.right)]);
    expect((await searchMoveTargets('singer other')).map((s) => s.id)).toEqual([String(ids.other)]);
  });
});

describe('unplayable source', () => {
  it('is for managers only', async () => {
    await expect(setClipSourceUnavailable(String(ids.c1), true, 'clip', owner)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('hides every clip of the broadcast, resolves broken reports and recounts', async () => {
    const { modified } = await setClipSourceUnavailable(String(ids.c1), true, 'video', manager);
    expect(modified).toBe(3);
    expect((await clipDoc(ids.c3))?.sourceUnavailable).toBe(true);
    expect((await mongoose.connection.db!.collection('clipreports').findOne({ _id: ids.broken }))?.status).toBe('resolved');
    expect(await song(ids.wrong)).toMatchObject({ sungCount: 0, lastSungDate: null });
    await setClipSourceUnavailable(String(ids.c1), false, 'clip', manager);
    expect((await clipDoc(ids.c1))?.sourceUnavailable).toBe(false);
    expect((await clipDoc(ids.c2))?.sourceUnavailable).toBe(true);
    expect(await song(ids.wrong)).toMatchObject({ sungCount: 1, lastSungDate: '2026-11-12' });
  });
});

describe('clip update', () => {
  it('moves legacy attribution out of the stored note and keeps it on later edits', async () => {
    const clips = mongoose.connection.db!.collection('songvideos');
    await clips.updateOne({ _id: ids.c1 }, { $set: { description: '@팬님의 댓글로부터 생성되었습니다\n앵콜' } });
    const source = { kind: 'timeline', commentAuthor: '@팬' };
    await updateClip(String(ids.c1), { startTime: 605 }, owner);
    expect(await clipDoc(ids.c1)).toMatchObject({ description: '앵콜', source });

    await updateClip(String(ids.c1), { description: '생일 방송\n앵콜' }, owner);
    expect(await clipDoc(ids.c1)).toMatchObject({ description: '생일 방송\n앵콜', source });

    await updateClip(String(ids.c1), { description: '' }, owner);
    expect(await clipDoc(ids.c1)).toMatchObject({ description: '', source });
  });

  it('keeps the video address for managers and checks the range', async () => {
    await expect(updateClip(String(ids.c1), { videoUrl: 'https://www.youtube.com/watch?v=abcdefghijk' }, owner)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(updateClip(String(ids.c1), { startTime: 900 }, owner)).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(updateClip(String(ids.c1), { isVerified: true }, owner)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('recounts the song after a date change and drops verification when an uploader moves the range', async () => {
    const updated = await updateClip(String(ids.c1), { sungDate: '2026-10-01', startTime: 610 }, owner);
    expect(updated).toMatchObject({ startTime: 610, isVerified: false });
    expect(await song(ids.wrong)).toMatchObject({ sungCount: 2, lastSungDate: '2026-11-01' });
    const kept = await updateClip(String(ids.c1), { startTime: 620, isVerified: true }, manager);
    expect(kept).toMatchObject({ startTime: 620, isVerified: true });
  });
});
