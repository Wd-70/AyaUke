import { CheckBadgeIcon } from '@heroicons/react/24/outline';
import { CheckBadgeIcon as SolidCheck, SparklesIcon } from '@heroicons/react/24/solid';

export default function ClipVerificationBadge({ clip, mode }: {
  clip: { isVerified: boolean; isAiVerified?: boolean };
  mode: 'row' | 'card' | 'label' | 'chip';
}) {
  if (!clip.isVerified && !clip.isAiVerified) return null;
  const ai = !clip.isVerified;
  const title = ai ? 'AI로 검증됨' : '검증됨';
  const card = mode === 'card';
  const compact = card || mode === 'row';
  const Icon = ai ? SparklesIcon : card ? SolidCheck : CheckBadgeIcon;
  const color = ai
    ? (compact ? 'text-blue-500' : 'text-blue-700 dark:text-blue-400')
    : (card ? 'text-emerald-400' : compact ? 'text-emerald-500' : 'text-emerald-700 dark:text-emerald-400');
  const style = {
    card: 'absolute right-2 top-2 z-20 drop-shadow',
    row: 'shrink-0',
    label: 'gap-1 text-xs font-medium',
    chip: 'gap-1.5 rounded-full border border-light-primary/25 bg-white/50 px-3 py-1 text-sm backdrop-blur-sm dark:border-dark-primary/25 dark:bg-gray-800/50',
  }[mode];
  return (
    <span role="img" aria-label={title} title={title} className={`inline-flex items-center ${style} ${color}`}>
      <Icon className={card ? 'size-5' : 'size-4'} aria-hidden="true" />
      {!compact && (ai ? 'AI 검증' : mode === 'chip' ? '검증된 클립' : '검증됨')}
    </span>
  );
}
