import { describe, expect, it } from 'vitest';
import { avatarUrl, decodeImageDataUrl } from './avatar';

const PNG_1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('프로필 사진 주소', () => {
  it('이미지 데이터는 세션에 싣지 않고 짧은 주소로 — 사진이 바뀌면 주소도 바뀐다', () => {
    const a = avatarUrl({ _id: '656565656565656565656565', profileImageUrl: PNG_1x1 });
    expect(a).toMatch(/^\/api\/user\/656565656565656565656565\/avatar\?v=[0-9a-f]{12}$/);
    expect(a!.length).toBeLessThan(80);
    const b = avatarUrl({ _id: '656565656565656565656565', profileImageUrl: PNG_1x1.slice(0, -4) + 'AAA=' });
    expect(b).not.toBe(a);
  });

  it('일반 주소는 그대로, 없으면 대체 주소', () => {
    expect(avatarUrl({ profileImageUrl: 'https://x.test/a.png' })).toBe('https://x.test/a.png');
    expect(avatarUrl({ profileImageUrl: null }, 'https://chzzk.test/c.png')).toBe('https://chzzk.test/c.png');
    expect(avatarUrl({})).toBeNull();
  });

  it('data URL을 바이트로 되돌린다', () => {
    const img = decodeImageDataUrl(PNG_1x1);
    expect(img?.type).toBe('image/png');
    expect(img?.bytes.subarray(1, 4).toString()).toBe('PNG');
    expect(decodeImageDataUrl('data:text/html,<b>x</b>')).toBeNull();
  });
});
