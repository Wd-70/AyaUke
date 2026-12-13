"""Preserve original clock. Restore the chimes locally and fade into the accompaniment."""

import sys
from pathlib import Path

import numpy as np
import soundfile as sf


def prepare(folder):
    x, sr = sf.read(folder / "mastered.wav")
    backing, s = sf.read(folder / "instrumental.wav")
    assert s == sr == 44100 and x.shape == backing.shape
    n = round(246 * sr)
    x = x[5 * sr : 5 * sr + n].copy()
    backing = backing[5 * sr : 5 * sr + n]
    t = np.arange(n) / sr

    def ramp(l, r):
        return np.sin(np.clip((t - l) / (r - l), 0, 1) * np.pi / 2) ** 2

    region = slice(round(3.25 * sr), round(3.93 * sr))
    gain = np.linalg.norm(x[region]) / np.linalg.norm(backing[region])
    k = (ramp(3.68, 3.97) - ramp(5.24, 5.85))[:, None]
    x += (gain * backing - x) * k
    # Short throat-clear between the drum fill and the next sung pickup.
    vocals, v_sr = sf.read(folder / "vocals.wav")
    assert v_sr == sr and vocals.shape[1] == x.shape[1]
    region = slice(round(58.2 * sr), round(59.1 * sr))
    k = (ramp(58.23, 58.4) - ramp(58.8, 59.05))[region, None]
    x[region] -= 0.82 * vocals[5 * sr : 5 * sr + n][region] * k
    x += (backing * 0.63 - x) * ramp(235.7, 237.13)[:, None]
    x *= (ramp(2, 2.52) * (1 - ramp(239.3, 245.5)))[:, None]
    sf.write(folder / "film.wav", x, sr, subtype="PCM_24")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
