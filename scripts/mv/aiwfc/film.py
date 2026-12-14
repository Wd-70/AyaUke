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

# Each take owns the entire camera move including the overlap under an illustration.
# Keys are (seconds, eye, focus, vertical FOV). Ease widths are in seconds.
M = "mantel"
T = "town"
S = "stage"


def ramp(x, width):
    """Integral of smoothstep over a velocity change centred on x=0."""
    if width == 0:
        return max(0, x)
    if x <= -width:
        return 0.0
    if x >= width:
        return x
    u = (x + width) / (2 * width)
    return width * u**3 * (2 - u)


class Take:
    def __init__(self, name, lights, warm, *keys, intro=0, outro=0, bends=()):
        self.name, self.lights, self.warm = name, lights, warm
        self.start, self.end = keys[0][0], keys[-1][0]
        times = np.array([k[0] for k in keys], dtype=float)
        positions = np.array([(*eye, *focus, fov) for _, eye, focus, fov in keys], dtype=float)
        self.first = positions[0]
        # Cut on motion by default. Only explicit fades ramp from or to rest.
        times[0] += intro / 2
        times[-1] -= outro / 2
        widths = (intro / 2, *bends, outro / 2)
        assert len(widths) == len(keys)
        assert np.all(np.diff(times) >= np.add(widths[1:], widths[:-1]))
        velocity = np.diff(positions, axis=0) / np.diff(times)[:, None]
        changes = np.diff(velocity, axis=0, prepend=np.zeros((1, 7)), append=np.zeros((1, 7)))
        self.curves = list(zip(times, widths, changes))

    def camera(self, t):
        # Blend velocity vectors, including aim and zoom. No stops at internal knots.
        pose = self.first.copy()
        for knot, width, change in self.curves:
            pose += change * ramp(min(t, self.end) - knot, width)
        return pose[:3], pose[3:6], pose[6]


