"""Build an offline cue review sheet. Keep source lyrics and media out of git."""

import json
import sys
from pathlib import Path

from titles import cues


def build(folder):
    data = json.dumps(cues(folder), ensure_ascii=False).replace("<", r"\u003c")
    html = Path(__file__).with_name("review.html").read_text(encoding="utf8")
    (folder / "sync.html").write_text(html.replace("/*CUES*/[]", data), encoding="utf8")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
