import { clipNoteOf, clipSourceOf } from '../../shared/utils/clip-source.mjs';

/** @param {import('../../shared/utils/clip-source.mjs').ClipSourceFields} clip */
export function clipSourceMigration(clip) {
  if (clip.source) return undefined;
  const source = clipSourceOf(clip);
  if (!source) return undefined;
  return { source, description: clipNoteOf(clip) ?? '' };
}
