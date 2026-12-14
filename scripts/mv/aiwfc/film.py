"""Render the Christmas film from the selected broadcast's offline assets."""

import argparse
import bisect
import math
import subprocess
import time
from math import cos, pi
from pathlib import Path

import numpy as np
from cards import Print, insert
from studio import Studio
from titles import cues, korean, plate

# start, model, dolly from/to, look from/to, vertical FOV in/out, window lights, sunset.
M = "mantel"
T = "town"
S = "stage"
shots = [
    (0, M, (-2.4, 2.7, 8.6), (-0.48, 1.86, 6.85), (0, 1.63, 0), (0, 1.76, 0), 40, 39, 0.32, 0.3),
    (9.48, M, (2.7, 2.2, 6.2), (1, 1.9, 5.1), (0.2, 1.78, 0), (0.27, 1.68, 0), 42, 39, 0.64, 0.23),
    (
        15.37,
        M,
        (-1.8, 1.23, 5.96),
        (-2.62, 1.95, 4.1),
        (-1.6, 1.32, 0.26),
        (-0.88, 1.42, 0),
        34,
        32,
        0.44,
        0.44,
    ),
    (20.17, M, (1.42, 2.13, 3.37), (0.73, 1.3, 3.84), (0.02, 1.14, 0.56), (0.14, 1.34, 0.6), 27, 28, 0.8, 0.38),
    (23.48, M, (0.73, 1.3, 3.84), (-0.17, 2.67, 3.86), (0.14, 1.34, 0.6), (0.35, 2.74, 0), 28, 26, 0.8, 0.38),
    (26.68, T, (-2.2, 7.3, -16), (1.1, 8.66, -14), (0, 8, -22), (0, 8.64, -22), 34, 41, 0.21, 0.1),
    (31.28, T, (4.1, 2.8, 9), (1.3, 2.52, 5.3), (7, 3.23, 2), (7, 3.0, 0.8), 46, 48, 0.45, 0.02),
    (36.04, T, (-4.1, 8.1, 11), (3.9, 12, -3), (-6, 7.6, -5), (-4.5, 10.5, -29), 45, 41, 0.53, 0.07),
    (41.72, T, (-2.72, 7, -23.95), (-4.79, 7.6, -25), (-5.5, 6.24, -31), (-5.5, 6.37, -31), 39, 34, 0.96, 0.11),
    (47.97, T, (-0.8, 10.6, -14), (0.38, 11.82, -17), (0, 12.3, -22), (0, 12.4, -22), 38, 27, 0.31, 0.07),
    (52.04, M, (-1.2, 2.1, 5.3), (0, 2.3, 6.9), (0, 1.9, 0), (0, 1.85, 0), 37, 39, 0.82, 0.06),
    (56.45, S, (-1, 4, 14), (0, 3, 9), (0, 3.3, 0), (0, 3.6, 0), 52, 51, 0.92, 0.63),
    (59.68, T, (1.12, 1.7, 30), (-0.87, 2.3, 16), (0, 3.6, 13), (0, 4, 0), 56, 52, 0.7, 0.34),
    (66.36, T, (-2.9, 2.4, 14), (-3.8, 1.5, 7), (-7, 2.6, 9), (-7, 2.34, 4), 57, 55, 0.89, 0.31),
    (
        72.48,
        M,
        (-2.35, 1.73, 4.2),
        (-1.43, 1.67, 3.55),
        (-2.9, 0.83, 1),
        (-2.46, 1.59, 0.32),
        41,
        39,
        0.7,
        0.56,
    ),
    (79.05, S, (1.65, 3.3, 11), (-1.6, 3.98, 10.7), (0, 3.61, 0), (0, 3.21, 0), 47, 50, 0.84, 0.35),
    (85.24, T, (-3.7, 4.5, -9), (3, 4.6, -13), (0, 4.5, -22), (0, 5.2, -22), 51, 55, 0.72, 0.38),
    (91.55, T, (3, 4.6, -13), (3.2, 7.2, -12), (0, 5.2, -22), (0, 9.3, -22), 55, 48, 0.72, 0.38),
    (94.84, S, (-1.6, 3.3, 13), (1.5, 3.18, 10), (0, 3.25, 0), (0, 3.55, 0), 48, 51, 0.91, 0.48),
    (101.22, T, (0.33, 1.1, -14), (1.86, 1.62, -15), (0.3, 1.05, -18), (0.23, 2.14, -18), 42, 51, 0.86, 0.38),
    (104.48, "rail", (-10, 1.2, 13), (0.56, 3.6, 14), (-24, 1.82, 0), (-3, 2.1, 0), 39, 38, 0.96, 0.11),
    (111.1, "rail", (4.9, 6, 10), (22, 2.4, 10), (-0.8, 1.6, 0), (16.4, 2.3, 0), 46, 38, 0.98, 0.41),
    (117.23, S, (2.2, 3, 14), (-1.91, 3.64, 12), (0, 3.3, 0), (0, 3.39, 0), 46, 51, 0.95, 0.24),
    (124.03, "rail", (38, -1.25, 13), (52, -1.33, 14), (35, 2.7, 0), (47, 2, 0), 51, 45, 0.99, 0.17),
    (130, M, (1.76, 1.65, 4.81), (-1.34, 1.6, 6.86), (0.02, 1.86, 0), (0.14, 1.82, 0), 36, 46, 0.74, 0.35),
    (136.37, S, (0, 2.8, 10), (1, 4.3, 13), (0, 3.2, 0), (0, 3.4, 0), 50, 43, 0.84, 0.32),
    (139.27, T, (-2.2, 2.31, 15), (0.9, 3.81, -6), (0, 4, -10), (0, 6.32, -22), 61, 53, 0.95, 0.36),
    (146.04, T, (0.9, 3.81, -6), (2.9, 6.3, -11), (0, 6.32, -22), (0, 8.42, -22), 53, 48, 0.95, 0.36),
    (149.86, T, (-3, 9, 26), (2, 14, 7), (0, 1, -3), (0, 4, -23), 61, 56, 0.98, 0.14),
    (156.44, T, (3.7, 3, -14), (3.82, 5.66, -16), (-1, 3, -22), (0, 6, -22), 43, 39, 0.85, 0.43),
    (162.57, S, (-1.9, 3, 12), (1.58, 3.37, 10), (0, 3.6, 0), (0, 3.11, 0), 51, 48, 0.83, 0.46),
    (168.33, T, (-3.13, 6.6, -23), (-4.7, 7.3, -25), (-5.5, 6.25, -31), (-5.5, 6.3, -31), 41, 31, 0.87, 0.32),
    (171.9, T, (-1.1, 2.1, 9), (0.12, 3.99, -3), (0, 4, -17), (0, 6.1, -22), 62, 52, 0.9, 0.27),
    (174.82, M, (0.2, 1.48, 5.78), (-0.64, 1.91, 5.96), (0, 1.68, 0), (0, 1.7, 0), 38, 41, 0.19, 0.08),
    (181.58, T, (1.0, 1.13, 10), (3.2, 2, 4), (7, 2.46, 6), (7, 2.64, 0.7), 50, 42, 0.48, 0.09),
    (187.45, S, (1.03, 3.48, 11.25), (-1.02, 3.61, 9.39), (0, 3.56, 0), (0, 3.3, 0), 55, 54, 0.94, 0.37),
    (193.8, T, (1.9, 2.5, 30), (-0.35, 2.34, 2), (0, 4, 14), (0, 4, -22), 57, 50, 0.64, 0.08),
    (202.41, T, (-0.35, 2.34, 2), (2.98, 16.4, -9), (0, 4, -22), (0, 14.4, -22), 50, 64, 1, 0.08),
    (213.7, T, (2.98, 16.4, -9), (-1.48, 19, 4), (0, 14.4, -22), (-0.82, 5.9, -22), 64, 55, 1, 0.08),
    (222.96, T, (-1.25, 11, -14), (0.92, 12.4, -17), (0, 11.8, -22), (0, 12.49, -22), 45, 31, 0.87, 0.35),
    (229.43, M, (0.47, 2.63, 4.56), (-0.28, 1.9, 6.64), (0.35, 2.65, 0), (0, 1.86, 0), 25, 39, 0.93, 0.34),
    (235.83, M, (-0.28, 1.9, 6.64), (-1.43, 2.06, 9.11), (0, 1.86, 0), (0, 1.7, 0), 39, 41, 0.93, 0.34),
]
cuts = [s[0] for s in shots]


