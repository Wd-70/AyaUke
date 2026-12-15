"""Offscreen scene, HDR light buffer and film print."""

from math import radians, tan

import light
import moderngl as gl
import numpy as np
from PIL import Image
from village import Set, solid


def unit(x):
    return x / np.linalg.norm(x)


class Studio:
    def __init__(self, w, h):
        ctx = self.ctx = gl.create_standalone_context()
        self.w, self.h = w, h
        self.texture = ctx.texture((w, h), 4, dtype="f2")
        self.texture.repeat_x = self.texture.repeat_y = False
        self.texture.filter = (gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR)
        self.layer = ctx.texture((w, h), 4)
        self.paper = ctx.texture((w, h), 4)
        self.fb = ctx.framebuffer(self.texture, ctx.depth_renderbuffer((w, h)))
        self.out = ctx.framebuffer(ctx.texture((w, h), 4))

        def program(v, f):
            return ctx.program(vertex_shader=v, fragment_shader=f)

        self.skin = program(light.mesh, light.shade)
        self.spark = program(light.sparks, light.glow)
        self.sky = program(light.screen, light.sky)
        self.finish = program(light.screen, light.post)
        self.finish["frame"] = 0
        self.finish["art"] = 1
        self.finish["paper"] = 2
        self.screen = ctx.vertex_array(self.finish, [])
        self.skyline = ctx.vertex_array(self.sky, [])
        self.sets = {}
        g = np.random.default_rng(313)
        self.flakes = self.points(
            np.column_stack((g.uniform(-24, 24, (7700, 3)), g.uniform(0.008, 0.045, 7700), np.ones((7700, 3))))
        )
        self.add("town", Set().town())
        self.add("mantel", Set().mantel())
        self.add("stage", Set().stage())
        self.add("pendant", Set().pendant())
        self.add("bonbon", Set().bonbon())
        self.add("rail", Set().railway())
        self.bursts = self.points(
            [
                (start + g.uniform(-0.09, 0.08), g.uniform(0, 6.283), x, g.uniform(2, 10), *color)
                for start, x, color in [
                    (204.18, -10, (1, 0.64, 0.18)),
                    (204.6, 13, (1, 0.28, 0.26)),
                    (206.14, 4, (0.45, 0.91, 1)),
                    (208.08, -16, (1, 0.27, 0.21)),
                    (210.39, 16, (1, 0.67, 0.4)),
                    (210.54, -4, (1, 0.85, 0.48)),
                ]
                for _ in range(760)
            ]
        )

    def points(self, lights):
        buf = self.ctx.buffer(np.asarray(lights, "f4"))
        return self.ctx.vertex_array(self.spark, [(buf, "3f f 3f", "center", "radius", "color")])

    def add(self, name, scene):
        batch = []
        for shape, inst in scene.objects.items():
            glass = [obj for obj in inst if obj[9] == 4]
            inst = [obj for obj in inst if obj[9] != 4]
            geom = self.ctx.buffer(solid(shape))
            group = self.ctx.buffer(np.array(inst or glass, "f4"))
            va = self.ctx.vertex_array(
                self.skin,
                [
                    (geom, "3f 3f", "pos", "norm"),
                    (group, "3f 3f 3f f f f /i", "center", "size", "color", "material", "turn", "tilt"),
                ],
            )
            if inst:
                batch.append((va, len(inst), False))
            if glass:
                gg = self.ctx.buffer(np.array(glass, "f4"))
                vg = self.ctx.vertex_array(
                    self.skin,
                    [
                        (geom, "3f 3f", "pos", "norm"),
                        (gg, "3f 3f 3f f f f /i", "center", "size", "color", "material", "turn", "tilt"),
                    ],
                )
                batch.append((vg, len(glass), True))
        self.sets[name] = batch, self.points(scene.lights) if scene.lights else None

    def render(self, t, shot, art=None, typography=(0.0, 1.0, 0.0, 0.0), page=None):
        name, cam, target, fov, lightness, warmth, beat, flare, opacity, fold, shade = shot
        eye = np.array(cam)
        f = unit(np.array(target) - eye)
        r = unit(np.cross(f, [0, 1, 0]))
        up = np.cross(r, f)
        lens = 1 / tan(radians(fov) * 0.5)
        v = np.eye(4)
        v[:3, :3] = np.array([r, up, -f])
        v[:3, 3] = -v[:3, :3] @ eye
        # 세로 FOV 기준 — 16:9 본편은 h/w = 9/16 그대로, 쇼츠(9:16)는 같은 세로 화각에 좌우만 좁아진다
        p = np.array([[lens * self.h / self.w, 0, 0, 0], [0, lens, 0, 0], [0, 0, -1.001, -0.10], [0, 0, -1, 0]])
        vp = (p @ v).T.astype("f4").tobytes()
        self.fb.use()
        self.fb.clear(0, 0, 0, 0)
        for prog in [self.sky, self.skin, self.spark, self.finish]:
            for key, val in {
                "t": t,
                "eye": tuple(eye),
                "lens": lens,
                "fwd": tuple(f),
                "upV": tuple(up),
                "rightV": tuple(r),
                # 16:9에서는 원래 값 그대로(3.55556, w) — 다른 비율은 세로 화각 기준으로 맞춘다
                "span": 3.55556 * (self.w * 9) / (self.h * 16),
                "width": self.h * 16 / 9,
                "beat": beat,
                "light": lightness,
                "warmth": warmth,
                "px": (1 / self.w, 1 / self.h),
                "grades": (flare, opacity, fold, shade),
            }.items():
                if key in prog:
                    prog[key].value = val
            if "vp" in prog:
                prog["vp"].write(vp)
        if page is None or page[1] < 1 or page[2] in (2, 3):
            self.geometry(name, t)
        self.out.use()
        self.finish["typography"] = typography
        self.finish["page"] = page[1:] if page is not None else (0, 0)
        self.texture.build_mipmaps(max_level=6)
        self.texture.use(0)
        self.layer.use(1)
        self.paper.use(2)
        if page is not None:
            self.paper.write(page[0])
        if art is not None:
            self.layer.write(art)
        self.screen.render(vertices=3)
        return self.out.read(components=3, alignment=1)

    def geometry(self, name, t):
        c = self.ctx
        if name not in ("pendant", "bonbon"):
            self.skyline.render(vertices=3)
        c.enable(gl.DEPTH_TEST)
        batch, lamps = self.sets[name]
        for geom, count, glass in batch:
            if not glass:
                geom.render(instances=count)
        c.enable(gl.BLEND | gl.PROGRAM_POINT_SIZE)
        c.blend_func = gl.ONE, gl.ONE
        self.fb.depth_mask = False
        self.spark["mode"] = 0
        if lamps is not None:
            lamps.render(gl.POINTS)
        if name == "town" and 204 < t < 214:
            self.spark["mode"] = 2
            self.bursts.render(gl.POINTS)
        if name not in ("stage", "pendant", "bonbon"):
            self.spark["mode"] = 1
            self.flakes.render(gl.POINTS)
        c.blend_func = gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA
        for geom, count, glass in batch:
            if glass:
                geom.render(instances=count)
        self.fb.depth_mask = True
        c.disable(gl.DEPTH_TEST | gl.BLEND)

    def save(self, path, data):
        Image.frombytes("RGB", (self.w, self.h), data).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(path)
