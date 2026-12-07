// 기본은 미리 보기, --apply로만 저장한다.
// 사용: node scripts/migrate-clip-source.mjs [--uri=...] [--apply]
import { getDb } from './db/client.mjs';
import { clipSourceMigration } from '../src/domains/archive/clip-source-migration.mjs';

const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--apply' && !arg.startsWith('--uri='))) {
  throw new Error('사용법: node scripts/migrate-clip-source.mjs [--uri=...] [--apply]');
}

const apply = args.includes('--apply');
const { db, close } = await getDb();

try {
  const clips = db.collection('songvideos');
  const totals = {
    timeline: { count: 0, examples: [] },
    'legacy-parser': { count: 0, examples: [] },
  };
  const cursor = clips.find({ source: null }, { projection: { description: 1, source: 1 } });
  let unchanged = 0;
  let modified = 0;
  const pending = [];
  const flush = async () => {
    if (!pending.length) return;
    const result = await clips.bulkWrite(pending.splice(0), { ordered: false });
    modified += result.modifiedCount;
  };

  for await (const clip of cursor) {
    const converted = clipSourceMigration(clip);
    if (!converted) {
      unchanged++;
      continue;
    }
    const group = totals[converted.source.kind];
    group.count++;
    if (group.examples.length < 3) {
      group.examples.push({ id: String(clip._id), before: clip.description, after: converted });
    }

    if (apply) {
      pending.push({
        updateOne: {
          // 조회 뒤 메모가 수정되거나 출처가 등록된 클립은 건너뛴다.
          filter: { _id: clip._id, source: null, description: clip.description },
          update: { $set: converted },
        },
      });
      if (pending.length >= 500) await flush();
    }
  }
  await flush();
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'preview', groups: totals, unchanged, modified }, null, 2));
} finally {
  await close();
}
