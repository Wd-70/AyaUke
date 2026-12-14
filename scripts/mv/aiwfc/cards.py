"""Illustrated inserts. Draw the print in 1280×720 coordinates at output resolution."""

from functools import lru_cache
from math import cos, pi, sin
from random import Random

import numpy as np
import skia as sk

GOLD = "efb954"
MILK = "fff1cc"
INK = "182544"
RED = "bf2645"
TEAL = "107374"
PINE = "13414b"
ROSE = "ef5660"
SEEDS = [(Random(i).random(), Random(701 + i).random(), Random(5021 + i).random()) for i in range(200)]


def ease(v):
    v = min(1, max(0, v))
    return v * v * (3 - 2 * v)


def color(code, a=1):
    return (int(255 * min(1, max(a, 0))) << 24) | int(code, 16)


@lru_cache(512)
def paint(s, w=0):
    p = sk.Paint(AntiAlias=True, Color=color(s))
    if w:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(w)
        p.setStrokeCap(sk.Paint.kRound_Cap)
        p.setStrokeJoin(sk.Paint.kRound_Join)
    return p


def grad(y, z, *colors):
    return sk.Paint(
        AntiAlias=True, Shader=sk.GradientShader.MakeLinear([(0, y), (0, z)], [color(s) for s in colors])
    )


def ink(s, w=0):
    return paint(s, w) if isinstance(s, str) else s


