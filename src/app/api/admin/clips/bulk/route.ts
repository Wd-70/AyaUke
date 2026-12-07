import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withApi } from '@/shared/api/handler';
import { Permission } from '@/lib/permissions';
import { CLIP_SOURCE_KINDS } from '@/shared/utils/clip-source.mjs';
import { createBulkClips } from '@/domains/archive/clip-bulk-create.service';

const ClipSource = z.strictObject({
  kind: z.enum(CLIP_SOURCE_KINDS),
  commentAuthor: z.string().trim().min(1).optional(),
  timelineItemId: z.string().trim().min(1).optional(),
  timelinePlatform: z.enum(['youtube', 'chzzk']).optional(),
});

const ClipInput = z.object({
  songId: z.string().min(1, '곡을 골라 주세요.'),
  videoUrl: z.string().min(1, '영상 주소를 입력해 주세요.'),
  sungDate: z.string().min(1, '부른 날짜를 입력해 주세요.'),
  description: z.string().trim().max(500).optional(),
  source: ClipSource.optional(),
  startTime: z.number().optional(),
  endTime: z.number().nullable().optional(),
  isVerified: z.boolean().optional(),
});

const Body = z.object({ clips: z.array(z.unknown()).min(1, '등록할 클립이 없어요.') });

export const POST = withApi({ schema: Body, auth: Permission.CLIPS_MANAGE }, async ({ input: { clips }, session }) => {
  const user = session!.user;
  const entries = clips.map((clip) => {
    const parsed = ClipInput.safeParse(clip);
    if (parsed.success) return { clip: parsed.data };
    const issue = parsed.error.issues[0];
    return { error: issue.path[0] === 'source' ? '클립 출처를 확인해 주세요.' : issue.message };
  });
  const results = await createBulkClips(entries, {
    userId: user.userId,
    name: user.displayName || user.name || user.channelName,
  });

  // 기존 관리자 화면에서 읽는 배치 결과 형태를 유지한다.
  return NextResponse.json({
    success: true,
    message: `배치 업로드 완료: 성공 ${results.success}개, 실패 ${results.failed}개, 중복 ${results.duplicates}개`,
    results,
  }, { status: 201 });
});
