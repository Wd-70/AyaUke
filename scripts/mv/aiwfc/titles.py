"""Create alpha plates from the project lyric export, never from speech recognition."""

import itertools
import json
from functools import lru_cache

from PIL import Image, ImageDraw, ImageFilter, ImageFont

# Phrase boundaries in clip seconds. No source-file padding.
TIMES = [
    9.48,
    15.37,
    20.17,
    23.48,
    26.68,
    31.28,
    36.04,
    41.72,
    52.04,
    59.68,
    62.82,
    66.36,
    69.28,
    72.48,
    75.72,
    79.05,
    82.08,
    85.24,
    88.42,
    91.55,
    94.84,
    98.13,
    101.22,
    104.48,
    107.67,
    111.1,
    114.05,
    117.23,
    120.46,
    124.03,
    126.85,
    130,
    133.21,
    136.37,
    139.27,
    142.89,
    146.04,
    149.86,
    152.43,
    156.44,
    158.91,
    162.57,
    165.82,
    168.33,
    171.9,
    174.82,
    178.03,
    181.58,
    184.46,
    187.45,
    190.53,
    193.8,
    197.29,
    204.1,
    210.57,
    216.64,
    223.03,
    229.43,
]


def cues(folder):
    lines = json.loads((folder / "db.json").read_text("utf8")).splitlines()
    assert len(lines) == 43
    words = [l.split() for l in lines]

    def split(i, *cuts):
        w = words[i]
        return [" ".join(w[a:b]) for a, b in zip((0,) + cuts, cuts + (len(w),))]

    a = lines[:7] + split(7, 6) + lines[8:19] + split(19, 6) + split(20, 2) + lines[21:28]
    a += split(28, 7, 13, 18)
    a[-1] += " " + " ".join(words[29][:6])
    a += [" ".join(words[29][6:7]), words[29][-1]] + split(30, 5) + split(31, 5) + split(32, 4)
    a[-1] += " " + words[33][0]
    a += split(33, 1, 11)[1:]
    a[-1] = a[-1].lstrip("- ")
    a += lines[34:41] + split(41, 7)
    a += [" ".join(words[42][:-1])] * 4
    assert len(a) == len(TIMES)
    if (folder / "timing.json").exists():
        times = json.loads((folder / "timing.json").read_text("utf8"))
        if (
            len(times) != len(a)
            or not (0 <= times[0] < times[-1] < 235.83)
            or not (times[8] < 56.45 < times[9])
            or not all(l < r for l, r in itertools.pairwise(times))
        ):
            raise ValueError("timing.json does not match the 58 ordered phrases")
    else:
        times = TIMES
    return list(zip(times, a))


@lru_cache(None)
def font(kind, size):
    if kind == "korean":
        face = ImageFont.truetype("C:/Windows/Fonts/NotoSerifKR-VF.ttf", size)
        face.set_variation_by_axes([650])
        return face
    family = {
        "script": "GreatVibes-Regular",
        "roman": "SortsMillGoudy-Regular",
        "caps": "JosefinSans-Bold",
        "italic": "georgiai",
        "brush": "Playball-Regular",
    }[kind]
    return ImageFont.truetype("C:/Windows/Fonts/" + family + ".ttf", size)


def korean(folder):
    lines = (folder / "ko.txt").read_text("utf-8-sig").splitlines()
    if len(lines) != len(TIMES) or any(not s.strip() for s in lines):
        raise ValueError("Expected one Korean line per approved cue")
    return lines


def plate(width, height, row, text, stage, translation=""):
    img = Image.new("RGBA", (width, height))
    k = width / 1280
    d = ImageDraw.Draw(img)

    def line(x, y, s, face, pt, fill="#ffefbf", outline=0, spacing=0, maxw=1120):
        f = font(face, round(pt * k))
        sw = f.getlength(s) / k + (len(s) - 1) * spacing
        if sw > maxw:
            f = font(face, round(pt * k * maxw / sw))
            sw = f.getlength(s) / k + (len(s) - 1) * spacing
        l = x - sw / 2
        top, bottom = f.getbbox(s)[1::2]
        for ch in [s] if spacing == 0 else s:
            d.text(
                (round(k * l), round(y * k - (bottom + top) / 2)),
                ch,
                font=f,
                fill=fill,
                stroke_width=round(outline * k),
                stroke_fill="#482037",
            )
            l += f.getlength(ch) / k + spacing

    def star(x, y, r):
        d.polygon(
            [
                (round((x + a * r) * k), round((y + b * r) * k))
                for a, b in [
                    (0, -1),
                    (0.22, -0.2),
                    (0.8, 0),
                    (0.22, 0.2),
                    (0, 1),
                    (-0.22, 0.2),
                    (-0.8, 0),
                    (-0.22, -0.2),
                ]
            ],
            fill="#ffdd84",
        )

    if row == -3:
        line(640, 330, "AyaUke", "script", 187, "#ffefbd", 2)
        line(640, 461, "L I V E   C O V E R", "caps", 21)
    elif row == -1:
        line(640, 251, "ALL I WANT FOR", "caps", 24, spacing=9)
        line(630, 378, "Christmas", "script", 214, "#fff1bb", 2)
        line(640, 510, "IS YOU", "caps", 32, spacing=11)
        for side in [-1, 1]:
            star(640 + side * 128, 510, 11)
    elif row == -2:
        line(640, 260, "MARIAH CAREY", "caps", 19, spacing=7)
        line(640, 364, "All I Want for Christmas Is You", "script", 91, "#fff3d5", 1)
        line(640, 463, "AYA UKE    /    LIVE COVER", "caps", 22, spacing=5)
        line(640, 532, "2025.11.30", "roman", 24, spacing=4)
    elif stage:
        s = text.rstrip(".")
        if row in (8, 21, 35, 53):
            line(640, 324, s, "script", 239, "#fff0b7", 2, maxw=550)
        else:
            w = s.split()
            cut = 0 if len(w) < 4 else (len(w) + 1) // 2
            if cut:
                line(640, 244, " ".join(w[:cut]).upper(), "caps", 34, "#ffde96", 1, 3, 570)
            line(640, 363 if cut else 320, " ".join(w[cut:]), "brush", 105, "#fff5d7", 2, 0, 625)
            star(640, 467, 14)
    else:
        line(640, 587, text, "italic", 42, "#fffaef", 1, maxw=1090)
    if row >= 0:
        line(
            640,
            646 if not stage else 573,
            translation,
            "korean",
            34 if not stage else 38,
            "#ffe4ad",
            1,
            maxw=1060,
        )
    shadow = img.getchannel("A").filter(ImageFilter.GaussianBlur(6 * k))
    shade = Image.new("RGBA", img.size, "#180b28")
    shade.putalpha(shadow.point(lambda x: min(244, x * 2.5)))
    return Image.alpha_composite(shade, img).convert("RGBa").tobytes()
