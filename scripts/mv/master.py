"""MV 소리 마스터링 — 방송 클립 원본을 아주 가볍게 다듬어 유튜브용 영상에 쓴다(export.mjs가 mastered.wav가 있으면 그것을 쓴다).

원칙(2026-12-08 사용자와 정함): 아야 님 노래의 색은 그대로 — 원곡에 맞추는 기준곡 마스터링(Matchering)은 쓰지 않는다.
  1) 측정: 통합 라우드니스(BS.1770, pyloudnorm), 트루 피크(4배 오버샘플), 클리핑, 좌우 상관, 대역별 크기, 모노 합침 손실
  2) 처리(Pedalboard): 저역 웅웅거림 걷기(하이패스) → 목표 크기(−13 LUFS)로 게인 → 트루 피크가 천장을 넘을 때만 4배 오버샘플 리미터(직접 만든 것 — tp_limit)
  3) 점검: 목표 ±0.5 LU, 트루 피크 ≤ 천장, 클리핑 없음, 모노 합침에서 6dB 넘게 빠지는 대역 없음(mastering-engineer 스킬의 점검 목록에서 가져옴)
  4) 미리 듣기: 같은 구간을 AAC 128k로 — 처리 전 / 처리 전을 유튜브처럼 목표 크기로 맞춘 것 / 처리 후

사용: python scripts/mv/master.py --song kawaikute [--target -13] [--ceiling -1.0] [--hpf 35] [--preview 44,30]
      (--preview는 MV 시각 시작,길이 — 클립 시각 = MV 시각인 기준 클립 기준)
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


def level(x: np.ndarray, sr: int, a: int, b: int, amount: float, max_boost: float) -> tuple[np.ndarray, dict]:
    """조용한 부분만 천천히 끌어올리는 업워드 레벨러 — 큰 후렴은 그대로, 음의 순간 강약(어택)은 건드리지 않는다.
    3초 창의 단기 라우드니스가 곡의 큰 부분(상위 10%)보다 작은 만큼 amount배를 올린다(최대 max_boost dB, 무음은 올리지 않음).
    올림 곡선은 1초 앞을 내다봐 큰 소리 직전에 미리 내려오고(최솟값 필터), 0.6초로 부드럽게 이어 '펌핑'이 들리지 않게 한다."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d

    meter = pyln.Meter(sr)
    hop = sr // 2
    win = sr * 3
    centers, st = [], []
    for s in range(0, len(x) - win, hop):
        blk = x[s : s + win]
        v = meter.integrated_loudness(blk) if np.max(np.abs(blk)) > 1e-4 else -120.0
        centers.append((s + win / 2) / sr)
        st.append(v if np.isfinite(v) else -120.0)
    st = np.array(st)
    centers = np.array(centers)
    inside = (centers >= a / sr) & (centers <= b / sr) & (st > -45)
    ref = float(np.percentile(st[inside], 90))
    boost = np.where(st > -45, np.clip((ref - st) * amount, 0, max_boost), 0.0)
    # 100Hz 곡선으로: 1초 앞을 내다본 최솟값 → 0.6초 평균
    t100 = np.arange(0, len(x) / sr, 0.01)
    g = np.interp(t100, centers, boost)
    g = minimum_filter1d(g, size=100, origin=-49)
    g = uniform_filter1d(g, size=60)
    gain = 10 ** (np.interp(np.arange(len(x)) / sr, t100, g) / 20)
    y = (x * gain[:, None]).astype(np.float32)
    # 가장 많이 올린 자리 셋(20초 넘게 떨어진) + 가장 큰 자리 — 비교 듣기 바로가기용
    order = np.argsort(-boost)
    quiet = []
    for i in order:
        if not inside[i] or boost[i] < 1:
            continue
        if all(abs(centers[i] - q) > 20 for q in quiet):
            quiet.append(float(centers[i]))
        if len(quiet) == 3:
            break
    loud = float(centers[inside][np.argmax(st[inside])])
    return y, {"amount": amount, "max_boost_db": max_boost, "ref_lufs": round(ref, 1), "max_applied_db": round(float(g.max()), 2),
               "quiet_spots_src_s": [round(q, 1) for q in sorted(quiet)], "loud_spot_src_s": round(loud, 1)}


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
    p.add_argument("--level", type=float, default=0.0, help="조용한 부분 끌어올리기 세기 0~1(0 = 안 함). 곡의 표현을 바꾸므로 곡마다 들어 보고 정한다")
    p.add_argument("--level-max", type=float, default=6.0, help="끌어올리는 최대 dB")
    p.add_argument("--out", default=None, help="결과 wav(기본 work/<곡>/mastered.wav)")
    o = p.parse_args()

    work = WORK / o.song
    src = json.loads((work / "source.json").read_text(encoding="utf-8"))
    x, sr = sf.read(work / "source.wav", dtype="float32", always_2d=True)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, axis=1)
    off = float(src.get("offset", 0))
    dur = float(src["end"]) - float(src["start"])
    a, b = int(off * sr), min(len(x), int((off + dur) * sr))

    before = measure(x, sr, a, b)
    lv = None
    if o.level > 0:
        x, lv = level(x, sr, a, b, o.level, o.level_max)
        x_l = measure(x, sr, a, b)
        before_lufs = x_l["lufs"]
    else:
        before_lufs = before["lufs"]
    y, steps = master(x, sr, before_lufs, o.target, o.ceiling, o.hpf)
    if lv:
        steps["level"] = lv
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
    report = {"song": o.song, "target_lufs": o.target, "ceiling_dbtp": o.ceiling, "steps": steps, "before": before, "after": after, "checks": checks}
    (out.with_suffix(".json") if o.out else work / "master-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")

    if o.preview:
        start, length = (float(v) for v in o.preview.split(","))
        pv = work / "master-preview"
        pv.mkdir(exist_ok=True)
        s = off + start
        aac(work / "source.wav", pv / f"{o.song}-1-before.m4a", s, length)
        aac(work / "source.wav", pv / f"{o.song}-2-before-at-target.m4a", s, length, o.target - before["lufs"])
        aac(out, pv / f"{o.song}-3-after.m4a", s, length)

    print(json.dumps({"steps": steps, "before": {k: before[k] for k in ("lufs", "true_peak_db", "clipped_samples", "lr_correlation")},
                      "after": {k: after[k] for k in ("lufs", "true_peak_db", "clipped_samples", "lr_correlation")},
                      "mono_fold_min_db": min(after["mono_fold_db"].values()), "checks": checks, "out": str(out)}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
