"""MV 소리 마스터링 — 방송 클립 원본을 아주 가볍게 다듬어 유튜브용 영상에 쓴다(export.mjs가 mastered.wav가 있으면 그것을 쓴다).

원칙(2026-12-08 사용자와 정함): 아야 님 노래의 색은 그대로 — 원곡에 맞추는 기준곡 마스터링(Matchering)은 쓰지 않는다.
  1) 측정: 통합 라우드니스(BS.1770, pyloudnorm), 트루 피크(4배 오버샘플), 클리핑, 좌우 상관, 대역별 크기, 모노 합침 손실
  2) 처리(Pedalboard): 저역 웅웅거림 걷기(하이패스) → 목표 크기(−13 LUFS)로 게인 → 트루 피크가 천장을 넘을 때만 4배 오버샘플 리미터(직접 만든 것 — tp_limit)
  3) 점검: 목표 ±0.5 LU, 트루 피크 ≤ 천장, 클리핑 없음, 모노 합침에서 6dB 넘게 빠지는 대역 없음(mastering-engineer 스킬의 점검 목록에서 가져옴)
  4) 미리 듣기: 같은 구간을 AAC 128k로 — 처리 전 / 처리 전을 유튜브처럼 목표 크기로 맞춘 것 / 처리 후

사용: python scripts/mv/master.py --song kawaikute [--target -13] [--ceiling -1.0] [--hpf 35] [--preview 44,30] [--input source-clean.wav]
      (--preview는 MV 시각 시작,길이 — 클립 시각 = MV 시각인 기준 클립 기준)
      --input: 작업 폴더 안의 다른 원본(source.wav와 같은 시간축) — 노래 앞 말소리를 분리해 지운 판 등.
      source.wav가 아니면 보고서에 input으로 남고, export.mjs는 작품의 mute(말소리 구간 음소거)를 건너뛴다(이미 지웠으므로).
결과: D:/cache/ayauke-mv/work/<곡>/mastered.wav · master-report.json · master-preview/*.m4a
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from pedalboard import Gain, HighpassFilter, Pedalboard
from scipy.signal import resample_poly

WORK = Path("D:/cache/ayauke-mv/work")
OCTAVES = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]


def true_peak_db(x: np.ndarray) -> float:
    up = resample_poly(x, 4, 1, axis=0)
    return float(20 * np.log10(np.max(np.abs(up)) + 1e-12))


def band_db(x: np.ndarray, sr: int) -> dict:
    """옥타브 대역별 평균 크기(dB, 상대값)"""
    spec = np.abs(np.fft.rfft(x[: sr * 60] if len(x) > sr * 60 else x, axis=0)) ** 2
    freqs = np.fft.rfftfreq(min(len(x), sr * 60), 1 / sr)
    out = {}
    for f in OCTAVES:
        m = (freqs >= f / np.sqrt(2)) & (freqs < f * np.sqrt(2))
        out[str(f)] = float(10 * np.log10(spec[m].mean() + 1e-20)) if m.any() else None
    return out


def measure(x: np.ndarray, sr: int, a: int, b: int) -> dict:
    seg = x[a:b]
    meter = pyln.Meter(sr)
    lr = seg if seg.ndim == 2 else np.stack([seg, seg], axis=1)
    mono = lr.mean(axis=1)
    bands_l, bands_r, bands_m = band_db(lr[:, 0], sr), band_db(lr[:, 1], sr), band_db(mono, sr)
    fold = {}
    for f in bands_m:
        if bands_m[f] is None:
            continue
        side = 10 * np.log10((10 ** (bands_l[f] / 10) + 10 ** (bands_r[f] / 10)) / 2)
        fold[f] = round(bands_m[f] - side, 2)
    return {
        "lufs": round(float(meter.integrated_loudness(lr)), 2),
        "true_peak_db": round(true_peak_db(lr), 2),
        "clipped_samples": int(np.sum(np.abs(lr) >= 0.999)),
        "lr_correlation": round(float(np.corrcoef(lr[:, 0], lr[:, 1])[0, 1]), 3),
        "bands_db": {f: (round(v, 1) if v is not None else None) for f, v in bands_m.items()},
        "mono_fold_db": fold,
    }


def parallel(x: np.ndarray, sr: int, a: int, b: int, mix_db: float, depth_db: float = 14.0, ratio: float = 6.0) -> tuple[np.ndarray, dict]:
    """병렬 압축 — 원본은 그대로 두고, 강하게 누른 복사본을 원본 밑에 mix_db만큼 섞는다. 곡 전체에 같은 설정.
    큰 부분에서는 복사본이 원본보다 훨씬 작아 거의 안 바뀌고, 작은 부분에서는 복사본이 상대적으로 커서 작은 소리가 올라온다.
    빠른 압축(어택 3ms·릴리스 120ms)이라 볼륨이 움직이는 느낌이 아니라 소리가 촘촘해지는 쪽으로 들린다.
    (3초 단위로 볼륨을 올렸다 내리던 레벨러는 '실시간으로 볼륨을 조정하는 느낌'이라 뺐다 — 2026-12-08 사용자)"""
    from pedalboard import Compressor

    meter = pyln.Meter(sr)
    lufs = meter.integrated_loudness(x[a:b])
    thr = lufs - depth_db
    c = Pedalboard([Compressor(threshold_db=thr, ratio=ratio, attack_ms=3.0, release_ms=120.0)])(x.T.astype(np.float32), sr).T
    lc = meter.integrated_loudness(c[a:b])
    c = c * 10 ** ((lufs - lc) / 20)  # 복사본을 원본과 같은 크기로 맞춘 뒤 mix_db만큼 낮춰 섞는다
    y = (x + c * 10 ** (mix_db / 20)).astype(np.float32)
    return y, {"mix_db": mix_db, "threshold_db": round(thr, 1), "ratio": ratio, "attack_ms": 3.0, "release_ms": 120.0}

def master(x: np.ndarray, sr: int, lufs_now: float, target: float, ceiling: float, hpf: float) -> tuple[np.ndarray, dict]:
    chain = Pedalboard([HighpassFilter(cutoff_frequency_hz=hpf), Gain(gain_db=target - lufs_now)])
    y = chain(x.T.astype(np.float32), sr).T
    steps = {"hpf_hz": hpf, "gain_db": round(target - lufs_now, 2), "limiter": None}
    tp = true_peak_db(y)
    if tp > ceiling:
        y = tp_limit(y, sr, ceiling - 0.3)
        steps["limiter"] = {"threshold_db": ceiling - 0.3, "ramp_ms": 50, "oversample": 4, "tp_before": round(tp, 2), "tp_after": round(true_peak_db(y), 2)}
    return y, steps


def tp_limit(y: np.ndarray, sr: int, thr_db: float, ramp_ms: float = 50) -> np.ndarray:
    """트루 피크 리미터 — 4배 오버샘플로 샘플 사이 봉우리까지 보고, 문턱을 넘는 곳만 앞뒤 ramp_ms에 걸쳐 부드럽게 줄인다.
    (Pedalboard Limiter는 문턱을 0dB로 끌어올리는 보정과 0dB 클리퍼가 붙어 있어 크기가 바뀌고 잘림이 생겼다 — 2026-12-08)
    최솟값 필터(반경 R) 뒤 같은 폭 평균이라 어느 점에서도 필요한 만큼보다 덜 줄이지 않는다."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d

    thr = 10 ** (thr_db / 20)
    up = np.abs(resample_poly(y, 4, 1, axis=0)).max(axis=1)
    n = len(y)
    env = up[: n * 4].reshape(n, 4).max(axis=1) if len(up) >= n * 4 else np.pad(up, (0, n * 4 - len(up))).reshape(n, 4).max(axis=1)
    g = np.minimum(1.0, thr / np.maximum(env, 1e-9))
    r = max(1, int(sr * ramp_ms / 1000))
    g = minimum_filter1d(g, size=2 * r + 1)
    g = uniform_filter1d(g, size=2 * r + 1)
    return (y * g[:, None]).astype(np.float32)