def smooth(x):
    u = max(0, min(1, x))
    return u * u * (3 - 2 * u)


def mix(a, b, u):
    return np.asarray(a) * (1 - u) + np.asarray(b) * u


def scene(t):
    i = bisect.bisect_right(cuts, t) - 1
    start, name, e0, e1, a0, a1, f0, f1, lights, warm = shots[i]
    end = cuts[i + 1] if i + 1 < len(cuts) else 246
    u = (t - start) / (end - start)
    beat = (0.5 + 0.5 * cos((t - 0.18) * 2 * pi / 0.4)) ** 3 if t > 56.44 else 0.0
    beat *= 1 - smooth((t - 213.7) / 15.73)
    if start == 235.83:
        u = smooth((t - start) / 4.6)
    flare = 0.0
    fade = smooth((t + 0.05) / 1.35) * smooth((245.85 - t) / 1.23)
    if t < 9.48:
        lights = 0.04 + 0.84 * smooth((t - 2.48) / 5.0)
    if 193.8 <= t < 202.41:
        lights = 0.64 - 0.61 * smooth((t - 199.45) / 2.9)
    if 202.41 <= t < 213.7:
        lights = 0.03 + 0.97 * smooth((t - 203.79) / 1.39)
        u = 0.36 * u + 0.64 * smooth(u)
    if 149.86 <= t < 156.44:
        lights = 0.06 + 0.94 * smooth(u * 1.3)
    for hit in [26.68, 56.5, 94.84, 139.27, 174.82, 204.19, 229.43]:
        flare += 0.24 * math.exp(-(((t - hit) / 0.23) ** 2))
    fold = 0.0
    for left, right in [(56.49, 57.41)]:
        fold += smooth((t - left) / 0.39) * smooth((right - t) / 0.38)
    return (
        name,
        mix(e0, e1, u),
        mix(a0, a1, u),
        float(mix(f0, f1, u)),
        lights,
        warm,
        beat,
        flare,
        fade,
        fold,
    )


