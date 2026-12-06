// SongDetail 가사의 한 부분을 바로잡는다 — MV 작업 중 공식 가사와 대조해 찾은 DB 오타용.
//
// 사용(기본은 미리보기, --apply를 붙여야 쓴다):
//   node scripts/db/fix-lyrics.mjs <곡 _id> --from "<틀린 부분>" --to "<바른 부분>" [--apply]
//   예: node scripts/db/fix-lyrics.mjs 68610d4c042fb27d045427ac --from "舌鋒ぜっぽう舌鋒ぜっぽう絶頂" --to "舌鋒ぜっぽう絶頂" --apply
//
// --from은 가사 안에서 정확히 한 번 나와야 한다(여러 번이면 앞뒤 글자를 더 붙여 좁힌다).
// 쓰기 전 가사 전체를 D:\cache\ayauke-mv\lyrics-backup\<_id>-<시각>.txt에 남긴다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { getDb } from './client.mjs';

const require = createRequire(import.meta.url);
const { ObjectId } = require('mongodb');

const [, , id, ...rest] = process.argv;
const opt = (name) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const from = opt('from');
const to = opt('to');
const apply = rest.includes('--apply');
if (!id || !from || to === undefined) {
  console.error('사용: node scripts/db/fix-lyrics.mjs <곡 _id> --from "<틀린 부분>" --to "<바른 부분>" [--apply]');
  process.exit(1);
}

const { db, close } = await getDb();
try {
  const songs = db.collection('songdetails');
  const song = await songs.findOne({ _id: new ObjectId(id) }, { projection: { title: 1, artist: 1, lyrics: 1 } });
  if (!song) throw new Error(`곡을 찾지 못했다: ${id}`);
  const lyrics = song.lyrics || '';
  const count = lyrics.split(from).length - 1;
  if (count !== 1) throw new Error(`--from이 ${count}번 나온다(정확히 1번이어야 한다)`);

  const at = lyrics.indexOf(from);
  const lineStart = lyrics.lastIndexOf('\n', at) + 1;
  const lineEnd = lyrics.indexOf('\n', at + from.length);
  const before = lyrics.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
  const next = lyrics.replace(from, to);
  const after = next.slice(lineStart, next.indexOf('\n', lineStart) < 0 ? undefined : next.indexOf('\n', lineStart));
  console.log(`${song.title} — ${song.artist}`);
  console.log(`  전: ${before}`);
  console.log(`  후: ${after}`);

  if (!apply) {
    console.log('미리보기만 했다 — 쓰려면 --apply');
  } else {
    const dir = 'D:/cache/ayauke-mv/lyrics-backup';
    fs.mkdirSync(dir, { recursive: true });
    const backup = path.join(dir, `${id}-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`);
    fs.writeFileSync(backup, lyrics, 'utf8');
    // 읽은 뒤 다른 곳에서 바뀌었으면 쓰지 않는다
    const r = await songs.updateOne({ _id: song._id, lyrics }, { $set: { lyrics: next, updatedAt: new Date() } });
    if (r.modifiedCount !== 1) throw new Error('쓰지 못했다(그 사이 가사가 바뀌었을 수 있다) — 다시 실행');
    console.log(`고쳤다. 이전 가사 백업: ${backup}`);
  }
} finally {
  await close();
}
