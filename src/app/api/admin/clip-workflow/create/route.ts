import { z } from 'zod';
import { Permission } from '@/lib/permissions';
import { withApi, ok } from '@/shared/api/handler';
import { createWorkflowClips } from '@/domains/archive/clip-workflow.service';

const id = z.string().trim().min(1).max(512);
const Body = z.object({
  itemIds: z.array(id).min(1).max(1000),
  scope: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('video'), platform: z.enum(['youtube', 'chzzk']), videoId: id, date: z.iso.date() }),
    z.object({ kind: z.literal('song'), songId: id }),
  ]),
});

export const POST = withApi({ schema: Body, auth: Permission.CLIPS_MANAGE }, async ({ input, session }) => {
  const user = session!.user;
  return ok(await createWorkflowClips(input.itemIds, input.scope, {
    userId: user.userId, name: user.displayName || user.name || user.channelName,
  }));
});
