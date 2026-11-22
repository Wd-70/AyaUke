"""원본 방송 프레임에서 라이브2D만 남기고 배경을 지운다 → 썸네일용 투명 PNG (scripts/mv/thumb.mjs가 무대에 세운다)

사용: python scripts/mv/cutout.py <프레임 png> <출력 png>
  예: python scripts/mv/cutout.py D:/cache/ayauke-mv/work/odo/thumb/grab_05.png D:/cache/ayauke-mv/work/odo/thumb/portrait.png
필요: pip install "rembg[cpu]" — 애니 그림용 모델(isnet-anime, 약 170MB)을 처음 한 번 받는다.
방송 배경의 채팅창·마이크 받침 같은 흐릿한 잔여물은 '확신 낮은 부분 깎기 + 가장 큰 덩어리만 남기기'로 지운다.
결과 옆에 어두운 바탕에 얹은 미리보기(_prev.jpg)도 만든다 — 머리카락 가장자리를 눈으로 확인할 것.
"""
import sys

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(1)
    src, out = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert('RGB')
    a = np.array(remove(im, session=new_session('isnet-anime'), only_mask=True)).astype(np.float32) / 255
    hard = (a > 0.5).astype(np.uint8)
    _, lab, st, _ = cv2.connectedComponentsWithStats(hard, 8)
    keep = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    body = cv2.dilate((lab == keep).astype(np.uint8), np.ones((5, 5), np.uint8))
    a = np.clip((a - 0.15) / 0.7, 0, 1) * body
    rgba = Image.fromarray(np.dstack([np.array(im), (a * 255).astype(np.uint8)]), 'RGBA')
    rgba.save(out)
    bg = Image.new('RGBA', im.size, (20, 14, 30, 255))
    bg.alpha_composite(rgba)
    bg.convert('RGB').resize((960, 540)).save(out.rsplit('.', 1)[0] + '_prev.jpg')
    print(out)


if __name__ == '__main__':
    main()