def aac(src: Path, out: Path, start: float, dur: float, gain_db: float = 0.0):
    af = ["-af", f"volume={gain_db}dB"] if abs(gain_db) > 0.01 else []
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(start), "-t", str(dur), "-i", str(src), *af, "-c:a", "aac", "-b:a", "128k", str(out)], check=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--song", required=True)
    # −13: 유튜브(약 −14 기준)가 늘 1dB쯤 줄여 트는 쪽 — −14로 딱 맞추면 유튜브 측정이 조금 작게 잡을 때 다른 영상보다 작게 들린다
    p.add_argument("--target", type=float, default=-13.0)
    p.add_argument("--ceiling", type=float, default=-1.0)
    # 50Hz로 두니 63Hz(반주 킥 몸통)까지 2dB 깎였다 — 35Hz면 그 아래 웅웅거림만 걷힌다
    p.add_argument("--hpf", type=float, default=35.0)
    p.add_argument("--preview", default=None, help="MV 시각 시작,길이 (예: 44,30)")
    # 기본 B(−12dB) — 2026-12-09 사용자가 비교해 듣고 여섯 곡 모두 B로 정함(C −5는 과한 부분이 있었다). 끄려면 --parallel off
    p.add_argument("--parallel", default="-12", help="병렬 압축 복사본을 섞는 양(dB). off = 안 함")
    p.add_argument("--out", default=None, help="결과 wav(기본 work/<곡>/mastered.wav)")
    p.add_argument("--input", default="source.wav", help="작업 폴더 안의 원본 wav(source.wav와 같은 시간축)")
    o = p.parse_args()

    work = WORK / o.song
    src = json.loads((work / "source.json").read_text(encoding="utf-8"))
    x, sr = sf.read(work / o.input, dtype="float32", always_2d=True)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, axis=1)
    off = float(src.get("offset", 0))
    dur = float(src["end"]) - float(src["start"])
    a, b = int(off * sr), min(len(x), int((off + dur) * sr))

    before = measure(x, sr, a, b)
    lv = None
    if str(o.parallel).lower() != "off":
        x, lv = parallel(x, sr, a, b, float(o.parallel))
        x_l = measure(x, sr, a, b)
        before_lufs = x_l["lufs"]
    else:
        before_lufs = before["lufs"]
    y, steps = master(x, sr, before_lufs, o.target, o.ceiling, o.hpf)
    if lv:
        steps["parallel"] = lv
    after = measure(y, sr, a, b)
    # 리미터가 걸려 크기가 조금 줄었으면 한 번 더 맞춘다(리미터는 다시 걸지 않을 만큼만)
    if abs(after["lufs"] - o.target) > 0.3:
        room = o.ceiling - after["true_peak_db"]
        fix = max(-3.0, min(o.target - after["lufs"], room - 0.05))
        if abs(fix) > 0.05:
            y = (y * 10 ** (fix / 20)).astype(np.float32)
            steps["trim_db"] = round(fix, 2)
            after = measure(y, sr, a, b)

    out = Path(o.out) if o.out else work / "mastered.wav"
    sf.write(out, y, sr, subtype="PCM_24")

    checks = {
        "loudness": "PASS" if abs(after["lufs"] - o.target) <= 0.5 else "WARN",
        "true_peak": "PASS" if after["true_peak_db"] <= o.ceiling + 0.05 else "FAIL",
        "clipping": "PASS" if after["clipped_samples"] == 0 else "FAIL",
        "mono_fold": "PASS" if min(after["mono_fold_db"].values()) > -6 else "FAIL",
        "phase": "PASS" if after["lr_correlation"] > 0 else "WARN",
    }
    report = {"song": o.song, "input": o.input, "target_lufs": o.target, "ceiling_dbtp": o.ceiling, "steps": steps, "before": before, "after": after, "checks": checks}
    (out.with_suffix(".json") if o.out else work / "master-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")

    if o.preview:
        start, length = (float(v) for v in o.preview.split(","))
        pv = work / "master-preview"
        pv.mkdir(exist_ok=True)
        s = off + start
        aac(work / o.input, pv / f"{o.song}-1-before.m4a", s, length)
        aac(work / o.input, pv / f"{o.song}-2-before-at-target.m4a", s, length, o.target - before["lufs"])
        aac(out, pv / f"{o.song}-3-after.m4a", s, length)

    print(json.dumps({"steps": steps, "before": {k: before[k] for k in ("lufs", "true_peak_db", "clipped_samples", "lr_correlation")},
                      "after": {k: after[k] for k in ("lufs", "true_peak_db", "clipped_samples", "lr_correlation")},
                      "mono_fold_min_db": min(after["mono_fold_db"].values()), "checks": checks, "out": str(out)}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
