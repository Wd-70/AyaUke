"""YouTube Shorts cut (9:16) of the Christmas film: the last chorus through the second high note.

클립 193.8초 "Make my wish come true"부터 3:24 고음과 "All I want for Christmas is you, baby"를 지나
215.5초(3:35)에서 끝난다. 212.5초에 아야의 목소리가 끝나고 그 뒤는 작은 코러스뿐이라 여기서 맺는다.
이 구간은 본편의 한 3D 카메라 경로(193.8–217.21초) 안이라 2D 삽화가 없다 — 본편 카메라·조명을 그대로 쓰고
세로 화각만 다르다. 가사는 세로 화면 아래쪽(쇼츠 UI를 피해)에, 제목은 위쪽에 고정한다.
"""

import argparse
import bisect
import subprocess
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from film import scene, smooth
from PIL import Image, ImageDraw, ImageFilter
from studio import Studio
from titles import cues, font, korean

START, END = 193.8, 215.5
# 쇼츠 화면(1080×1920 기준 좌표). 오른쪽 버튼·아래 설명 글을 피한다.
LYRIC_Y, KOREAN_GAP, MAXW = 1300, 92, 820
TITLE_Y = 300


def shadowed(img, k):
    shadow = img.getchannel("A").filter(ImageFilter.GaussianBlur(6 * k))
    shade = Image.new("RGBA", img.size, "#180b28")
    shade.putalpha(shadow.point(lambda x: min(244, x * 2.5)))
    return Image.alpha_composite(shade, img)


def writer(img, k):
    d = ImageDraw.Draw(img)
    w = img.width

    def line(y, s, face, pt, fill, outline=1, spacing=0, maxw=MAXW):
        f = font(face, round(pt * k))

        def width(f):
            return f.getlength(s) + (len(s) - 1) * spacing * k

        if width(f) > maxw * k:
            f = font(face, round(pt * k * maxw * k / width(f)))
        x = (w - width(f)) / 2
        top, bottom = f.getbbox(s)[1::2]
        for ch in [s] if spacing == 0 else s:
            d.text(
                (round(x), round(y * k - (bottom + top) / 2)),
                ch,
                font=f,
                fill=fill,
                stroke_width=round(outline * k),
                stroke_fill="#482037",
            )
            x += f.getlength(ch) + spacing * k

    return line


def wrap(text, face, pt, k, maxw=MAXW):
    """한 줄에 안 들어가면 단어 수가 비슷한 두 줄로."""
    if font(face, round(pt * k)).getlength(text) <= maxw * k:
        return [text]
    w = text.split()
    best = min(range(1, len(w)), key=lambda i: abs(len(" ".join(w[:i])) - len(" ".join(w[i:]))))
    return [" ".join(w[:best]), " ".join(w[best:])]


def band(img, k):
    """글자 레이어를 글자가 있는 행만 잘라 GL 행 순서(아래부터)로 — (시작 행, rgba 0–1)."""
    out = np.asarray(shadowed(img, k), np.float32) / 255
    rows = np.where(out[..., 3].max(1) > 0)[0]
    top, bottom = rows.min(), rows.max() + 1
    return img.height - bottom, out[top:bottom][::-1].copy()


def plate(width, height, text, translation):
    img = Image.new("RGBA", (width, height))
    k = width / 1080
    line = writer(img, k)
    rows = wrap(text, "italic", 60, k)
    y = LYRIC_Y - 36 * (len(rows) - 1)
    for r in rows:
        line(y, r, "italic", 60, "#fffaef")
        y += 72
    line(y - 72 + KOREAN_GAP, translation, "korean", 46, "#ffe4ad")
    return band(img, k)


def title(width, height):
    img = Image.new("RGBA", (width, height))
    k = width / 1080
    line = writer(img, k)
    line(TITLE_Y, "All I Want for Christmas Is You", "script", 92, "#fff3d5", 1, maxw=900)
    line(TITLE_Y + 92, "AYA UKE  ·  LIVE COVER", "caps", 26, "#ffdf9c", 0, 5)
    return band(img, k)


def over(px, layer, at, alpha):
    top, rgba = layer
    top = max(0, min(len(px) - len(rgba), top + at))
    dst = px[top : top + len(rgba)]
    a = rgba[..., 3:] * alpha
    dst[:] = dst * (1 - a) + rgba[..., :3] * 255 * a


