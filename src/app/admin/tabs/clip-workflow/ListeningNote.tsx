/** Kept separate from the description that gets copied to a public clip. */
export default function ListeningNote({ note }: { note?: string }) {
  if (!note?.trim()) return null;
  return (
    <aside aria-label="AI 청취 메모" className="my-1 break-words rounded border-l-2 border-sky-500 bg-sky-500/10 px-3 py-2 text-sm text-light-text dark:text-dark-text">
      <span className="mr-2 font-semibold">AI 청취 메모</span>
      {note}
    </aside>
  );
}
