import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/shared/db/mongodb';
import User from '@/models/User';
import { decodeImageDataUrl } from '@/domains/identity/avatar';

/**
 * GET: 사용자 프로필 사진(공개 — 사이트에 이미 보이는 사진).
 * 이미지 데이터로 저장된 사진을 바이트로 내보내고 오래 캐시한다(주소의 ?v=가 사진이 바뀔 때만 바뀜 — avatarUrl).
 * 일반 주소(https)로 저장된 사진은 그 주소로 보낸다.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!/^[0-9a-fA-F]{24}$/.test(userId)) return new NextResponse(null, { status: 400 });
  await connectDB();
  const user = await User.findById(userId, { profileImageUrl: 1 }).lean<{ profileImageUrl?: string | null }>();
  const v = user?.profileImageUrl;
  if (!v) return new NextResponse(null, { status: 404 });
  if (/^https?:\/\//.test(v)) return NextResponse.redirect(v, 302);
  const img = decodeImageDataUrl(v);
  if (!img) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(img.bytes), {
    headers: {
      'Content-Type': img.type,
      'Content-Length': String(img.bytes.length),
      // 주소가 사진 내용으로 바뀌므로 길게 캐시해도 된다(CDN에서 나가 서버 전송량에 거의 안 잡힘)
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