class Short:
    def __init__(self, folder, w, h):
        self.studio = Studio(w, h)
        self.w, self.h = w, h
        self.text = cues(folder)
        self.ko = korean(folder)
        self.starts = [v[0] for v in self.text] + [235.83]
        self.title = title(w, h)
        self.lyrics = {}
        # 가사·제목 뒤를 고정 그라데이션으로 낮춘다(가사가 바뀔 때 깜빡이지 않게 화면에 직접). GL 행 순서(아래부터).
        y = (h - 1 - np.arange(h)) * 1080 / w
        lyric = np.clip((y - 1110) / 110, 0, 1) * np.clip((1600 - y) / 140, 0, 1)
        head = np.clip((480 - y) / 260, 0, 1)
        self.dim = (1 - 0.42 * lyric**1.5 - 0.3 * head)[:, None, None].astype(np.float32)
        self.last = None

    def frame(self, t):
        name, eye, focus, fov, lights, warm, beat, flare, fade, fold = scene(t)
        fade *= smooth((END - t) / 0.5)
        i = bisect.bisect_right(self.starts, t) - 1
        start, end = self.starts[i], self.starts[i + 1]
        if i not in self.lyrics:
            self.lyrics[i] = plate(self.w, self.h, self.text[i][1], self.ko[i])
        age = t - start
        a = smooth(age / 0.115) * smooth((end - t) / 0.09)
        # 본편과 같은 등장: 화면 높이 2.5%만큼 아래에서 올라온다
        rise = round(-0.025 * (1 - smooth(age / 0.23)) * self.h)
        # 가사는 셰이더가 아니라 아래에서 직접 얹는다(어둡게 깐 띠 위에 원래 밝기로) — 셰이더 글자 층은 비운다
        shot = (name, eye, focus, fov, lights, warm, beat, flare, 1.0, fold, 0.97)
        data = self.studio.render(t, shot, None, (0.0, 1.0, 0.0, 0.0))
        px = np.frombuffer(data, np.uint8).reshape(self.h, self.w, 3).astype(np.float32)
        px *= self.dim
        over(px, self.lyrics[i], rise, a)
        over(px, self.title, 0, 1.0)
        px *= fade
        return np.clip(px + 0.5, 0, 255).astype(np.uint8).tobytes()


def audio(folder):
    x, sr = sf.read(folder / "film.wav")
    t = START + np.arange(round((END - START) * sr)) / sr
    seg = x[round(START * sr) : round(START * sr) + len(t)].copy()

    def ramp(l, r):
        return np.sin(np.clip((t - l) / (r - l), 0, 1) * np.pi / 2) ** 2

    seg *= (ramp(START, START + 0.015) * (1 - ramp(213.4, END)))[:, None]
    path = folder / "short.wav"
    sf.write(path, seg, sr, subtype="PCM_24")
    return path


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("folder", type=Path)
    ap.add_argument("--width", type=int, default=1080)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--out", default="short.mp4")
    ap.add_argument("--still", type=float, nargs="+")
    args = ap.parse_args()
    w = args.width
    h = w * 16 // 9
    short = Short(args.folder, w, h)
    if args.still:
        for t in args.still:
            short.last = None
            short.studio.save(args.folder / f"short{t:g}.png", short.frame(t))
    else:
        fps = args.fps
        n = round(fps * (END - START))
        sound = audio(args.folder)
        with subprocess.Popen(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "rawvideo",
                "-pix_fmt",
                "rgb24",
                "-s",
                f"{w}x{h}",
                "-r",
                str(fps),
                "-i",
                "-",
                "-i",
                str(sound),
                "-vf",
                "vflip,scale=out_color_matrix=bt709,format=yuv420p",
                "-colorspace",
                "bt709",
                "-c:v",
                "h264_nvenc",
                "-preset",
                "p5",
                "-rc",
                "vbr",
                "-cq",
                "17",
                "-b:v",
                "0",
                "-c:a",
                "aac",
                "-b:a",
                "256k",
                "-shortest",
                "-movflags",
                "+faststart",
                str(args.folder / args.out),
            ],
            stdin=subprocess.PIPE,
        ) as enc:
            begin = time.monotonic()
            for i in range(n):
                enc.stdin.write(short.frame(START + i / fps))
                if i % 300 == 0:
                    print(i, n, round(time.monotonic() - begin, 2), flush=True)
            enc.stdin.close()
            if enc.wait():
                raise RuntimeError("ffmpeg")
