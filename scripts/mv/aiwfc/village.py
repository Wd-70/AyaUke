"""Handbuilt miniature geometry for the offline Christmas film. +Y up, +Z toward the audience."""

import random
from collections import defaultdict
from functools import lru_cache
from math import cos, pi, sin, tau

import numpy as np


@lru_cache(None)
def rgb(hexstr):
    return tuple(int(hexstr[i : i + 2], 16) / 255 for i in (0, 2, 4))


def bonbon_mesh():
    """Puffed heart with a continuous rounded edge for the coffee scene."""
    a = np.linspace(0, tau, 129)[None, :]
    b = np.linspace(-pi / 2, pi / 2, 49)[:, None]
    x = -np.sin(a) * (1 + 0.22 * np.cos(a) - 0.42 * np.cos(a) ** 2)
    y = 1.02 * np.cos(a) + 0.08 - 0.66 * np.exp(7 * (np.cos(a) - 1))
    r = np.cos(b)
    p = np.stack([x * r, y * r, np.broadcast_to(0.47 * np.sin(b), (len(b), a.size))], axis=-1)
    # Smooth normals across the seam, with a shared normal at each pole.
    tangent = np.roll(p[:, :-1], -1, axis=1) - np.roll(p[:, :-1], 1, axis=1)
    n = np.cross(np.concatenate([tangent, tangent[:, :1]], axis=1), np.gradient(p, axis=0))
    n[0], n[-1] = (0, 0, -1), (0, 0, 1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    grid = np.concatenate([p, n], axis=-1)
    faces = [grid[:-1, :-1], grid[:-1, 1:], grid[1:, 1:], grid[:-1, :-1], grid[1:, 1:], grid[1:, :-1]]
    return np.stack(faces, axis=2).astype("f4").ravel()


def solid(kind):
    if kind == "bonbon":
        return bonbon_mesh()

    vertices = []

    def tri(a, b, c):
        n = np.cross(np.subtract(b, a), np.subtract(c, a))
        length = np.linalg.norm(n)
        if length > 1e-6:
            for p in (a, b, c):
                vertices.extend((*p, *(p if kind in ("ball", "glass") else n / length)))

    if kind == "box":
        for d in range(3):
            for s in [-1, 1]:
                q = [np.roll([s, x * s, y], d) for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
                tri(*q[:3])
                tri(q[0], *q[2:])
    elif kind in ("ruby", "setting"):
        # Two-sided rose cut with a raised gold bezel and a full side wall.
        rings = (
            [(0.9, 0.15), (0.83, 0.27), (0.62, 0.385), (0.45, 0.429), (0, 0.49)]
            if kind == "ruby"
            else [(1, 0), (1, 0.115), (0.967, 0.19), (0.925, 0.202), (0.875, 0.159)]
        )
        count = 40 if kind == "ruby" else 120

        def point(i, ring, side):
            a = tau * i / count
            r, z = ring
            x = -(sin(a) ** 3)
            y = (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a) + 2.3) / 16
            # Ease the crease into a round central table on the stone.
            if kind == "ruby":
                roundness = max(0, (0.83 - r) * 1.94)
                x += (-0.93 * sin(a) - x) * roundness
                y += (0.66 * cos(a) - y) * roundness
            return x * r, y * r, z * side

        for side in (-1, 1):
            for inner, outer in zip(rings[1:], rings):
                for i in range(count):
                    a, b = point(i, outer, side), point(i + side, outer, side)
                    c, d = point(i + side, inner, side), point(i, inner, side)
                    tri(a, b, c)
                    tri(a, c, d)
    elif kind == "star":
        for j in range(10):

            def pts(i):
                a = i * pi / 5
                r = 0.45 if i % 2 else 1
                return (-sin(a) * r, cos(a) * r, 0)

            tri((0, 0, 0.43), pts(j), pts(j + 1))
            tri((0, 0, -0.43), pts(j + 1), pts(j))
    else:
        segments = {"rod": 40, "glass": 96, "pine": 24}.get(kind, 12)
        levels = {"ball": 8, "glass": 56}.get(kind, 1)

        def v(i, j):
            a = i * tau / segments
            if levels > 1:
                b = pi * (j / levels - 0.5)
                return (sin(a) * cos(b), sin(b), cos(a) * cos(b))
            r = 1 if kind == "rod" else (1 if not j else 0)
            return (r * sin(a), 2 * j - 1 - (i % 2) * 0.18 * (kind == "pine"), r * cos(a))

        for i in range(segments):
            for j in range(levels):
                a, b, c, d = v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)
                tri(a, b, c)
                tri(a, c, d)
            if levels == 1:
                tri((0, -1, 0), v(i + 1, 0), v(i, 0))
                tri((0, 1, 0), v(i, 1), v(i + 1, 1))
    return np.array(vertices, "f4")