class Print:
    def __init__(self, width, height):
        self.pixels = np.empty((height, width, 4), dtype=np.uint8)
        self.surface = sk.Surface.MakeRasterDirect(
            sk.ImageInfo.Make(width, height, sk.kRGBA_8888_ColorType, sk.kPremul_AlphaType), self.pixels
        )
        self.c = self.surface.getCanvas()
        self.c.scale(width / 1280, height / 720)

    def at(self, x, y, angle=0, s=1, sy=None):
        self.c.save()
        self.c.translate(x, y)
        if angle:
            self.c.rotate(angle)
        self.c.scale(s, s if sy is None else sy)

    def back(self):
        self.c.restore()

    def box(self, x, y, w, h, s, r=0, line=0):
        self.c.drawRoundRect(sk.Rect.MakeXYWH(x, y, w, h), r, r, ink(s, line))

    def oval(self, x, y, w, h, s, line=0):
        self.c.drawOval(sk.Rect.MakeXYWH(x - w, y - h, w * 2, h * 2), ink(s, line))

    def path(self, pts, s, line=0):
        # Pairs draw lines, quartets quadratic curves and sextets cubic curves.
        p = sk.Path().moveTo(*pts[0])
        for v in pts[1:]:
            if len(v) == 2:
                p.lineTo(*v)
            elif len(v) == 4:
                p.quadTo(*v)
            else:
                p.cubicTo(*v)
        if not line:
            p.close()
        self.c.drawPath(p, ink(s, line))

    def glint(self, x, y, r, s=MILK):
        self.path(
            [
                (x - r, y),
                (x, y - 1, x, y - 1.34 * r),
                (x + 1, y, x + r, y),
                (x, y + 1, x, y + 1.34 * r),
                (x - 1, y, x - r, y),
            ],
            s,
        )

    def glow(self, x, y, r, s, a):
        self.c.drawCircle(
            x, y, r, sk.Paint(Shader=sk.GradientShader.MakeRadial((x, y), r, [color(s, a), color(s, 0)]))
        )

    def heart(self, x, y, r, s):
        self.at(x, y, 0, r / 100)
        self.path(
            [
                (0, 91),
                (-24, 68, -110, 11, -96, -39),
                (-86, -89, -22, -84, 0, -42),
                (32, -91, 93, -79, 97, -35),
                (106, 8, 25, 74, 0, 91),
            ],
            s,
        )
        self.back()

    def snow(self, t, n=95, s=MILK):
        for a, b, r in SEEDS[:n]:
            x = (a * 1400 + sin(t * 0.9 + 14 * b) * 22 + t * 11) % 1400 - 60
            y = (b * 800 + t * (13 + 35 * r)) % 800 - 40
            if r > 0.95:
                self.glint(x, y, 5 + 3 * cos(t * 2 + b * 16), s)
            else:
                self.c.drawCircle(x, y, 1.05 + 2.3 * r, paint(s))

    def spray(self, x, y, a, size, fruit=True):
        self.at(x, y, a, size)
        self.path([(0, 0), (10, -40, 0, -133)], GOLD, 2)
        for j in range(4):
            for side in [-1, 1]:
                self.at(4, -18 - j * 28, side * (53 - j * 6), 1 - j * 0.075)
                self.path(
                    [(0, 0), (-18, -13, -15, -42, 0, -54), (17, -37, 15, -13, 0, 0)],
                    [PINE, TEAL, "459583", "9db978"][(j + int(side > 0)) % 4],
                )
                self.path([(0, -2), (0, -39)], "e3ca8e", 1.4)
                self.back()
        if fruit:
            for k, (dx, dy) in enumerate([(4, -42), (-10, -28), (10, -19)]):
                self.oval(dx, dy, 11, 11, RED if k == 1 else ROSE)
                self.oval(dx - 3, dy - 4, 3, 2, MILK)
        self.back()

    def ribbon(self, x, y, r, angle=0):
        self.at(x, y, angle, r)
        for d in (-1, 1):
            self.at(0, 0, 0, d, 1)
            self.path(
                [(0, 0), (19, 12, 27, 87, 82, 106), (48, 102), (38, 128), (11, 88, 29, 72, 0, 0)], "a31f42"
            )
            self.path([(0, 0), (78, -96, 112, 16, 72, 16), (46, 24, 21, 3, 0, 0)], "ee4052")
            self.path([(0, 0), (48, -28, 74, -16, 74, 3), (70, 18, 51, 11, 0, 0)], "9d193a")
            self.path([(3, -3), (43, -45, 64, -35)], "ff996e", 3)
            self.back()
        self.oval(0, 0, 17, 16, RED)
        self.oval(-4, -5, 9, 7, ROSE)
        self.back()

    def bird(self, x, y, t, size=1, partner=False, flight=0, lean=0, doze=False):
        # Local origin at the breast. The feet plant on the branch at y+92.
        side = -1 if partner else 1
        plum, wing, bib, tip = (
            ("335986", "193962", "f9cd78", "719db2") if partner else ("a83439", "81243c", "ef5635", "ee9561")
        )
        self.at(x, y, 0, side * size, size)
        if not flight:
            for x0 in [-27, 14]:
                self.path([(x0, 51), (x0 - 4, 92), (x0 + 11, 92)], INK, 5)
                self.path([(x0 - 4, 92), (x0 - 14, 94)], INK, 4)
        self.at(0, 68, -5 * flight + 2 * sin(t * 2), 1, 1 + 0.018 * cos(t * 3))
        self.at(0, -68)
        for i in range(3):
            self.at(-53, 21, -8 + i * 11 + sin(3 * t) * 6)
            self.path([(0, -12), (-137, -13), (-117, 16), (0, 27)], wing if i != 1 else plum)
            self.path([(-114, -2), (-27, 5)], tip, 2)
            self.back()
        self.path(
            [
                (-106, 9),
                (-84, -55, -41, -64, 2, -64),
                (91, -69, 110, 45, 32, 70),
                (-23, 89, -74, 58, -106, 9),
            ],
            grad(-29, 80, plum, MILK, "e6b46e"),
        )
        self.oval(37, 0, 55, 58, bib)
        self.at(30, -49, lean + 5 * sin(t * 2.2))
        self.oval(0, 0, 64, 59, plum)
        self.oval(20, 14, 49, 47, bib)
        self.path([(-33, -45), (-66, -83, -33, -64, 1, -54), (-7, -77, 15, -62, 24, -51)], plum)
        self.path([(61, -2), (99, 7), (61, 15)], "c5792e")
        self.path([(61, -2), (99, 7), (61, 6)], "ffcc56")
        if doze or (t + 0.7 * partner) % 3.78 < 0.14:
            self.path([(16, 0), (27, 11, 39, -1)], INK, 4)
        else:
            self.oval(28, -3, 12, 13, MILK)
            self.oval(30, -4, 10, 11, "211934")
            self.oval(33, -9, 3, 3, "ffffff")
        self.oval(29, 19, 11, 5, ROSE if partner else "ff9865")
        self.path([(-38, -21), (-7, -53, 38, -30)], tip, 4)
        self.back()
        self.path(
            [(-49, -39), (-10, -4, 49, -8, 93, -26), (89, -3), (35, 24, -11, 14, -49, -16)],
            TEAL if not partner else RED,
        )
        self.path([(-39, -22), (21, 15, 85, -12)], GOLD, 3)
        self.at(-19, -6, 24 + cos(t * 2) * 5 + flight * (-51 + 45 * cos(t * 8)))
        self.path([(9, 2), (-27, -73, -101, -42, -140, -34), (-114, 4, -25, 67, 9, 2)], wing)
        for j in range(4):
            self.path([(-24, -16 + 8 * j), (-50, -23 + 12 * j, -104 + 12 * j, -27 + 10 * j)], tip, 3)
        self.path([(-3, 0), (-14, -17, -31, -12, -41, -8), (-24, 8, -16, 13, -3, 0)], plum)
        self.back()
        self.back()
        self.back()
        self.back()

    def pines(self, t, y, depth, speed, s):
        for j in range(21):
            _a, _b, r = SEEDS[j + 8]
            x = (j * 90 - t * speed) % 1890 - 280
            h = (117 + 210 * r) * depth
            z = y + 48 * cos(x * 0.0053)
            for i in range(3):
                k = h * (0.19 + i * 0.064)
                tip = z - h * (1 - i * 0.25)
                self.path(
                    [(x, tip), (x - k, tip + h * 0.48), (x, tip + h * 0.42), (x + k, tip + h * 0.48)], s
                )

    def hills(self, t, speed=1, dawn=False):
        self.box(
            0,
            0,
            1280,
            720,
            grad(
                0,
                670,
                *(
                    ("643d67", "e28174", "ffd88d", "fff6cd")
                    if dawn
                    else ("141837", "27508b", "56a5af", "ffce94")
                ),
            ),
        )
        for i, (a, b, r) in enumerate(SEEDS[:92]):
            self.glint((a * 1400 - t * speed * 3) % 1400, b * 471, 1 + r * (3 + 2 * sin(t * 2 + 72 * a)))
        self.glow(869, 211, 365, "fff1cb", 0.43)
        self.oval(869, 211, 119, 119, "fff0b7")
        for j, s in enumerate(["746081" if dawn else "416891", "673f60" if dawn else "254271"]):
            for i in range(8):
                x = (i * 328 + 112 * j - t * speed * (9 + j * 9)) % 2624 - 505
                y = 202 + 147 * j + 73 * sin(i * 7.97)
                self.path([(x - 396, 718), (x, y), (x + 420, 718)], s)
                self.path(
                    [
                        (x, y),
                        (x + 105, y + (718 - y) / 4),
                        (x + 38, y + 79),
                        (x + 26, y + 124),
                        (x - 18, y + 63),
                        (x - 94, y + (718 - y) * 0.24),
                    ],
                    "ffdbab" if dawn else "b3d6da",
                )
        self.pines(t, 577, 0.57, 43 * speed, "432947" if dawn else "173554")
        self.pines(t, 728, 1.16, 125 * speed, "251e38" if dawn else "10233b")

    def bough(self, t, final=False):
        u = ease(t / 5) if final else t / 4.8
        self.hills(t, 0.085, final)
        self.snow(t, 108)
        self.at(
            640 + (u - 0.5) * (-47 if final else 96), 397, 0, 1.11 - 0.125 * u if final else 0.97 + 0.12 * u
        )
        self.path(
            [(-872, 64), (-285, 64, 16, 99, 879, 30), (800, 92), (240, 128, -242, 125, -872, 175)], "351f32"
        )
        self.path([(-862, 51), (-221, 50, -19, 94, 882, 16), (858, 50), (12, 132, -420, 80, -846, 105)], MILK)
        for side in (-1, 1):
            for j in range(6):
                self.spray(side * (309 + 70 * j), 78, -side * (29 + 36 * sin(j * 2.8)), 1.11 + cos(j) * 0.29)
                self.spray(side * (340 + 74 * j), 90, side * 132, 1.14)
        if final:
            k = ease((t - 1.15) / 3.7)
            self.bird(-146 + 37 * k, -14 - 30 * sin(pi * k), t + 2, 1.12, lean=19 * k, doze=t > 8.8)
            self.bird(
                512 - 403 * k,
                -14 - 168 * sin(pi * k) - 55 * (1 - k),
                t + 0.42,
                1.10,
                True,
                1 - k,
                18 * k,
                doze=t > 8.6,
            )
            if t > 4.8:
                q = ease((t - 4.8) / 1.2)
                self.heart(0, -148 - 13 * sin(t), 38 * q, RED)
                for j in range(9):
                    a = j * 2 * pi / 9
                    self.glint(cos(a) * 90 * q, -151 + sin(a) * 58 * q, 6 + 4 * sin(j + t * 3))
        else:
            self.bird(-84, -41, t, 1.34, lean=-11 + 19 * sin(t * 1.5))
            self.heart(116, -139 - 12 * cos(t * 2), 31 * ease((t - 0.84) / 0.7), ROSE)
        self.back()
        for i in range(12):
            self.spray(10 + i * 119, -20, 149 + 29 * cos(i * 2.2 + 0.18 * t), 1.14 + 0.38 * cos(i * 1.2))
        self.snow(t + 10, 27)

    def flight(self, t):
        self.hills(t, 1.13)
        self.snow(t, 120)
        # Two travelling waves intertwine behind the bird as the notes climb.
        for side in [-1, 1]:
            pts = []
            for j in range(72):
                x = j * 13 - 140
                y = 279 + 74 * sin(t * 1.38 - x * 0.005) + side * 54 * sin(x * 0.015 - 2 * t)
                pts.append((x, y))
                if (j + int(t * 14)) % 6 == 0:
                    self.glint(x, y, 6, GOLD)
            self.path(pts, MILK if side == -1 else ROSE, 3)
        x = 755 + 71 * cos(t * 0.9)
        self.bird(x, 279 + 74 * sin(t * 1.38 - x * 0.005), t, 1.04, flight=1)
        self.pines(t, 859, 1.82, 420, "0f1f36")

    def constellation(self, t):
        self.box(0, 0, 1280, 720, grad(0, 750, "131738", "333363", "914571"))
        self.glow(640, 326, 525, "e87586", 0.36)
        for x, y, r in SEEDS:
            self.glint(x * 1280, y * 720, 1 + (r**4) * 6 * (1 + 0.69 * sin(t * 2 + x * 100)))
        self.at(640, 292, 0, 0.75 + 0.29 * t / 8.48)
        pts = []
        for i in range(39):
            v = i * pi / 19
            x = 246 * sin(v) ** 3
            y = -(13 * cos(v) - 5 * cos(2 * v) - 2 * cos(3 * v) - cos(4 * v)) * 14
            pts.append((x, y))
        for sign in [-1, 1]:
            self.at(0, 0, 0, sign, 1)
            for j in range(19):
                a, b = pts[j], pts[j + 1]
                k = ease(t / 4.02) * 19 - j
                if k < 0:
                    break
                k = min(1, k)
                x, y = a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])
                self.path([a, (x, y)], GOLD, 2)
                self.glow(x, y, 46, "ffaa53", 0.49)
                self.glint(x, y, (21 if k < 1 else 7) + 3 * cos(j + t * 3))
            self.back()
        for i in range(22):
            ang = i * pi / 11
            p = ease((t - 4.04) / 2.6)
            self.glint(cos(ang) * (270 + p * 380), sin(ang) * (230 + p * 203), p * (9 + 6 * sin(3 * t + i)))
        self.glow(0, 14, 205, "ff5261", 0.52 * ease((t - 4.02) / 1.17))
        self.back()

    def gift(self, x, y, w, h, s, angle=0):
        self.at(x, y, angle, w / 200)
        height = h * 200 / w
        self.box(-96, 0, 192, height, s, 5)
        for i in range(7):
            for j in range(int(height / 28)):
                self.glint(-83 + i * 28, j * 28 + 14, 4, MILK)
        self.box(-105, 0, 210, 37, s, 5)
        self.box(-96, 34, 192, 6, "762541")
        self.box(-16, 0, 32, height, GOLD)
        self.ribbon(0, 0, 0.65)
        self.back()

    def wrapping(self, t):
        self.box(0, 0, 1280, 720, grad(0, 720, "ffdda1", "ec9876", "c34249"))
        for j in range(11):
            for i in range(23):
                self.glint(i * 60 + (j % 2) * 30, j * 62, 6, MILK)
        for i in range(16):
            self.at(i * 117 - 145, 55, 4 + 9 * sin(t * 2 + i), 1.4)
            self.spray(0, 0, 180, 0.92)
            self.back()
        for i in range(9):
            x = 21 + (i * 191 - 58 * t + 320) % 1719 - 159
            lift = 1 - ease((t - i * 0.11) / 0.5)
            v = sin((t * 2.5 - i * 0.38) * pi)
            self.gift(
                x,
                321 + 55 * cos(i * 9) + 647 * lift - 43 * max(0, v) ** 2,
                186,
                225,
                [TEAL, RED, INK][i % 3],
                9 * cos(t * 3 + i),
            )
        self.snow(t, 44)

    def hearth(self, t):
        self.box(0, 0, 1280, 720, grad(0, 700, "361931", "9d3236", "442039"))
        for i in range(28):
            self.box(i * 48, 0, 9, 720, "762539")
        self.box(128, 88, 1024, 600, "c07444", 9)
        self.box(159, 129, 962, 570, "71243a", 7)
        self.box(271, 187, 738, 554, "28172d", 108)
        self.glow(640, 475, 426, "eb4b1d", 0.73)
        for i in range(12):
            x = 382 + i * 46
            f = sin(t * 6 + i * 4)
            y = 341 + f * 40 + 70 * cos(i * 1.4)
            self.path(
                [(x - 55, 578), (x - 59, 480, x + 45 * f, 441, x + 45 * f, y), (x + 96, 464, x + 41, 562)],
                ["ff6c27", "ee392d", "ffb433"][i % 3],
            )
            self.oval(x, 555, 42, 93 + 28 * f, "ffda62")
        for i in range(2):
            self.at(637, 553, (-1) ** i * 8)
            self.box(-290, -23, 580, 55, "61213a", 24)
            self.path([(-261, -5), (254, -5)], "b64d2d", 4)
            self.back()
        self.box(37, 87, 1206, 70, "fab362", 9)
        self.box(35, 136, 1210, 10, "993c40")
        for i in range(14):
            self.spray(109 * i, 95, 63 * sin(i * 9), 1.26)
        for i in range(3):
            self.at(261 + i * 363, 137, 15 * sin(t * 3.93 + i * 1.72), 0.96)
            s = [RED, TEAL, "c33948"][i]
            self.path(
                [
                    (-77, 0),
                    (77, 0),
                    (76, 194),
                    (169, 184, 187, 289, 102, 296),
                    (-21, 296),
                    (-83, 282, -77, 216),
                ],
                s,
            )
            self.box(-91, 0, 182, 69, MILK, 15)
            self.oval(128, 244, 45, 49, MILK)
            for j in range(5):
                self.path([(-75 + j * 30, 120), (-60 + j * 30, 100), (-45 + j * 30, 120)], GOLD, 7)
            for k in range(6):
                self.at(0, 180, 60 * k)
                self.path([(0, 0), (0, -46)], MILK, 4)
                self.path([(-10, -33), (0, -23), (10, -33)], MILK, 4)
                self.back()
            self.back()
        self.snow(t, 20, GOLD)

    def sprig(self, t):
        self.box(0, 0, 1280, 720, grad(0, 720, "0d2a38", "146259", "0e263b"))
        for a, b, r in SEEDS[:54]:
            self.glow(a * 1280, b * 720, 18 + 64 * r, GOLD, 0.15 + 0.12 * cos(t + a * 32))
        self.snow(t, 74)
        self.at(640, -33, 7 * sin(1.94 * t), 1 + 0.036 * t)
        self.path([(0, 0), (0, 152)], GOLD, 4)
        for i in range(-3, 4):
            self.at(0, 141, 18 * i + 5 * cos(2 * t + i), 1)
            self.path([(0, 0), (24, 125, -3, 216)], "a6bd77", 5)
            for j in range(3):
                for d in [-1, 1]:
                    self.at(5, 65 + 68 * j, d * (35 + 6 * cos(i * 4 + j)), 1)
                    self.path(
                        [(0, 0), (-12, 28, -34, 115, 3, 105), (32, 101, 13, 31, 0, 0)],
                        ["488558", "80ac68", "aabb6f"][(i + 3 + j) % 3],
                    )
                    self.path([(0, 0), (0, 82)], GOLD, 1.5)
                    self.back()
            for j in range(3):
                x, y = (22 * cos(j * 2), 162 + 16 * sin(j * 2))
                self.oval(x, y, 13, 13, "f8e9b6")
                self.oval(x - 4, y - 4, 5, 5, "ffffff")
            self.back()
        self.ribbon(0, 139, 1.39)
        self.back()
        self.path([(0, 459), (640, 579, 1280, 459)], GOLD, 6)
        self.bird(344, 440 - 29 * abs(sin(t * pi * 1.25)), t, 0.72, lean=-12)
        self.spray(83, 473, 35, 1.18)
        self.spray(1189, 473, -35, 1.18)

    def mail(self, t):
        self.box(0, 0, 1280, 720, grad(0, 720, "247976", "185255", "13374a"))
        for j in range(26):
            x = j * 58 - 120 + 32 * sin(0.7 * t)
            self.path([(x, 0), (x + 220, 720)], "226260", 3)
        for j in range(4):
            self.spray(80 + 379 * j, 15, 147 + 16 * j, 1.38)
        self.at(637, 328, -9 + 12 * ease(t / 5), 0.88 + 0.13 * t / 6.8)
        self.box(-356, -186, 740, 432, "102c39", 19)
        self.box(-370, -209, 740, 420, "d39661", 9)
        # A single hinged flap passes edge-on only after the sheet is inside.
        k = ease((t - 2.71) / 0.98)
        tip = -209 - 269 * cos(k * pi)
        flap = [(-370, -209), (0, tip), (370, -209)]
        if k < 0.5:
            self.path(flap, "eb925b")
            self.path(flap, "cb895a", 3)
        y = -332 + 208 * ease((t - 1.2) / 1.47)
        self.box(-315, y, 630, 320, MILK, 5)
        for j in range(4):
            self.path([(-262, y + 64 + j * 41), (-200, y + 67 + j * 41, 50, y + 64 + j * 41)], "a56854", 3)
        self.heart(155, y + 78, 60, RED)
        for d in [-1, 1]:
            self.path([(d * 369, -209), (0, 34), (d * 369, 208)], "ffdc9c")
        self.path([(-370, 209), (0, -42), (370, 209)], "ffefc6")
        if k >= 0.5:
            self.path(flap, "ffc875")
            self.path(flap, "cb895a", 3)
        if k > 0.96:
            r = 1 + 0.36 * (1 - ease((t - 3.61) / 0.24))
            self.oval(0, 41, 64 * r, 62 * r, RED)
            self.oval(0, 41, 53 * r, 51 * r, "f25547", 3)
            self.heart(0, 41, 31 * r, MILK)
        self.back()
        self.snow(t, 37)
        if t > 3.68:
            for i in range(31):
                a = i * 2.4
                r = 100 + ease((t - 3.68) / 2) * (260 + 200 * sin(i))
                self.glint(640 + cos(a) * r, 354 + sin(a) * r, 7 + 4 * cos(i + t * 6), GOLD)

    def cups(self, t):
        self.box(0, 0, 1280, 720, grad(0, 500, "301b3d", "8c3147", "e76a4a"))
        for i in range(19):
            x = i * 76 - 29
            y = 80 + 61 * cos(x * 0.005)
            self.path([(x, 0), (x, y)], GOLD, 2)
            self.glow(x, y, 71, GOLD, 0.51 + 0.14 * sin(t + i))
            self.oval(x, y, 8, 12, MILK)
        self.box(0, 460, 1280, 260, "512439")
        for d in [-1, 1]:
            x = 640 + d * (251 - 118 * ease((t - 1.4) / 2.05))
            self.at(x, 347, 0, d, 1)
            s = TEAL if d > 0 else RED
            self.oval(0, 158, 210, 24, "291832")
            self.oval(0, 150, 192, 26, "cb824c")
            self.oval(0, 146, 192, 21, "ffe2a0")
            self.oval(124, 31, 63, 63, s, 27)
            self.path([(-131, -59), (-116, 139, -86, 151, 0, 151), (87, 151, 114, 139, 131, -59)], s)
            self.oval(0, -59, 131, 30, "ffda83")
            self.oval(0, -54, 120, 24, "562439")
            for j in range(3):
                self.box(-66 + j * 42, -73 + (j % 2) * 8, 38, 28, MILK, 7)
            self.heart(0, 58, 39, MILK)
            # Open wisps with independent drift and fading tips.
            for j in range(2):
                phase = t * (2.68 + 0.17 * j) + 2.31 * j + d * 0.82
                height = 152 + 16 * sin(phase * 0.7)
                path = sk.Path()
                for k in range(41):
                    u = k / 40
                    dx = (10 + 9 * u) * sin(7.7 * u - phase) + 4 * sin(12 * u - phase * 1.3)
                    px, py = -36 + 76 * j + dx, -65 - height * u
                    if k:
                        path.lineTo(px, py)
                    else:
                        path.moveTo(px, py)
                for width, opacity in [(17, 0.065), (7, 0.29)]:
                    steam = sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=width)
                    steam.setShader(
                        sk.GradientShader.MakeLinear(
                            [(0, -65), (0, -65 - height)],
                            [color(MILK, v * opacity) for v in (0, 1, 0.76, 0.39, 0)],
                        )
                    )
                    self.c.drawPath(path, steam)
            self.back()
        r = ease((t - 3.21) / 1.9)
        self.glow(640, 216 - 57 * r, 150, "ffbf82", 0.42 * r)
        for d in [-1, 1]:
            for j in range(5):
                self.spray(640 + d * (407 + j * 73), 504, d * (42 - 20 * j), 1.7)

    def aurora(self, t):
        self.box(0, 0, 1280, 720, grad(0, 720, "071431", "243367", "43538f", "0c3e60"))
        for j in range(3):
            pts = []
            for i in range(84):
                x = i * 16 - 12
                y = 276 + 102 * sin(0.006 * x + 0.73 * t + 1.56 * j) + 39 * cos(x * 0.011 - t) + 52 * j
                pts.append((x, y))
                self.box(
                    x,
                    y - 239,
                    16.4,
                    240,
                    sk.Paint(
                        Shader=sk.GradientShader.MakeLinear(
                            [(x, y - 241), (x, y)],
                            [
                                color("213775", 0),
                                color(["1abcac", "aca0f4", "ff928b"][j], 0.36 + 0.16 * cos(i * 7.9 + t)),
                            ],
                        )
                    ),
                )
            self.path(pts, ["83f5cb", "e0c2ec", "ffc0bc"][j], 2)
        self.snow(t, 168)
        self.pines(t, 740, 1.12, 36, "131933")
        for j in [0, 1]:

            def trail(age, side):
                a = age * 0.87 + side * pi
                return 640 + 371 * cos(a), 305 + 142 * sin(2 * a + 0.12) + 85 * sin(a)

            points = [trail(t - (45 - i) * 0.036, j) for i in range(46)]
            for i, (x, y) in enumerate(points):
                self.oval(x, y, 1 + i * 0.116, 1 + i * 0.116, MILK if j else GOLD)
                if i % 7 == 0:
                    self.glint(x, y, 10 + 4 * cos(t * 6 + i))
            x, y = points[-1]
            self.glow(x, y, 116, "ffab47", 0.81)
            self.glint(x, y, 44 + 7 * sin(t * 5))
        self.pines(t, 880, 1.65, 109, "081927")

    def carousel(self, t):
        self.box(0, 0, 1280, 720, grad(0, 720, "182547", "7c354a", "cb7051"))
        self.snow(t)
        for i in range(5):
            x = (i * 340 + 125 * t) % 1700 - 209
            self.at(x, 326 + 53 * cos(t * 3.93 + i * 3.77), 0, 1.07)
            self.path([(0, -435), (0, 395)], GOLD, 12)
            self.path([(0, -435), (0, 395)], MILK, 3)
            for d in [-1, 1]:
                for j in range(2):
                    self.at(61 * d, 19, 12 * d + 17 * sin(2 * t + i + j))
                    self.path(
                        [
                            (-18, 0),
                            (17, 0),
                            (42 * d + 11, 65),
                            (32 * d + 56, 103),
                            (32 * d + 25, 106),
                            (42 * d - 17, 71),
                        ],
                        "c78962" if j else MILK,
                    )
                    self.back()
            self.path([(-72, -39), (-132, -87, -118, 24, -169, 34), (-96, 61, -111, 0, -72, -9)], GOLD)
            self.oval(-8, 1, 104, 56, MILK)
            self.path(
                [
                    (10, -12),
                    (42, -123, 81, -138, 84, -118),
                    (113, -169),
                    (113, -103),
                    (159, -70),
                    (148, -43),
                    (97, -53),
                    (86, 22),
                ],
                MILK,
            )
            self.path([(97, -124), (36, -158, 1, -79, -14, -40), (50, -54, 52, -120, 97, -124)], GOLD)
            self.oval(104, -85, 5, 5, INK)
            self.path([(128, -85), (118, -52), (49, -13)], "a62c3a", 5)
            self.box(-53, -57, 91, 68, TEAL if i % 2 else RED, 13)
            self.glint(-8, -23, 18, GOLD)
            self.back()
        self.box(0, 0, 1280, 96, RED)
        for i in range(19):
            x = (i * 80 + t * 125) % 1520 - 100
            self.oval(x, 78, 41, 52, RED if i % 2 else MILK)
            self.oval(x, 48, 11, 11, MILK)
            self.glow(x, 48, 47, GOLD, 0.65)
        self.box(0, 518, 1280, 208, "701e38")
        self.box(0, 518, 1280, 11, GOLD)

    def vinyl(self, t):
        self.box(0, 0, 1280, 720, grad(0, 720, "ed9b52", "e45648", "a42348"))
        for j in range(56):
            self.path([(0, j * 17 - 174), (1280, j * 17 - 82)], "e0764e", 1)
        self.at(637, 292, -8 + 1.6 * t, 0.82 + 0.04 * t)
        self.box(-422, -308, 880, 671, "77233d", 32)
        self.box(-437, -328, 880, 665, TEAL, 32)
        self.box(-414, -302, 830, 616, PINE, 21, 5)
        self.at(-46, 1, 201 * t)
        self.oval(0, 0, 313, 313, "101527")
        for j in range(27):
            self.oval(0, 0, 122 + 7 * j, 122 + 7 * j, "333553", 2)
        for a in [0, 180]:
            self.at(0, 0, a)
            self.path([(0, 0), (-81, -298), (0, -310, 68, -302)], "3b4261")
            self.path([(0, 0), (32, -308), (51, -305)], "51627e")
            self.back()
        self.oval(0, 0, 128, 128, GOLD)
        self.oval(0, 0, 119, 119, RED)
        for j in range(14):
            a = j * pi / 7
            self.glint(98 * cos(a), 98 * sin(a), 8, MILK)
        self.heart(0, 0, 65, MILK)
        self.oval(0, 0, 12, 12, INK)
        self.back()
        self.oval(325, -219, 61, 61, INK)
        self.oval(325, -219, 43, 43, GOLD)
        self.at(325, -219, 10 + 4.5 * t / 3.25)
        for col, w in [(INK, 32), (GOLD, 21), (MILK, 7)]:
            self.path([(0, 0), (0, 196), (-6, 237, -104, 278)], col, w)
        self.at(-127, 283, -21)
        self.box(-66, -25, 117, 54, INK, 7)
        self.box(-58, -19, 73, 38, RED, 5)
        self.back()
        self.back()
        self.back()
        for side in [-1, 1]:
            for j in range(7):
                u = (j / 7 + 0.27 * t) % 1
                self.at(640 + side * (515 + 56 * sin(u * 18)), 730 - u * 850, 17 * sin(t * 5 + j))
                self.oval(0, 0, 14, 10, MILK)
                self.path([(11, 1), (11, -46), (28, -38)], MILK, 6)
                self.back()

    def bells(self, t):
        self.box(0, 0, 1280, 720, grad(0, 600, "482443", "a2264b", "511b3d"))
        self.glow(640, 298, 483, "f99b50", 0.6)
        self.snow(t, 142)
        for i in range(15):
            self.spray(i * 100 - 20, 3, 136 + 32 * cos(i * 4), 1.32)
        for side in [-1, 1]:
            for i in range(8):
                self.at(640, 129, side * (43 + i * 6))
                self.path([(0, 211), (0, 348 + i * 26)], GOLD, 3)
                self.glint(0, 376 + i * 26, 13 + 5 * cos(t * 7 + i))
                self.back()
            self.at(640 + side * 33, 158, -side * (24 + 10 * sin(t * 7.85)), 1.08)
            self.oval(0, 0, 28, 38, GOLD, 14)
            self.path(
                [(-144, 272), (-83, 240, -145, 34, 0, 23), (145, 34, 83, 240, 144, 272)],
                grad(23, 274, "fff9bf", "e49030", "ffdd67"),
            )
            self.path([(-93, 201), (-22, 191, 22, 191, 93, 201)], "c67528", 8)
            self.oval(0, 279, 149, 28, "ffed96")
            self.oval(0, 281, 135, 18, "ac4d21")
            self.oval(26 * cos(t * 7.85), 294, 35, 35, GOLD)
            self.glint(-45, 111, 32, MILK)
            self.back()
        self.ribbon(640, 139, 1.71)

    def window(self, t):
        self.hills(t, 0.24, True)
        self.snow(t, 156)
        self.at(640, 288, 0, 1.03 + 0.28 * t / 6.76)
        for d in [-1, 1]:
            self.box(d * 415 - 260 if d < 0 else 415, -340, 260, 840, "47233a")
            for i in range(12):
                self.spray(d * 463, i * 79 - 319, -d * (40 + 17 * cos(i)), 1.24)
            self.box(d * 206 - 8, -372, 16, 780, "582439")
        self.box(-421, -112, 842, 17, "582439")
        self.box(-579, 174, 1158, 353, "301c33")
        self.box(-579, 167, 1158, 17, "9b453c")
        for j in range(4):
            x = -337 + 191 * j
            y = 22 + 44 * cos(j * 5)
            self.box(x, y, 77, 169 - y, MILK, 7)
            self.path([(x + 37, y), (x + 37, y - 33)], INK, 4)
            self.glow(x + 37, y - 42, 151, "ff8b28", 0.65 + 0.11 * cos(t * 8 + j))
            self.path(
                [
                    (x + 36, y - 18),
                    (x - 3, y - 30, x + 41, y - 76, x + 37 + 10 * sin(t * 6 + j), y - 88),
                    (x + 58, y - 55, x + 78, y - 26, x + 36, y - 18),
                ],
                "fff1a7",
            )
        self.back()

    def door(self, t):
        q = ease(t / 5.3)
        opened = ease((t - 5.44) / 2.18)
        self.hills(t, 0.3, True)
        self.snow(t, 136)
        # Printed door on a left hinge. The wreath turns with it.
        self.at(640, 287, 0, 1 + q * 0.37)
        self.box(-1020, -393, 670, 890, "5c2941")
        self.box(350, -393, 670, 890, "5c2941")
        for side in [-1, 1]:
            for i in range(8):
                x = side * (400 + i * 42)
                self.box(x, -420, 12, 860, "7f293f")
                self.spray(side * 403, i * 91 - 308, side * 36, 1.18)
        self.at(-350, 0, 0, max(0.001, 1 - opened), 1)
        self.box(0, -383, 700, 860, "115051")
        for x in [24, 55]:
            self.box(x, -239 + x * 0.67, 700 - 2 * x, 540 - x, TEAL, 5, 8)
        self.oval(350, 0, 159, 159, PINE, 65)
        for i in range(25):
            self.at(350, 0, i * 14.4)
            self.spray(0, -139, 68, 0.92)
            self.back()
        self.ribbon(350, -146, 1.22)
        self.oval(626, 106, 33, 33, GOLD)
        self.oval(617, 94, 12, 12, MILK)
        self.back()
        self.back()
        if opened > 0.48:
            u = ease((t - 6.53) / 3.85)
            self.bird(
                867 - 210 * u,
                208 + 139 * u - 491 * (1 - ease((t - 6.53) / 1.21)),
                t,
                1.42,
                True,
                1 - u * 0.64,
                -6,
            )
            self.snow(t * 1.3, 58)

    def reunion(self, t):
        self.bough(t, True)

    def bear(self, t, x, y, scale):
        self.oval(
            x, y + 134 * scale, 87 * scale, 10 * scale, sk.Paint(AntiAlias=True, Color=color(INK, 0.36))
        )
        self.at(x, y, 0, scale)
        for d in (-1, 1):
            self.oval(32 * d, 108, 21, 31, "a96236")
            self.oval(39 * d, 124, 27, 13, "681e37")
        for d in (-1, 1):
            u = 0.5 + 0.5 * d * cos((t - 0.15) * 7.854)
            self.path([(d * 54, 5), (d * 87, 36 - u * 42)], RED, 35)
            self.oval(d * 87, 36 - u * 42, 18, 18, "df9042")
        self.at(0, 72, 6 * sin(3.927 * t))
        self.oval(0, -28, 65, 73, RED)
        self.at(0, -113, -9 * sin(3.927 * t))
        for d in (-1, 1):
            self.oval(58 * d, -40, 29, 30, "bd7243")
            self.oval(58 * d, -40, 18, 18, "713537")
        self.oval(0, 0, 79, 69, "eaa352")
        self.oval(0, 23, 43, 32, "ffe1a4")
        for d in (-1, 1):
            self.oval(30 * d, -6, 7, 10, INK)
            self.oval(30 * d - 1, -9, 2, 3, MILK)
            self.oval(50 * d, 14, 11, 6, "e7724e")
            self.path([(0, 26), (d * 9, 36, d * 17, 24)], INK, 3)
        self.oval(0, 13, 15, 10, "3e2432")
        self.path([(0, 16), (0, 26)], INK, 3)
        self.box(-41, -144, 82, 90, PINE, 12)
        self.box(-53, -76, 106, 15, INK, 7)
        self.box(-41, -92, 82, 13, GOLD)
        self.glint(0, -117, 16, GOLD)
        self.back()
        self.back()
        self.box(-68, 48, 136, 60, TEAL, 9)
        self.oval(0, 48, 68, 11, MILK)
        for i in range(6):
            x0 = -66 + 22 * i
            self.path([(x0, 58), (x0 + 11, 98), (x0 + 22, 58)], GOLD, 3)
        self.box(-68, 98, 136, 11, GOLD, 5)
        for d in (-1, 1):
            u = 0.5 + 0.5 * d * cos((t - 0.15) * 7.854)
            self.path([(d * 87, 36 - u * 42), (d * 60, 47 - u * 46)], "ffca6e", 6)
            self.oval(d * 60, 47 - u * 46, 9, 9, MILK)
        self.back()

    def toys(self, t):
        self.c.clear(0)
        for d in (-1, 1):
            u = ease((t - 2.19) / 1.3)
            if u > 0:
                self.bear(t + 0.4, 640 + d * (199 + 490 * (1 - u)), 376, 0.70)
        self.bear(t, 640, 350 + 290 * (1 - ease(t / 0.6)), 1.14)


