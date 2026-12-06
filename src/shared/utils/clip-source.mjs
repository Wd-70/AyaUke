/** @typedef {import('../../types').ClipSource} ClipSource */
/** @typedef {{ source?: ClipSource | null, description?: string | null }} ClipSourceFields */

export const CLIP_SOURCE_KINDS = /** @type {const} */ (['songbook', 'timeline', 'legacy-parser', 'admin']);

const timelinePrefix = /^(.+)님의 댓글로부터 생성되었습니다(?:\r?\n([\s\S]*))?$/;
const parserDescription = /^타임스탬프 파서로 자동 등록(?: \(.*\))?$/;

/** @param {ClipSourceFields} video @returns {{ source?: ClipSource, note?: string }} */
function clipAttribution(video) {
  const description = video.description ?? undefined;
  if (video.source) return { source: video.source, note: description };
  if (!description) return { note: description };

  const timeline = timelinePrefix.exec(description);
  if (timeline?.[0] === description) {
    return { source: { kind: 'timeline', commentAuthor: timeline[1] }, note: timeline[2] || undefined };
  }
  if (description === '댓글 타임라인 기반 생성') return { source: { kind: 'timeline' } };
  // $는 마지막 줄바꿈 앞에도 일치하므로 전체 설명이 맞는지 확인한다.
  if (parserDescription.exec(description)?.[0] === description) return { source: { kind: 'legacy-parser' } };
  return { note: description };
}

/** @param {ClipSourceFields} video */
export function clipSourceOf(video) {
  return clipAttribution(video).source;
}

/** @param {ClipSourceFields} video */
export function clipNoteOf(video) {
  return clipAttribution(video).note;
}

/** @type {Record<ClipSource['kind'], string>} */
const sourceLabels = {
  songbook: '노래책',
  timeline: '타임라인',
  'legacy-parser': '타임스탬프 파서',
  admin: '관리자',
};

/** @param {ClipSource} [source] */
export function clipSourceLabel(source) {
  if (!source) return undefined;
  const label = sourceLabels[source.kind];
  return source.commentAuthor ? `${label} · ${source.commentAuthor}` : label;
}

/** @param {ClipSource} [source] */
export function clipSourceDescription(source) {
  switch (source?.kind) {
    case 'timeline':
      return source.commentAuthor
        ? `${source.commentAuthor}님의 타임라인 댓글로 만든 클립`
        : '타임라인 댓글로 만든 클립';
    case 'songbook':
      return source.commentAuthor
        ? `노래책에서 만든 클립 · 타임라인 댓글 ${source.commentAuthor}`
        : '노래책에서 만든 클립';
    case 'legacy-parser':
      return '타임스탬프 파서로 만든 클립';
    case 'admin':
      return '관리자가 만든 클립';
  }
}
