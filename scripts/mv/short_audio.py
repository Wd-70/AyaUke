"""쇼츠 소리 — 마스터링한 곡(mastered.wav)에서 한 구간을 잘라 쇼츠용 WAV로.

  python scripts/mv/short_audio.py --song santa-tell-me --from 62.48 --to 82.5133 --loop --out short-chorus.wav
  python scripts/mv/short_audio.py --song santa-tell-me --from 149.0 --to 182.95 --fade-in 0.12 --fade-out 0.35 --out short-drop.wav

시각은 MV(클립) 시각. 결과의 0초 = --from (export.mjs --audio로 영상에 붙인다).

--loop: 쇼츠는 끝나면 처음으로 되돌아가 계속 돈다 — 끝에서 처음으로 넘어갈 때 노래가 이어지게.
  자르는 자리는 두 마디 첫 박(반주 타악기가 치는 순간) 바로 앞이라 반주는 박에서 박으로 이어진다.
  마지막 낱말(예: "next year")이 다음 마디 첫 박을 넘어 끌리면, 그 꼬리를 분리한 목소리(vocals.wav)에서 떼어 처음 위에 얹고,
  처음에 걸쳐 있던 앞 줄의 꼬리(예: "boy~")는 목소리만 빼 둔다. 그래서 처음 재생할 때도 첫 순간에 그 꼬리가 아주 작게 들린다.
  두 끝은 2ms씩 페이드해 이음매가 튀지 않게.
"""

import argparse
import json
from pathlib import Path

import numpy as np
import soundfile as sf

WORK = Path("D:/cache/ayauke-mv/work")


def rms(x):
    return float(np.sqrt(np.mean(x**2)) + 1e-12)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--song", required=True)
    ap.add_argument("--from", dest="start", type=float, required=True)
    ap.add_argument("--to", dest="end", type=float, required=True)
    ap.add_argument("--loop", action="store_true")
    ap.add_argument("--tail", type=float, default=0.7, help="--loop: 끝 너머에서 가져올 목소리 꼬리(초)")
    ap.add_argument("--head", type=float, default=0.25, help="--loop: 처음에서 뺄 앞 줄 목소리 꼬리(초)")
    ap.add_argument("--fade-in", type=float, default=0.0)
    ap.add_argument("--fade-out", type=float, default=0.0)
    ap.add_argument("--snap", action="store_true", help="--from/--to를 ±60ms 안 반주 타악기 치는 순간의 10ms 앞으로 옮긴다(마디 첫 박에서 자를 때)")
    ap.add_argument("--fps", type=float, default=60, help="--loop: 길이를 이 프레임 수의 정수배로")
    ap.add_argument("--out", required=True, help="작업 폴더 안 파일 이름 또는 경로")
    a = ap.parse_args()

    work = WORK / a.song
    off = json.loads((work / "source.json").read_text(encoding="utf-8"))["offset"]
    mixf = work / "mastered.wav"
    if not mixf.exists():
        mixf = work / "source.wav"
        print("mastered.wav가 없어 source.wav를 쓴다")
    mix, sr = sf.read(mixf, always_2d=True)
    if a.snap:
        inst, _ = sf.read(work / "instrumental.wav", always_2d=True)
        inst = inst.mean(1)

        def onset(t):
            i0 = round((t + off - 0.06) * sr)
            x = inst[i0 : i0 + round(0.12 * sr)] ** 2
            w = round(0.003 * sr)
            e = np.convolve(x, np.ones(w) / w, "same")
            return (i0 + int(np.argmax(np.diff(e)))) / sr - off - 0.010

        a.start = round(onset(a.start), 4)
        a.end = round(onset(a.end), 4)
        print(f"박에 맞춤: from {a.start} to {a.end}")
    if a.loop:
        n = round((a.end - a.start) * a.fps)
        a.end = round(a.start + n / a.fps, 6)
        print(f"고리 길이 {n}프레임 → to {a.end}")
    i0 = round((a.start + off) * sr)
    i1 = round((a.end + off) * sr)
    seg = mix[i0:i1].copy()

    if a.loop:
        voc, vsr = sf.read(work / "vocals.wav", always_2d=True)
        src, _ = sf.read(work / "source.wav", always_2d=True)
        assert vsr == sr
        # 분리 목소리는 마스터링 전 소리 — 이 구간의 마스터링 배율만큼 맞춘다
        g = rms(seg) / rms(src[i0:i1])
        n = round(a.tail * sr)
        tail = voc[i1 : i1 + n] * g
        w = np.ones(n)
        k = round(n * 0.6)
        w[n - k :] = 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, k))
        seg[:n] += tail * w[:, None]
        m = round(a.head * sr)
        wh = 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, m))
        seg[:m] -= voc[i0 : i0 + m] * g * wh[:, None]
        print(f"고리: 끝 너머 목소리 {a.tail}s를 처음에 얹고 앞 줄 꼬리 {a.head}s를 뺌 (배율 {g:.3f})")
        edge = round(0.002 * sr)
        ramp = np.linspace(0, 1, edge)[:, None]
        seg[:edge] *= ramp
        seg[-edge:] *= ramp[::-1]

    if a.fade_in > 0:
        n = round(a.fade_in * sr)
        seg[:n] *= np.linspace(0, 1, n)[:, None]
    if a.fade_out > 0:
        n = round(a.fade_out * sr)
        seg[-n:] *= np.linspace(1, 0, n)[:, None]

    peak = float(np.max(np.abs(seg)))
    if peak > 0.98:
        seg *= 0.98 / peak
        print(f"꼭지 {peak:.3f} → 0.98로 낮춤")
    out = Path(a.out)
    if not out.is_absolute():
        out = work / out
    sf.write(out, seg, sr, subtype="PCM_24")
    print(f"{out}: {a.start}~{a.end}초 ({len(seg) / sr:.3f}초)")


if __name__ == "__main__":
    main()
