import type { ExistingClip, Platform, WorkflowItem } from '@/app/admin/tabs/clip-workflow/types';

export const LEGACY_CLIP_WINDOW = 30;

export function workflowTimelineKey(platform: Platform, id: string): string {
  return JSON.stringify([platform, id]);
}

export function findTimelineClip(item: WorkflowItem, clips: ExistingClip[]): ExistingClip | undefined {
  const exact = clips.find(clip => clip.timelineItemId === item.id &&
    (clip.timelinePlatform ?? clip.platform) === item.platform);
  if (exact || !item.matchedSongId) return exact;
  const start = Math.round(item.startTimeSeconds);
  return clips.filter(clip => !clip.timelineItemId && clip.songId === item.matchedSongId &&
    clip.platform === item.platform && clip.videoId === item.videoId && Math.abs(clip.startTime - start) <= LEGACY_CLIP_WINDOW)
    .sort((a, b) => Math.abs(a.startTime - start) - Math.abs(b.startTime - start))[0];
}
