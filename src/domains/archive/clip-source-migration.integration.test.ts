import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { clipSourceMigration } from './clip-source-migration.mjs';

const run = promisify(execFile);
let mongo: MongoMemoryServer;
let connection: mongoose.Connection;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  connection = await mongoose.createConnection(mongo.getUri()).asPromise();
}, 60_000);

afterAll(async () => {
  await connection?.close();
  await mongo?.stop();
});

it('converts recognized descriptions without mutating the original', () => {
  const clip = Object.freeze({ description: '팬님의 댓글로부터 생성되었습니다\n앵콜\n어쿠스틱' });
  expect(clipSourceMigration(clip)).toEqual({
    source: { kind: 'timeline', commentAuthor: '팬' }, description: '앵콜\n어쿠스틱',
  });
  expect(clip.description).toBe('팬님의 댓글로부터 생성되었습니다\n앵콜\n어쿠스틱');
  expect(clipSourceMigration({ description: '앵콜' })).toBeUndefined();
  expect(clipSourceMigration({ description: '댓글 타임라인 기반 생성', source: { kind: 'admin' } })).toBeUndefined();
});

it('previews, applies and safely repeats the CLI against a temporary database', async () => {
  const clips = connection.collection('songvideos');
  const original = [
    { description: '팬님의 댓글로부터 생성되었습니다\n앵콜\n어쿠스틱' },
    { description: '댓글 타임라인 기반 생성' },
    { description: '타임스탬프 파서로 자동 등록 (9:57)' },
    { description: '직접 쓴 메모' },
    { description: '타임스탬프 파서로 자동 등록', source: { kind: 'admin' } },
  ];
  await clips.insertMany(original.map((clip) => ({ ...clip })));
  const readClips = () => clips.find({}, { projection: { _id: 0 } }).sort({ _id: 1 }).toArray();
  const migrate = async (...flags: string[]) => {
    const { stdout } = await run(process.execPath, ['scripts/migrate-clip-source.mjs', `--uri=${mongo.getUri()}`, ...flags]);
    return JSON.parse(stdout);
  };

  const counts = { groups: { timeline: { count: 2 }, 'legacy-parser': { count: 1 } }, unchanged: 1 };
  expect(await migrate()).toMatchObject({ mode: 'preview', modified: 0, ...counts });
  expect(await readClips()).toEqual(original);

  expect(await migrate('--apply')).toMatchObject({ mode: 'apply', modified: 3, ...counts });
  const converted = [
    { description: '앵콜\n어쿠스틱', source: { kind: 'timeline', commentAuthor: '팬' } },
    { description: '', source: { kind: 'timeline' } },
    { description: '', source: { kind: 'legacy-parser' } },
    ...original.slice(3),
  ];
  expect(await readClips()).toEqual(converted);
  expect(await migrate('--apply')).toMatchObject({
    mode: 'apply', modified: 0, groups: { timeline: { count: 0 }, 'legacy-parser': { count: 0 } }, unchanged: 1,
  });
  expect(await readClips()).toEqual(converted);
}, 30_000);
