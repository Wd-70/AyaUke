import { hasCurrentAiReview } from '@/shared/utils/clip-verification';
import { NextRequest, NextResponse } from 'next/server';
import { connectDB as connectToDatabase } from '@/shared/db/mongodb';
import SongVideo from '@/domains/archive/schemas/song-video.schema';
import SongDetail from '@/domains/catalog/song.schema';
import { resolveUploaderNames } from '@/domains/archive/clip.service';
import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { createClip } from '@/domains/archive/clip-create.service';
import { actorFrom } from '@/domains/archive/clip-edit.service';

// GET: 특정 곡의 영상 목록 조회
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ songId: string }> }
) {
  try {
    await connectToDatabase();
    
    const { songId } = await params;
    
    // 곡이 존재하는지 확인
    const song = await SongDetail.findById(songId);
    if (!song) {
      return NextResponse.json(
        { error: '곡을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // 영상 목록 조회 (최신순). 소스 만료/삭제로 재생 불가 표시된 클립은 제외(소프트 숨김)
    const videos = await SongVideo.find({ songId, sourceUnavailable: { $ne: true } })
      .sort({ sungDate: -1, createdAt: -1 })
      .lean();

    // 업로더 닉네임은 저장된 복사본(stale) 대신 User에서 최신값으로 채운다 (배치 조인 1회)
    const resolved = await resolveUploaderNames(videos);

    return NextResponse.json({
      success: true,
      videos: resolved.map(({ aiClipReview, ...video }) => ({
        ...video,
        _id: String(video._id),
        isAiVerified: hasCurrentAiReview({ ...video, aiClipReview }),
      })),
    });
  } catch (error) {
    console.error('영상 목록 조회 오류:', error);
    return NextResponse.json(
      { error: '영상 목록을 불러오는 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

/**
 * POST: 새 라이브 클립 추가 (로그인한 누구나). 검증·중복 검사·곡 통계는 clip-create 서비스가 맡는다.
 */
const CreateBody = z.object({
  videoUrl: z.string().trim().min(1).max(500),
  sungDate: z.string(),
  startTime: z.number().min(0),
  endTime: z.number().min(0).nullable().optional(),
  description: z.string().max(500).optional(),
});
export const POST = withApi({ schema: CreateBody, auth: 'user' }, async ({ input, session, params }) =>
  ok({ video: await createClip(params.songId, { ...input, endTime: input.endTime ?? null }, actorFrom(session?.user)) }, { status: 201 }));
