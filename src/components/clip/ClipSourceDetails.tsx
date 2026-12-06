import {
  clipNoteOf, clipSourceDescription, clipSourceLabel, clipSourceOf, type ClipSourceFields,
} from '@/shared/utils/clip-source.mjs';

export function ClipSourceDetails({ clip, detailed = false, className }: {
  clip: ClipSourceFields;
  detailed?: boolean;
  className?: string;
}) {
  const source = clipSourceOf(clip);
  const attribution = detailed ? clipSourceDescription(source) : clipSourceLabel(source);
  const note = clipNoteOf(clip);
  if (!attribution && !note) return null;

  return (
    <div className={className}>
      {attribution && <p className="break-words">{attribution}</p>}
      {note && <p className="whitespace-pre-line break-words">{note}</p>}
    </div>
  );
}