# Edits sit on the approved phrasing. Dissolves touch the picture, never the lyrics.
INSERTS = [
    (15.37, 20.17, "bough", 0),
    (31.28, 36.04, "flight", 0),
    (47.97, 56.45, "constellation", 3),
    (66.36, 72.48, "wrapping", 1),
    (72.48, 79.05, "hearth", 1),
    (79.05, 85.24, "toys", 2),
    (111.10, 117.23, "sprig", 0),
    (117.23, 124.03, "mail", 1),
    (130, 139.27, "cups", 3),
    (139.27, 149.86, "aurora", 0),
    (156.44, 162.57, "carousel", 1),
    (162.57, 165.82, "vinyl", 1),
    (165.82, 171.9, "bells", 0),
    (174.82, 181.58, "window", 0),
    (181.58, 193.8, "door", 0),
    (216.64, 229.43, "reunion", 0),
]


def insert(canvas, t):
    for a, b, method, wipe in INSERTS:
        if a <= t < b:
            blend = 1.0
            if method in ("reunion", "bough", "window"):
                blend = ease((t - a) / 0.57)
            if method == "wrapping":
                blend = ease((t - a) / 0.37)
            if method == "reunion":
                blend *= ease((b - t) / 0.95)
            getattr(canvas, method)(t - a)
            return canvas.pixels, blend, wipe
    return None