ice = "e6f6ff"
ink = "131d40"
brass = "f2ad53"
cream = "fff3bd"
red = "df203a"
teal = "006561"
pine = "095152"
palette = ["a22f42", "386679", "ce5a42", "563551", "246269", "a34751", "325475"]


class Set:
    def __init__(self, seed=25):
        self.objects = defaultdict(list)
        self.lights = []
        self.r = random.Random(seed)
        self.origin = (0, 0, 0, 0)

    def xyz(self, x, y, z):
        a, b, c, h = self.origin
        return (a + x * cos(h) + z * sin(h), b + y, c + z * cos(h) - x * sin(h))

    def put(self, kind, x, y, z, w, h, d, col, mat=0, rot=0, spin=0):
        self.objects[kind].append((*self.xyz(x, y, z), w, h, d, *rgb(col), mat, self.origin[3] + spin, rot))

    def box(self, x, y, z, w, h, d, col, mat=0, rot=0, spin=0):
        self.put("box", x, y, z, w / 2, h / 2, d / 2, col, mat, rot, spin)

    def dot(self, x, y, z, r, col=cream):
        self.lights.append((*self.xyz(x, y, z), r, *rgb(col)))

    def jewel(self, x, y, z, r, col):
        self.put("ball", x, y, z, r, r, r, col, 2)

    def fir(self, x, y, z, h, ornate=False):
        p = self.put
        p("rod", x, y + h * 0.14, z, h * 0.046, h * 0.14, h * 0.046, "60263a")
        count = 12 if ornate else 5
        for i in range(count):
            f = i / count
            a = h * (0.125 + f * 0.77)
            rad = h * (0.31 if ornate else 0.27) * (1 - f * 0.89)
            ht = h * (0.22 if ornate else 0.375) * (1 - f * 0.56)
            for j in range(2):
                k = 1 - j * (0.21 if ornate else 0.15)
                p(
                    "pine",
                    x,
                    y + a + ht * (1 - 0.41 * k),
                    z,
                    rad * k,
                    0.46 * ht * k,
                    rad * k,
                    (ice if not ornate else "147268") if j else pine,
                    spin=i * 0.54,
                )
            if ornate:
                for j in range(12):
                    u = j * pi / 6 + 0.41 * i
                    xx = x + rad * 0.96 * cos(u)
                    zz = z + rad * 0.96 * sin(u)
                    r = h * 0.024 * (1 - 0.4 * f)
                    self.jewel(xx, y + a + 0.015 * h, zz, r, self.r.choice([brass, red, "fc3456", "ffd77a"]))
                for j in range(max(9, int(53 * (1 - f)))):
                    u = tau * (j / max(9, int(53 * (1 - f))) + i * 0.04)
                    self.dot(
                        x + rad * cos(u),
                        y + a + h * (0.035 + 0.027 * cos(u * 4 + i)),
                        z + rad * sin(u),
                        self.r.uniform(0.004, 0.009) * h,
                        self.r.choice(["ffae37", "ffdd78", cream, "ff8c36"]),
                    )
        if ornate:
            p("star", x, y + h * 1.04, z, h * 0.11, h * 0.11, h * 0.11, brass, 3)
            self.dot(x, y + h * 1.04, z + 0.1 * h, h * 0.024, "ffce5e")

    def gift(self, x, y, z, w, col, ribbon):
        self.box(x, y + 0.44 * w, z, w, w * 0.86, w, col)
        self.box(x, y + 0.8 * w, z, 1.04 * w, 0.2 * w, 1.04 * w, col)
        self.box(x, y + 0.46 * w, z, 1.06 * w, 0.93 * w, 0.16 * w, ribbon, 2)
        self.box(x, y + 0.46 * w, z, 0.16 * w, 0.93 * w, 1.06 * w, ribbon, 2)
        for i in [-1, 1]:
            self.put(
                "ball", x + i * 0.14 * w, y + 1.01 * w, z, w * 0.18, w * 0.078, w * 0.09, ribbon, 2, 0.41 * i
            )

    def house(self, x, y, z, w, h, hue, angle, detail=True):
        self.origin = x, y, z, angle
        b = self.box
        d = w * 0.86
        f = d / 2
        b(0, h / 2, 0, w, h, d, hue)
        b(0, h - 0.05, 0, w * 1.04, 0.18, d * 1.05, brass)
        b(0, h, 0, w * 0.705, w * 0.705, d * 0.995, hue, rot=pi / 4)
        for s in [-1, 1]:
            b(s * w * 0.27, h + w * 0.24, 0, w * 0.81, 0.24, d + 0.45, ink, rot=-s * pi / 4)
            b(s * w * 0.27, h + w * 0.24 + 0.17, 0, w * 0.81, 0.18, d + 0.51, ice, rot=-s * pi / 4)
            b(s * w * 0.482, h / 2, f, 0.105, h, 0.1, "ecc896")
            if detail:
                for j in range(10):
                    u = j / 18
                    self.dot(w * u * s, h + w * (0.5 - u), f + 0.245, 0.057, cream)
        b(w * 0.28, h + w * 0.46, -0.22, w * 0.135, w * 0.41, w * 0.141, "693344")
        b(w * 0.28, h + w * 0.68, -0.22, w * 0.18, 0.19, w * 0.18, ice)
        if detail:
            b(0, h + 0.19 * w, f, 0.46, 0.46, 0.12, cream, 1, pi / 4)
            self.dot(0, h + 0.19 * w, f + 0.11, 0.14, "ffb258")
        for j in range(max(1, int(h / 1.5))):
            y0 = h - 0.82 - j * 1.47
            if y0 < 0.3:
                break
            for i in range(3):
                x0 = (i - 1) * w * 0.301
                ww = w * 0.166
                lit = self.r.random() > 0.15
                gl = self.r.choice(["ffbc51", "ffd683", "fff5bb", "ff9961"]) if lit else ink
                b(x0, y0, f + 0.04, ww, 0.86, 0.05, gl, int(lit))
                if detail:
                    b(x0, y0, f + 0.081, 0.047, 0.91, 0.05, "57253a")
                    b(x0, y0 + 0.094, f + 0.08, ww, 0.05, 0.05, "57253a")
                    b(x0, y0 - 0.48, f + 0.1, ww + 0.2, 0.11, 0.21, ice)
                    b(x0, y0 + 0.5, f + 0.09, ww + 0.15, 0.11, 0.18, "d4976d")
                    if lit:
                        self.dot(x0, y0, f + 0.08, 0.096, "ff983c")
            for s in [-1, 1]:
                for i in [-1, 1]:
                    b(s * w * 0.501, y0, i * d * 0.22, 0.04, 0.8, 0.49, "ffba59", int(self.r.random() > 0.33))
        if detail:
            for j in range(14):
                b(w * (j - 6.5) * 0.069, 1.51, f + 0.28, w * 0.071, 0.13, 0.72, red if j % 2 else cream)
                b(w * (j - 6.5) * 0.069, 1.4, f + 0.59, w * 0.071, 0.17, 0.1, red if j % 2 else cream)
        self.origin = (0, 0, 0, 0)

    def clock(self, x, z):
        self.origin = x, 0, z, 0
        for y, w, h, c in [
            (4, 3.2, 8, "713842"),
            (8, 3.9, 0.38, ice),
            (8.55, 3.28, 1, ink),
            (9.1, 3.7, 0.14, brass),
        ]:
            self.box(0, y, 0, w, h, w, c)
        self.put("cone", 0, 11, 0, 2.8, 2.05, 2.8, teal, spin=0.78)
        self.put("rod", 0, 13, 0, 0.06, 1, 0.06, brass)
        self.put("star", 0, 14, 0, 0.57, 0.57, 0.45, brass, 3)
        for j in range(4):
            self.origin = x, 0, z, j * pi / 2
            for a in [-1.32, 1.32]:
                self.box(a, 4, 1.6, 0.15, 7.8, 0.2, "ebc681")
            self.put("ball", 0, 6.25, 1.64, 1.26, 1.26, 0.17, brass, 2)
            self.put("ball", 0, 6.25, 1.72, 1.14, 1.14, 0.16, cream, 1)
            for i in range(12):
                a = tau * i / 12
                self.box(0.92 * sin(a), 6.25 + 0.92 * cos(a), 1.9, 0.07, 0.19, 0.06, ink, rot=-a)
                self.dot(1.25 * sin(a), 6.25 + 1.25 * cos(a), 1.92, 0.042, brass)
            for a, h in [(0.65, 0.88), (-0.86, 0.56)]:
                self.box(-h * sin(a) / 2, 6.25 + h * cos(a) / 2, 1.94, 0.1, h, 0.08, ink, rot=a)
            for i in [-0.8, 0, 0.8]:
                self.box(i, 3.3, 1.61, 0.3, 1.21, 0.13, "ffb761", 1)
        self.origin = (0, 0, 0, 0)

    def town(self):
        self.box(0, -0.38, 0, 420, 0.7, 420, "a2c5e8")
        for side in (-1, 1):
            for j in range(15):
                z = 30 - j * 5.7
                self.house(side * 9.6, 0, z, 5, self.r.uniform(4, 7), self.r.choice(palette), -side * pi / 2)
                self.fir(side * 6.2, 0, z + 2.56, self.r.uniform(3, 6))
                self.lamp(side * 4.7, z + 1.75)
            for k in range(4):
                for j in range(15):
                    self.house(
                        side * (16 + k * 6),
                        0,
                        29 - j * 6,
                        5.4,
                        self.r.uniform(4, 10) + k * 0.6,
                        self.r.choice(palette),
                        -side * pi / 2,
                        False,
                    )
        for k in range(4):
            for i in range(-11, 12):
                self.house(
                    i * 5.8,
                    0,
                    -38 - k * 6,
                    5.6,
                    self.r.uniform(4, 8) + k * 1.7,
                    self.r.choice(palette),
                    0,
                    k == 0,
                )
        for i in [-1, 1]:
            for j in range(6):
                self.fir(i * (4.6 + j * 0.24), 0, -23.7 - j * 1.87, 4 + 0.76 * j)
        self.clock(-5.5, -31)
        self.fir(0, 0, -22, 12, True)
        for i in range(28):
            a = tau * i / 28
            self.gift(
                3.9 * cos(a),
                0,
                -22 + 3.9 * sin(a),
                self.r.uniform(0.46, 1.36),
                self.r.choice([red, teal, "a82c62"]),
                brass,
            )
        for z in range(-11, 32, 7):
            for j in range(-43, 44):
                x = j * 0.162
                y = 5.55 + 2.12 * (x / 7) ** 2
                self.dot(x, y, z, 0.066 if j % 2 else 0.093, cream if j % 3 else "ffb64d")
                if j % 11 == 0:
                    self.box(x, y - 0.327, z, 0.018, 0.64, 0.018, brass)
                    self.put("star", x, y - 0.76, z, 0.23, 0.23, 0.2, brass, 3)
        return self

    def lamp(self, x, z):
        self.put("rod", x, 1.22, z, 0.073, 1.24, 0.073, ink)
        for h, r in [(0.29, 0.16), (2.26, 0.2), (2.89, 0.275)]:
            self.put("rod", x, h, z, r, 0.09, r, brass, 2)
        self.put("rod", x, 2.56, z, 0.18, 0.29, 0.18, cream, 3)
        self.put("cone", x, 3.1, z, 0.38, 0.26, 0.38, ink)
        self.dot(x, 2.6, z + 0.21, 0.22, "ffd173")

    def mantel(self):
        # A walnut cabinet between the audience and the wintry rooftops.
        b = self.box
        self.origin = (0, 0, 0, 0)
        for i in range(25):
            x = (i - 12) * 1.46
            self.house(
                x,
                -2.6,
                -7 - self.r.random() * 4,
                1.38,
                self.r.uniform(2, 4.6),
                self.r.choice(palette),
                0,
                False,
            )
            self.fir((i - 12) * 1.08, -1.55, -4, self.r.uniform(1.4, 3.7))
        b(0, -0.18, 0, 24, 0.36, 5, "712a2a")
        b(0, -0.08, 2.5, 24, 0.045, 0.05, brass, 2)
        for x in (-8, -3, 3, 8):
            b(x, 3, -1.97, 0.19, 7, 0.3, "482242")
            b(x + 0.079, 3, -1.78, 0.045, 7, 0.03, brass, 2)
        for y in (0, 3.4, 6.8):
            b(0, y, -2, 20, 0.2, 0.32, "542136")
        for s in [-1, 1]:
            self.fir(s * 5, 0, 0, 6.2, True)
            for j in range(6):
                self.gift(s * (2.96 + 0.84 * j), 0, 1.14, 0.76, self.r.choice([red, teal]), brass)
        for x in [-2.58, 2.46, 2.92]:
            h = self.r.uniform(0.56, 1.68)
            self.put("rod", x, h / 2, 0.33, 0.15, h / 2, 0.15, "ffe0a1")
            self.put("ball", x, h + 0.16, 0.33, 0.061, 0.17, 0.061, cream, 3)
            self.dot(x, h + 0.16, 0.43, 0.16, "ff8c26")
        for i in range(5):
            self.put(
                "rod",
                0,
                0.07 + 0.106 * i,
                0,
                1.56 + 0.061 * cos(pi * i),
                0.07,
                1.56 + 0.094 * cos(pi * i),
                brass if i % 2 == 0 else red,
                2 if i % 2 == 0 else 0,
            )
        self.put("rod", 0, 0.57, 0, 1.50, 0.036, 1.51, ice)
        for i in range(30):
            u = i * tau / 30
            self.dot(1.48 * sin(u), 0.58, 1.48 * cos(u), 0.039, "ffca80")
        self.fir(0.35, 0.58, -0.15, 2.22, True)
        self.fir(-0.96, 0.59, -0.2, 1.47)
        self.fir(0.96, 0.59, 0.1, 1.26)
        self.gift(-0.55, 0.6, 0.72, 0.56, red, brass)
        self.gift(0.4, 0.6, 0.86, 0.34, teal, brass)
        self.put("glass", 0, 1.76, 0, 1.89, 1.89, 1.89, "cdecff", 4)
        for j in range(-88, 89):
            x = j * 0.096
            self.dot(
                x, 3.55 + 0.6 * cos(0.88 * x), -1.55, 0.034 if j % 4 else 0.067, cream if j % 3 else "ff9123"
            )
        return self

    def bonbon(self):
        # Strawberry candy shell and a raised white chocolate inset.
        self.put("bonbon", 0, 0, 0, 1, 1, 1, "ff3350", 11)
        self.put("bonbon", 0, -0.045, 0.31, 0.645, 0.645, 0.45, "fff3c3", 12)
        return self

    def pendant(self):
        self.put("ruby", 0, 0, 0, 1, 1, 1, "ef164b", 9)
        self.put("setting", 0, 0, 0, 1, 1, 1, brass, 10)
        return self

    def stage(self):
        for j in range(-29, 30):
            x = j * 0.56
            self.put("rod", x, 7, -9 + 0.3 * cos(j), 0.47, 10, 0.41, "aa102f")
            for i in range(3):
                self.dot(x, 0.75 + 0.35 * i, -8.1, 0.07, "ffcb6b")
        self.box(0, -0.41, 0, 56, 0.8, 36, "501333")
        for i in range(6):
            w = 6.4 - i * 0.34
            self.put("rod", 0, 0.17 * i, 0, w, 0.095, w, brass if i % 2 else "b02935", 2)
            for j in range(124):
                u = j * tau / 124
                self.dot(w * sin(u), 0.17 * i, w * cos(u), 0.056, cream)
        for side in (-1, 1):
            for k in range(3):
                x = side * (6 + k * 2.3)
                self.fir(x, 0, -3 + k * 2.5, 6.2 + 2 * k, True)
            for j in range(9):
                x = side * (2.7 + j * 0.97)
                self.gift(x, 1 if j < 2 else 0, 1.6 + sin(j * 3.7), 0.92, self.r.choice([red, teal]), brass)
        for j in range(120):
            x = 6.2 * cos(pi * j / 119)
            y = 6.2 * sin(pi * j / 119)
            self.dot(x, y, -4.9, 0.108, "ffef9f")
            self.dot(x * 1.08, y * 1.08, -5, 0.082, "ff9137")
        for j in range(19):
            x = (j - 9) * 0.98
            h = self.r.uniform(4.9, 10.2)
            self.box(x, h + 4, -3, 0.016, 8, 0.016, brass)
            self.jewel(x, h, -3, 0.32 + 0.23 * cos(j), red if j % 2 else brass)
        for j in range(36):
            a = tau * j / 36
            self.put("star", 4.85 * cos(a), 5.6 + 4.85 * sin(a), -6, 0.32, 0.32, 0.3, brass, 3, a)
        return self

    def railway(self):
        # Raised viaduct with a scrolling night panorama, train heading to +X.
        b = self.box
        for i in range(-27, 28):
            x = 6 * i
            b(x, -2.5, 0, 1.25, 5.7, 2.3, "46253c")
            for j in range(10):
                a = (j + 0.5) * pi / 10
                b(x + 3 + 2.8 * cos(a), -3 + 2.8 * sin(a), 0, 0.99, 0.48, 2.2, "bc7250", 0, a - pi / 2)
            b(x, 0.1, 0, 6, 0.68, 2.53, "80324a")
            b(x, 0.45, 0, 6, 0.16, 2.65, ice)
            for j in range(15):
                self.dot(x + j * 0.4, 0.18, 1.32, 0.072, "ffcd5e")
            self.house(x, -5, -15, 5.6, self.r.uniform(4, 9), self.r.choice(palette), 0, False)
            self.house(x + 2, -4, -23, 5.9, self.r.uniform(4, 10), self.r.choice(palette), 0, False)
            self.fir(x, -4, -5, self.r.uniform(5, 10))
            self.fir(x + 3, -4, -8, self.r.uniform(5, 11))
            self.fir(x, -6, 5.2, self.r.uniform(4.6, 6.7))
        b(0, -5.25, 0, 350, 0.8, 140, "b1caef")
        # Material 5: painted tin; 6: glowing panes; 7: coach wheels.
        for i in range(5):
            x = -4.27 * i
            b(x, 1.13, 0, 4.18, 0.32, 1.84, brass, 5)
            for side in [-1, 1]:
                for ax in [-1.23, 1.23]:
                    self.put("ball", x + ax, 0.98, side * 0.85, 0.49, 0.49, 0.16, ink, 5)
                    self.put("ball", x + ax, 0.98, side * 0.97, 0.3, 0.3, 0.12, red, 5)
                    b(x + ax, 0.98, side * 1.09, 0.09, 0.62, 0.079, brass, 7)
                    b(x + ax, 0.98, side * 1.09, 0.62, 0.09, 0.078, brass, 7)
            if i:
                b(x, 2.05, 0, 3.98, 1.59, 1.8, red if i % 2 else teal, 5)
                b(x, 2.98, 0, 4.14, 0.25, 2, ice, 5)
                for j in range(5):
                    b(x + (j - 2) * 0.75, 2.16, 0.91, 0.54, 0.84, 0.05, cream, 6)
                    b(x + (j - 2) * 0.75, 2.17, 0.95, 0.036, 0.87, 0.055, brass, 5)
                b(x, 1.59, 0.93, 3.92, 0.063, 0.04, brass, 5)
            else:
                b(x - 1.11, 2.26, 0, 1.65, 2.1, 1.85, red, 5)
                b(x - 1.11, 3.36, 0, 2.06, 0.24, 2.02, ice, 5)
                b(x - 1.11, 2.47, 0.94, 0.92, 1.06, 0.09, cream, 6)
                self.put("rod", x + 0.8, 1.98, 0, 0.74, 1.27, 0.74, teal, 5, -pi / 2)
                self.put("rod", x + 1.99, 1.98, 0, 0.76, 0.12, 0.76, brass, 5, -pi / 2)
                self.put("rod", x + 1.26, 2.94, 0, 0.31, 0.53, 0.31, ink, 5)
                self.put("rod", x + 1.26, 3.42, 0, 0.44, 0.13, 0.44, brass, 5)
                self.jewel_train(x + 2.15, 2, 0)
                for j in range(22):
                    self.put("ball", 1.3, 3.77, 0, 0.2, 0.2, 0.2, ice, 8, j)
        return self

    def jewel_train(self, x, y, z):
        self.put("ball", x, y, z, 0.28, 0.28, 0.28, cream, 6)
