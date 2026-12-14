"""Build an offline cue review sheet. Keep source lyrics and media out of git."""

import json
import sys
from pathlib import Path

from titles import cues, korean


def build(folder):
    pairs = cues(folder)
    rows = [(t, s, k) for (t, s), k in zip(pairs, korean(folder), strict=True)]

    def stamp(t):
        m, ms = divmod(round(t * 1000), 60000)
        return f"00:{m:02}:{ms // 1000:02},{ms % 1000:03}"

    stops = [t for t, _, _ in rows[1:]] + [235.83]
    stops[8] = 56.45
    blocks = [
        f"{i}\n{stamp(t)} --> {stamp(stop)}\n{k}\n"
        for i, ((t, _, k), stop) in enumerate(zip(rows, stops, strict=True), 1)
    ]
    (folder / "ko.srt").write_text("\n".join(blocks), encoding="utf-8-sig")
    data = json.dumps(rows, ensure_ascii=False).replace("<", r"\u003c")
    html = Path(__file__).with_name("review.html").read_text(encoding="utf8")
    (folder / "sync.html").write_text(html.replace("/*CUES*/[]", data), encoding="utf8")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
