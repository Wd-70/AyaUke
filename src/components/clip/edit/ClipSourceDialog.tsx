'use client';

import { useEffect, useState } from 'react';
import Sheet from '@/shared/motion/Sheet';
import { useToast } from '@/components/Toast';
import { clipEditApi, type SourcePreview } from './clip-edit-client';

/**
 * 원본 재생 불가 표시/해제 (클립 관리자). 관리자 '원본 점검'과 같은 상태(sourceUnavailable)를
 * 클립 하나 또는 같은 영상의 클립 전체에 적용한다. 표시하면 노래책에서 숨겨지고 부른 횟수에서 빠진다.
 */
export default function ClipSourceDialog({
  open,
  clipId,
  unavailable,
  onClose,
  onChanged,
}: {
  open: boolean;
  clipId: string;
  /** 지금 재생 불가로 표시돼 있으면 true → 해제 창 */
  unavailable: boolean;
  onClose: () => void;
  onChanged: (next: { unavailable: boolean; scope: 'clip' | 'video' }) => void;
}) {
  const { showToast, showError, showSuccess } = useToast();
  const [preview, setPreview] = useState<SourcePreview | null>(null);
  const [scope, setScope] = useState<'clip' | 'video'>('video');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPreview(null); setLoadError(null); setScope(unavailable ? 'clip' : 'video');
    let alive = true;
    clipEditApi.sourcePreview(clipId)
      .then((p) => { if (alive) { setPreview(p); if (p.sameVideoClips <= 1) setScope('clip'); } })
      .catch((e: Error) => { if (alive) setLoadError(e.message); });
    return () => { alive = false; };
  }, [open, clipId, unavailable]);

  const others = Math.max(0, (preview?.sameVideoClips ?? 1) - 1);
  const target = !unavailable;

  const apply = async () => {
    setBusy(true);
    try {
      const { modified } = await clipEditApi.setSource(clipId, target, scope);
      onChanged({ unavailable: target, scope });
      onClose();
      showToast({
        type: 'success',
        title: target ? '재생 불가로 숨겼어요' : '다시 보이게 했어요',
        message: target
          ? `클립 ${modified}개가 노래책에서 빠졌어요. 관리자 라이브 클립의 ‘재생 불가’에서 되살릴 수 있어요.`
          : `클립 ${modified}개가 노래책에 다시 나와요.`,
        action: {
          label: '되돌리기',
          onClick: () => {
            void clipEditApi.setSource(clipId, !target, scope)
              .then(() => { onChanged({ unavailable: !target, scope }); showSuccess('되돌렸어요'); })
              .catch((e: Error) => showError('되돌리지 못했어요', e.message));
          },
        },
      });
    } catch (e) {
      showError('처리하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const option = (value: 'clip' | 'video', title: string, hint: string) => (
    <label className={`flex cursor-pointer gap-3 rounded-2xl border p-3 transition-colors ${
      scope === value ? 'border-light-accent bg-light-accent/5 dark:border-dark-accent dark:bg-dark-accent/10' : 'border-light-primary/20 hover:bg-light-primary/5 dark:border-dark-primary/20'
    }`}>
      <input type="radio" name="source-scope" value={value} checked={scope === value} onChange={() => setScope(value)} className="mt-1" />
      <span>
        <span className="block text-sm font-medium text-light-text dark:text-dark-text">{title}</span>
        <span className="block text-xs text-light-text/60 dark:text-dark-text/60">{hint}</span>
      </span>
    </label>
  );

  return (
    <Sheet
      open={open}
      onClose={() => { if (!busy) onClose(); }}
      title={target ? '재생할 수 없는 클립으로 표시할까요?' : '재생 불가 표시를 풀까요?'}
      description={target
        ? '노래책과 클립 목록에서 숨겨지고 부른 횟수에서 빠져요. 지우지는 않아서 언제든 되살릴 수 있어요.'
        : '노래책과 클립 목록에 다시 나오고 부른 횟수에 다시 들어가요.'}
      size="md"
    >
      <div className="space-y-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
        {loadError ? (
          <p className="text-sm text-red-600 dark:text-red-400">{loadError}</p>
        ) : !preview ? (
          <div className="h-20 animate-pulse rounded-2xl bg-light-primary/10 dark:bg-dark-primary/15" aria-busy="true" />
        ) : others > 0 ? (
          <fieldset className="space-y-2">
            <legend className="sr-only">적용 범위</legend>
            {option('video', `같은 방송의 클립 ${others + 1}개 모두`, target ? '원본 다시보기가 사라졌거나 비공개일 때. 그 방송에서 만든 클립은 모두 재생되지 않아요.' : '원본이 다시 공개됐을 때.')}
            {option('clip', '이 클립만', target ? '이 구간만 문제일 때(잘린 구간, 음소거 등).' : '이 클립만 되살릴 때.')}
          </fieldset>
        ) : (
          <p className="text-sm text-light-text/70 dark:text-dark-text/70">이 방송에서 만든 클립은 이것 하나예요.</p>
        )}
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-11 rounded-xl border border-light-primary/25 px-4 text-sm text-light-text/80 hover:bg-light-primary/10 disabled:opacity-50 dark:border-dark-primary/25 dark:text-dark-text/80 dark:hover:bg-dark-primary/15"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => { void apply(); }}
            disabled={busy || !preview}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 ${target ? 'bg-rose-600 hover:bg-rose-700' : 'bg-light-accent hover:brightness-105 dark:bg-dark-accent'}`}
          >
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
            {target ? (scope === 'video' && others > 0 ? `${others + 1}개 숨기기` : '숨기기') : (scope === 'video' && others > 0 ? `${others + 1}개 되살리기` : '되살리기')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
