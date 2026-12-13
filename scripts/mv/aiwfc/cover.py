"""Render the film's night window as a set of cover stills."""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from studio import Studio
from titles import font


def artwork(folder, w, h):
    k = w / 1280
    bg = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(bg)
    for x in range(w):
        u = min(1, max(0, (x / w - 0.26) / 0.53))
        d.line((x, 0, x, h), fill=(7, 14, 39, round((1 - u * u * (3 - 2 * u)) * 203)))
    letters = Image.new("RGBA", bg.size)
    d = ImageDraw.Draw(letters)

    def row(y, value, typ, size, fill, edge=0):
        f = font(typ, round(k * size))
        d.text(
            (358 * k, y * k),
            value,
            fill,
            font=f,
            anchor="mm",
            stroke_fill="#331834",
            stroke_width=round(edge * k),
        )

    row(188, "All I Want", "brush", 115, "#fff4db", 3)
    row(361, "Christmas", "script", 209, "#35112a", 5)
    row(356, "Christmas", "script", 209, "#f9ab56", 2)
    row(352, "Christmas", "script", 209, "#ffedb3", 2)
    row(515, "Is You", "brush", 117, "#fff3dc", 3)
    row(625, "M A R I A H   C A R E Y", "caps", 24, "#ffdc98")
    row(259, "F O R", "caps", 27, "#ffdd98")
    letters = letters.rotate(5, center=(360 * k, 366 * k), resample=Image.Resampling.BICUBIC)
    shade = Image.new("RGBA", bg.size, "#160926")
    shade.putalpha(letters.getchannel("A").filter(ImageFilter.GaussianBlur(k * 9)))
    bg = Image.alpha_composite(Image.alpha_composite(bg, shade), letters)
    d = ImageDraw.Draw(bg)
    d.rounded_rectangle(tuple(round(v * k) for v in (35, 29, 251, 79)), round(k * 8), fill="#ffda64")
    tag = ImageFont.truetype(str(folder / "DelaGothicOne-Regular.ttf"), round(25 * k))
    d.text((143 * k, 52 * k), "AyaUke MV", font=tag, anchor="mm", fill="#141329")
    return bg.convert("RGBa").tobytes()


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    s = Studio(1920, 1080)
    scene = ("town", (-0.7, 5.6, -7.2), (-1.9, 7.31, -22), 53, 1.0, 0.18, 0.72, 0.0, 1.0, 0.0, 0.0)
    data = s.render(205.42, scene, artwork(folder, 1920, 1080), (1.0, 1.0, 0.0, 0.0))
    out = Image.frombytes("RGB", (1920, 1080), data).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    # The source beret is cropped at the top. Keep it flush with the frame.
    portrait = Image.open(folder / "thumb/portrait.png").convert("RGBA")
    if portrait.size != out.size:
        raise ValueError("A full 1920x1080 cutout is required")
    layer = Image.new("RGBA", out.size)
    layer.alpha_composite(portrait, (377, 0))
    edge = layer.getchannel("A").filter(ImageFilter.GaussianBlur(17))
    out.paste("#291136", (0, 0, *out.size), edge)
    out.paste(layer, mask=layer.getchannel("A"))
    out.save(folder / "cover-1080.png")
    for width in [1280, 320]:
        out.resize((width, width * 9 // 16), Image.Resampling.LANCZOS).save(
            folder / f"cover-{width}.jpg", quality=96, subsampling=0
        )