class Film:
    def __init__(self, folder, w, h):
        self.studio = Studio(w, h)
        self.w, self.h = w, h
        self.print = Print(w, h)
        self.text = cues(folder)
        self.ko = korean(folder)
        self.starts = [v[0] for v in self.text] + [235.83]
        self.last = None

    def frame(self, t):
        shot = scene(t)
        i = bisect.bisect_right(self.starts, t) - 1
        page = insert(self.print, t)
        stage = 94.84 <= t < 101.22
        if 56.45 <= t < self.starts[9]:
            row, start, end, stage = -3, 56.45, self.starts[9], True
        elif t < self.starts[0]:
            row, start, end, stage = -1, 0.32, self.starts[0] - 0.18, True
        elif t >= 235.83:
            row, start, end, stage = -2, 235.87, 245.5, True
        else:
            row, start, end = i, self.starts[i], self.starts[i + 1]
        changed = self.last != (row, stage)
        self.last = (row, stage)
        text = self.text[row][1] if row >= 0 else ""
        art = plate(self.w, self.h, row, text, stage, self.ko[row] if row >= 0 else "") if changed else None
        age = t - start
        u = max(0, age / (end - start))
        a = smooth(age / (0.92 if row in (-1, -2) else 0.115)) * smooth(
            (end - t) / (0.52 if row in (-1, -2) else 0.09)
        )
        scale = 1.0
        offset = -0.025 * (1 - smooth(age / 0.23))
        if row == 57:
            a *= smooth((235.83 - t) / 0.42)
        if row == 8:
            a *= smooth((56.45 - t) / 0.41)
        if stage:
            scale = 0.955 + 0.076 * u - 0.065 * (1 - smooth(age / 0.27))
        if row == -2:
            scale, offset = 1.0, 0.0
        shine = 1.49 * (age - 0.38) / 1.4 if stage and row != -2 else 0.0
        shade = -0.88 * a if row in (-1, -2) else (0.78 if stage else 0.97)
        return self.studio.render(min(t, 240.43), (*shot, shade), art, (a, scale, offset, shine), page)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("folder", type=Path)
    ap.add_argument("--width", type=int, default=1280)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--start", type=float, default=0)
    ap.add_argument("--end", type=float, default=246)
    ap.add_argument("--out", default="review.mp4")
    ap.add_argument("--still", type=float, nargs="+")
    args = ap.parse_args()
    w = args.width
    h = w * 9 // 16
    film = Film(args.folder, w, h)
    if args.still:
        for t in args.still:
            film.studio.save(args.folder / f"proof{t:g}.png", film.frame(t))
    else:
        fps = args.fps
        path = args.folder / args.out
        n = round(fps * (args.end - args.start))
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
                "-ss",
                str(args.start),
                "-t",
                str(n / fps),
                "-i",
                str(args.folder / "film.wav"),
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
                "-movflags",
                "+faststart",
                str(path),
            ],
            stdin=subprocess.PIPE,
        ) as enc:
            begin = time.monotonic()
            for i in range(n):
                enc.stdin.write(film.frame(args.start + i / fps))
                if i % 600 == 0:
                    print(i, n, round(time.monotonic() - begin, 2), flush=True)
            enc.stdin.close()
            if enc.wait():
                raise RuntimeError("ffmpeg")
