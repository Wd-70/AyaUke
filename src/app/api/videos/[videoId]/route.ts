import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB as connectToDatabase } from '@/shared/db/mongodb';
import SongVideo from '@/domains/archive/schemas/song-video.schema';
import { withApi, ok } from '@/shared/api/handler';
import { actorFrom, deleteClip, updateClip } from '@/domains/archive/clip-edit.service';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ videoId: string }> }
) {
  try {
    await connectToDatabase();
    
    const { videoId } = await params;
    
    const video = await SongVideo.findById(videoId).lean();
    if (!video) {
      return NextResponse.json(
        { error: '영상을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      video: {
        ...video,
        _id: video._id.toString(),
      },
    });
  } catch (error) {
    console.error('영상 조회 오류:', error);
    return NextResponse.json(
      { error: '영상을 불러오는 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

/**
 * 클립 수정. 등록자는 날짜·구간·설명, 클립 관리자는 영상 주소·검증까지.
 * 권한과 곡 통계 재계산은 clip-edit 서비스가 맡는다.
 */
const Patch = z.object({
  videoUrl: z.string().trim().min(1).optional(),
  sungDate: z.string().optional(),
  description: z.string().max(500).optional(),
  startTime: z.number().min(0).optional(),
  endTime: z.number().min(0).nullable().optional(),
  isVerified: z.boolean().optional(),
});
export const PUT = withApi({ schema: Patch, auth: 'user' }, async ({ input, session, params }) =>
  ok({ video: await updateClip(params.videoId, input, actorFrom(session?.user)) }));

/** 클립 삭제 (등록자 또는 클립 관리자) */
export const DELETE = withApi({ auth: 'user' }, async ({ session, params }) =>
  ok(await deleteClip(params.videoId, actorFrom(session?.user))));
