'use client';

import { useRef, useState, type RefObject } from 'react';
import { workflowRequest } from './workflow-client';
import type { ItemEditorHandle } from './ItemEditor';
import type { ExistingClip, WorkflowClipScope, WorkflowItem } from './types';

interface Results { success: number; duplicates: number; failed: number; errors: string[]; created: ExistingClip[] }

export function useWorkflowClipCreation(editor: RefObject<ItemEditorHandle>, report: (message: string | null) => void) {
  const inFlight = useRef(false);
  const [creating, setCreating] = useState(false);
  const create = async (itemIds: string[], scope: WorkflowClipScope, single: boolean,
    onCreated: (clips: ExistingClip[]) => void, refresh: () => Promise<unknown>) => {
    if (inFlight.current || !itemIds.length) return;
    inFlight.current = true;
    setCreating(true);
    report(null);
    try {
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) {
        document.activeElement.blur();
      }
      if (editor.current && !await editor.current.prepareToCreate()) {
        report('시간 입력과 저장 상태를 확인한 뒤 다시 생성해 주세요.');
        return;
      }
      const { data } = await workflowRequest<{ data: Results }>('/api/admin/clip-workflow/create', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itemIds, scope }),
      });
      onCreated(data.created);
      const summary = single
        ? data.success ? '이 항목의 클립을 생성했습니다.' : data.duplicates ? '이미 생성된 클립이 있습니다.' : '클립을 생성하지 못했습니다.'
        : `생성 ${data.success}개 · 이미 생성 ${data.duplicates}개 · 실패 ${data.failed}개`;
      const message = data.failed && data.errors[0] ? `${summary} ${data.errors[0]}` : summary;
      report(message);
      try { await refresh(); }
      catch { report(`${message} 목록을 새로고침해 주세요.`); }
    } catch (error) {
      report(error instanceof Error ? error.message : '클립을 생성하지 못했습니다.');
    } finally {
      inFlight.current = false;
      setCreating(false);
    }
  };
  return { create, creating };
}

export function mergeCreatedClips(previous: ExistingClip[], created: ExistingClip[]) {
  return [...new Map([...previous, ...created].map(clip => [clip.id, clip])).values()];
}

export function WorkflowClipAction({ item, clip, disabled, onCreate, onOpen, message }: {
  item: WorkflowItem; clip?: ExistingClip; disabled: boolean;
  onCreate: () => void; onOpen: (id: string) => void; message: string | null;
}) {
  const button = 'inline-flex min-h-11 items-center rounded-lg border border-light-accent/40 px-3 text-sm font-medium text-light-accent-deep dark:border-dark-accent/40 dark:text-dark-accent disabled:opacity-50';
  return <div className="flex flex-wrap items-center gap-2">
    {clip ? (
      <button type="button" className={button} disabled={disabled} onClick={() => onOpen(clip.id)}>이 항목의 클립 보기</button>
    ) : (
      <button type="button" className={button} disabled={disabled || !item.matchedSongId || item.isExcluded} onClick={onCreate}>
        이 항목만 클립 생성
      </button>
    )}
    {message && <span role="status" className="text-sm text-light-text/70 dark:text-dark-text/70 lg:hidden">{message}</span>}
  </div>;
}
