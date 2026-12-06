// 보컬 반응 — 분리 보컬의 세기·음높이 곡선(scripts/mv/voice.py가 만든 works/<곡>/voice.ts)을 시각으로 읽는다.
// 반주 엔벨로프(envelope.ts)가 '박·소리 크기'라면 이것은 '목소리' — 꽃이 목소리만큼 열리고, 선이 비브라토에 떨리고, 최고음에 터진다.
import { clamp, lerp } from './engine';

export interface MvVoice {
  fps: number;
  /** 보컬 세기 0~100 */
  level: number[];
  /** MIDI×10, 0 = 소리 없음 */
  pitch: number[];
}

export interface VoicePeak {
  /** 최고음 근처를 끌기 시작한 시각 */
  t: number;
  end: number;
  /** 그 구간의 가장 높은 음(MIDI) */
  midi: number;
}

export function decodeVoice(v: MvVoice, opts: { peakBelow?: number; peakMin?: number } = {}) {
  const n = v.level.length;
  const L = Float32Array.from(v.level, (x) => x / 100);
  const P = Float32Array.from(v.pitch, (x) => x / 10);

  // 0.4초 이동 평균(유성음만) — 원래 음높이에서 이것을 뺀 것이 떨림
  const w = Math.max(1, Math.round(v.fps * 0.2));
  const S = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    let k = 0;
    for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++)
      if (P[j] > 0) {
        s += P[j];
        k++;
      }
    S[i] = k ? s / k : 0;
  }

  // 곡 최고음 — 튀는 오인 몇 칸에 끌려가지 않게 유성음의 99.5 백분위
  const voicedSorted = Array.from(P).filter((p) => p > 0).sort((a, b) => a - b);
  const top = voicedSorted.length ? voicedSorted[Math.floor((voicedSorted.length - 1) * 0.995)] : 0;

  // 최고음 구간: 최고음 peakBelow(기본 1.5반음) 안을 peakMin(기본 0.3초) 넘게 끈 곳
  const peaks: VoicePeak[] = [];
  const thr = top - (opts.peakBelow ?? 1.5);
  const minLen = (opts.peakMin ?? 0.3) * v.fps;
  for (let i = 0; i < n; ) {
    if (P[i] >= thr) {
      let j = i;
      let m = 0;
      // 0.12초 이하의 끊김은 같은 음으로 본다
      while (j < n && (P[j] >= thr || (j + 3 < n && (P[j + 1] >= thr || P[j + 2] >= thr || P[j + 3] >= thr)))) {
        m = Math.max(m, P[j]);
        j++;
      }
      if (j - i >= minLen) peaks.push({ t: i / v.fps, end: j / v.fps, midi: m });
      i = j + 1;
    } else i++;
  }

  const sample = (arr: Float32Array, t: number, holdZero: boolean) => {
    const x = t * v.fps;
    const i = Math.floor(x);
    if (i < 0 || i >= n - 1) return 0;
    const a = arr[i];
    const b = arr[i + 1];
    if (holdZero && (a === 0 || b === 0)) return x - i < 0.5 ? a : b;
    return lerp(a, b, x - i);
  };

  return {
    top,
    peaks,
    /** 보컬 세기 0~1 */
    level: (t: number) => sample(L, t, false),
    /** 세기를 attack/release로 다듬은 것 — 꽃이 열리고 닫히는 데 쓴다(뒤로만 본다: 결정적) */
    levelSmooth(t: number, release = 0.6) {
      let m = 0;
      const steps = Math.ceil(release * v.fps);
      for (let s = 0; s <= steps; s++) {
        const tt = t - s / v.fps;
        m = Math.max(m, sample(L, tt, false) * (1 - s / (steps + 1)));
      }
      return m;
    },
    /** 음높이(MIDI, 소리 없으면 0) */
    pitch: (t: number) => sample(P, t, true),
    voiced: (t: number) => sample(P, t, true) > 0,
    /** 떨림(반음) — 비브라토·꺾기. 소리 없으면 0 */
    vibrato(t: number) {
      const p = sample(P, t, true);
      const s = sample(S, t, true);
      return p > 0 && s > 0 ? clamp(p - s, -2, 2) : 0;
    },
    /**
     * 선으로 그리기 좋은 음높이 — 0.12초 평균으로 다듬고, 숨 쉬는 틈(무성)에는 직전 음을 hold초 동안 붙잡은 채 fade를 0으로 내린다.
     * 무성에서 음높이가 0으로 떨어져 선이 아래로 튀는 것을 막는다.
     */
    melody(t: number, hold = 0.6): { midi: number; fade: number } {
      const step = 1 / v.fps;
      for (let back = 0; back <= hold; back += step) {
        const tt = t - back;
        let s = 0;
        let k = 0;
        for (let d = -0.06; d <= 0.06; d += step) {
          const p = sample(P, tt + d, true);
          if (p > 0) {
            s += p;
            k++;
          }
        }
        if (k) return { midi: s / k, fade: clamp(1 - back / hold) };
      }
      return { midi: 0, fade: 0 };
    },
    /** 음높이를 lo~hi(MIDI) 사이 0~1로 */
    height: (t: number, lo = 55, hi = top) => {
      const p = sample(P, t, true);
      return p > 0 ? clamp((p - lo) / (hi - lo)) : 0;
    },
    /**
     * a~b 구간 안에서 '그 구간의' 가장 높은 음 근처(below 반음 안)를 minLen초 넘게 끈 곳 — 곡 최고음이 없는 구간(한 옥타브 낮게 부른 후렴1 등)의 정점.
     */
    peaksIn(a: number, b: number, below = 1, minLen = 0.25): VoicePeak[] {
      const i0 = Math.max(0, Math.floor(a * v.fps));
      const i1 = Math.min(n, Math.ceil(b * v.fps));
      let m = 0;
      for (let i = i0; i < i1; i++) m = Math.max(m, P[i]);
      const out: VoicePeak[] = [];
      for (let i = i0; i < i1; ) {
        if (P[i] >= m - below) {
          let j = i;
          while (j < i1 && (P[j] >= m - below || (j + 2 < i1 && (P[j + 1] >= m - below || P[j + 2] >= m - below)))) j++;
          if (j - i >= minLen * v.fps) out.push({ t: i / v.fps, end: j / v.fps, midi: m });
          i = j + 1;
        } else i++;
      }
      return out;
    },
    /** 지금 가장 최근에 시작한 최고음 구간과 그 시작 뒤 경과 초(없으면 null) */
    peakAt(t: number): { peak: VoicePeak; age: number } | null {
      for (let i = peaks.length - 1; i >= 0; i--) if (t >= peaks[i].t) return { peak: peaks[i], age: t - peaks[i].t };
      return null;
    },
  };
}

export type Voice = ReturnType<typeof decodeVoice>;