takes = [
    Take(
        M,
        0.32,
        0.3,
        (0, (-2.4, 2.7, 8.6), (0, 1.63, 0), 40),
        (9.48, (-0.48, 1.86, 6.85), (0, 1.76, 0), 39),
        intro=0.74,
    ),
    Take(
        M,
        0.64,
        0.23,
        (9.48, (2.7, 2.2, 6.2), (0.2, 1.78, 0), 42),
        (15.94, (1, 1.9, 5.1), (0.27, 1.68, 0), 39),
    ),
    Take(
        M,
        0.8,
        0.38,
        (20.17, (1.42, 2.13, 3.37), (0.02, 1.14, 0.56), 27),
        (23.48, (0.73, 1.3, 3.84), (0.14, 1.34, 0.6), 28),
        (26.68, (-0.17, 2.67, 3.86), (0.35, 2.74, 0), 26),
        bends=(1.45,),
    ),
    Take(
        T,
        0.21,
        0.1,
        (26.68, (-2.2, 7.3, -16), (0, 8, -22), 34),
        (31.28, (1.1, 8.66, -14), (0, 8.64, -22), 41),
    ),
    Take(
        T,
        0.53,
        0.07,
        (36.04, (-4.1, 8.1, 11), (-6, 7.6, -5), 45),
        (41.72, (3.9, 12, -3), (-4.5, 10.5, -29), 41),
    ),
    Take(
        T,
        0.96,
        0.11,
        (41.72, (-2.72, 7, -23.95), (-5.5, 6.24, -31), 39),
        (47.97, (-4.79, 7.6, -25), (-5.5, 6.37, -31), 34),
    ),
    Take("pendant", 1.0, 0.5, (47.97, (0, 0, 9), (0, -0.54, 0), 44), (56.45, (0, 0, 8.65), (0, -0.5, 0), 40)),
    Take(
        S,
        0.92,
        0.63,
        (56.45, (-1, 4, 14), (0, 3.3, 0), 52),
        (59.68, (0, 3, 9), (0, 3.6, 0), 51),
    ),
    Take(
        T,
        0.7,
        0.34,
        (59.68, (1.12, 1.7, 30), (0, 3.6, 13), 56),
        (66.73, (-0.87, 2.3, 16), (0, 4, 0), 52),
    ),
    Take(
        S,
        0.84,
        0.35,
        (79.05, (1.65, 3.3, 11), (0, 3.61, 0), 47),
        (85.24, (-1.6, 3.98, 10.7), (0, 3.21, 0), 50),
    ),
    Take(
        T,
        0.72,
        0.38,
        (85.24, (-3.7, 4.5, -9), (0, 4.5, -22), 51),
        (91.55, (3, 4.6, -13), (0, 5.2, -22), 55),
        (94.84, (3.2, 7.2, -12), (0, 9.3, -22), 48),
        bends=(1.55,),
    ),
    Take(
        S,
        0.91,
        0.48,
        (94.84, (-4.2, 4.95, 12.7), (0, 3.4, 0), 48),
        (101.22, (-1.1, 3.1, 9.8), (0.18, 3.3, 0), 51),
    ),
    Take(
        T,
        0.86,
        0.38,
        (101.22, (0.33, 1.1, -14), (0.3, 1.05, -18), 42),
        (104.48, (1.86, 1.62, -15), (0.23, 2.14, -18), 51),
    ),
    Take(
        "rail",
        0.96,
        0.11,
        (104.48, (-10, 1.2, 13), (-24, 1.82, 0), 39),
        (111.1, (0.56, 3.6, 14), (-3, 2.1, 0), 38),
    ),
    Take(
        "rail",
        0.99,
        0.17,
        (124.03, (38, -1.25, 13), (35, 2.7, 0), 51),
        (130, (52, -1.33, 14), (47, 2, 0), 45),
    ),
    Take(
        "bonbon",
        1.0,
        0.5,
        (130, (0, 0, 12.9), (0, -2.43, 0), 43),
        (139.27, (0, 0, 12.35), (0, -2.42, 0), 42),
    ),
    Take(
        T,
        0.98,
        0.14,
        (149.86, (-3, 9, 26), (0, 1, -3), 61),
        (156.44, (2, 14, 7), (0, 4, -23), 56),
    ),
    Take(
        T,
        0.9,
        0.27,
        (171.9, (3.6, 2.5, -4), (0.85, 3, -16), 62),
        (175.39, (1.55, 3.9, -8.8), (0.45, 5.6, -22), 52),
    ),
    Take(
        T,
        0.64,
        0.08,
        (193.8, (-3.15, 3.95, 29), (1.5, 4.35, 16), 57),
        (202.41, (0.22, 2.32, 2), (0, 4, -22), 50),
        (213.7, (2.98, 16.4, -9), (0, 14.4, -22), 64),
        (217.21, (2.12, 17.54, -6.43), (-0.32, 11.45, -22), 61),
        bends=(2.35, 1.88),
    ),
    Take(
        M,
        0.93,
        0.34,
        (228.48, (0.47, 2.63, 4.56), (0.35, 2.65, 0), 25),
        (235.83, (-0.28, 1.9, 6.64), (0, 1.86, 0), 39),
        (245.35, (-1.43, 2.06, 9.11), (0, 1.7, 0), 41),
        bends=(2.52,),
        intro=1.45,
        outro=6.65,
    ),
]
cuts = [s.start for s in takes]


def smooth(x):
    u = max(0, min(1, x))
    return u * u * (3 - 2 * u)


def scene(t):
    take = takes[bisect.bisect_right(cuts, t) - 1]
    lights = take.lights
    beat = (0.5 + 0.5 * cos((t - 0.18) * 2 * pi / 0.4)) ** 3 if t > 56.44 else 0.0
    beat *= 1 - smooth((t - 213.7) / 15.73)
    flare = 0.0
    fade = smooth((t + 0.05) / 1.35) * smooth((245.85 - t) / 1.23)
    if t < 9.48:
        lights = 0.04 + 0.84 * smooth((t - 2.48) / 5.0)
    if 193.8 <= t < 202.41:
        lights = 0.64 - 0.61 * smooth((t - 199.45) / 2.9)
    if 202.41 <= t < 217.21:
        lights = 0.03 + 0.97 * smooth((t - 203.79) / 1.39)
    if 149.86 <= t < 156.44:
        lights = 0.06 + 0.94 * smooth((t - 149.86) / 5.06)
    for hit in [26.68, 56.5, 94.84, 139.27, 174.82, 204.19, 229.43]:
        flare += 0.24 * math.exp(-(((t - hit) / 0.23) ** 2))
    fold = 0.0
    for left, right in [(56.49, 57.41)]:
        fold += smooth((t - left) / 0.39) * smooth((right - t) / 0.38)
    return (
        take.name,
        *take.camera(t),
        lights,
        take.warm,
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
        a = smooth(age / (1.53 if row == -2 else 0.92 if row == -1 else 0.115)) * smooth(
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
        if t >= 235.31:
            shade = 0.97 * smooth((235.83 - t) / 0.52) - (0.88 * a if row == -2 else 0)
        return self.studio.render(t, (*shot, shade), art, (a, scale, offset, shine), page)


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
