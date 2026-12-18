import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import SongDetail from '@/domains/catalog/song.schema';
import SongVideo from '../schemas/song-video.schema';
import { listClipIndexSummaries } from '../clip.service';
import { clipIndexSnapshot } from '../clip-index.snapshot';
import { matchesSearchKeys } from '@/domains/catalog/song-filter';

let mongo: MongoMemoryServer;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60000);
afterAll(async () => { await mongoose.disconnect(); await mongo?.stop(); });
beforeEach(async () => { await SongDetail.deleteMany({}); await SongVideo.deleteMany({}); });

const songId = new mongoose.Types.ObjectId();
const clip = (n: number, over: Record<string, unknown> = {}) => ({
  songId: String(songId), title: '스키다카라', artist: '유이카', titleAlias: '좋아하니까',
  videoUrl: `https://youtu.be/v${n}`, videoId: `v${n}`, sungDate: new Date(2026, 0, n),
  addedBy: new mongoose.Types.ObjectId(), addedByName: 'u', likeCount: n, ...over,
});

describe('클립 검색 색인의 곡별 검색어 묶음', () => {
  it('곡마다 한 번 원래 제목·별칭·태그를 주고, 표시용 제목은 별칭 그대로', async () => {
    await SongDetail.collection.insertOne({
      _id: songId, title: '스키다카라', artist: '유이카', titleAlias: '좋아하니까', searchTags: ['볼사', 'J-POP'],
    });
    await SongVideo.collection.insertMany([clip(1), clip(2), clip(3, { sourceUnavailable: true })]);

    const { clips, songKeys } = await listClipIndexSummaries();
    expect(clips).toHaveLength(2);
    expect(clips[0].title).toBe('좋아하니까');
    expect(Object.keys(songKeys)).toEqual([String(songId)]);
    expect(songKeys[String(songId)]).toEqual(['스키다카라', '유이카', '좋아하니까', '볼사', 'J-POP']);

    const find = (q: string) => clips.filter((c) => matchesSearchKeys(songKeys[c.songId] ?? [c.title, c.artist], q));
    expect(find('스키다카라')).toHaveLength(2);
    expect(find('볼사')).toHaveLength(2);
    expect(find('없는태그')).toHaveLength(0);
  });

  it('곡 정보가 없어도 클립에 저장된 제목·가수로 찾는다', async () => {
    await SongVideo.collection.insertMany([clip(1, { titleAlias: undefined })]);
    const { songKeys } = await listClipIndexSummaries();
    expect(songKeys[String(songId)]).toEqual(['스키다카라', '유이카']);
  });

  it('곡 태그가 바뀌면 색인 지문도 바뀐다(브라우저 저장본을 새로 받게)', async () => {
    await SongDetail.collection.insertOne({ _id: songId, title: '스키다카라', artist: '유이카', searchTags: ['볼사'] });
    await SongVideo.collection.insertMany([clip(1)]);
    const version = async () => { const { clips, songKeys } = await listClipIndexSummaries(); return clipIndexSnapshot(clips, songKeys).index.version; };
    const before = await version();
    expect(await version()).toBe(before);
    await SongDetail.collection.updateOne({ _id: songId }, { $set: { searchTags: ['볼사', '커버'] } });
    expect(await version()).not.toBe(before);
  });
});
