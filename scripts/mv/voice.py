"""보컬 반응 곡선 — 분리 보컬(vocals.wav)의 세기와 음높이를 작품이 읽는 voice.ts로 낸다.

    python scripts/mv/voice.py <곡> --duration <클립 길이> [--fps 25]

→ D:\\cache\\ayauke-mv\\work\\<곡>\\voice.ts (작품 폴더로 복사해 쓴다)
  level: 보컬 세기 0~100 (99.5 백분위 = 100)
  pitch: 음높이 MIDI×10 (0 = 소리 없음/무성). 비브라토(떨림)는 작품 쪽에서 이 곡선의 짧은 흔들림으로 계산한다.

음높이는 pyin. 옥타브를 한 단계 잘못 잡는 일이 있어(만개화 62.5초 C6을 C5로 읽음) 큰 도약은
앞뒤 0.5초 중앙값과 비교해 옥타브를 바로잡는다 — 그래도 곡 최고음은 주파수로 한 번 확인할 것(README '음높이').
"""
import argparse
import json

import librosa
import numpy as np

from common import work_dir


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('song')
    ap.add_argument('--duration', type=float, required=True)
    ap.add_argument('--fps', type=int, default=25)
    a = ap.parse_args()
    d = work_dir(a.song)
    offset = json.loads((d / 'source.json').read_text(encoding='utf-8'))['offset']
    sr = 22050
    hop = sr // a.fps
    y, _ = librosa.load(str(d / 'vocals.wav'), sr=sr, mono=True)
    y = y[int(offset * sr):int((offset + a.duration) * sr)]
    n = int(a.duration * a.fps)

    rms = librosa.feature.rms(y=y, frame_length=hop * 2, hop_length=hop)[0][:n]
    rms = np.convolve(rms, np.ones(3) / 3, mode='same')
    level = np.clip(rms / (np.percentile(rms, 99.5) or 1), 0, 1)

    f0, voiced, _ = librosa.pyin(y, fmin=140, fmax=1400, sr=sr, frame_length=2048, hop_length=hop)
    midi = librosa.hz_to_midi(np.where(voiced, f0, np.nan))[:n]
    # 옥타브 오인 바로잡기: pyin이 C6을 C5로 읽는 일이 있다(만개화 202초). 그 자리의 스펙트럼에서
    # f0 성분이 2·f0 성분보다 훨씬 약하면(진짜 음은 한 옥타브 위) 12반음 올린다.
    S = np.abs(librosa.stft(y, n_fft=4096, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=4096)
    fixed = midi.copy()
    for i in range(min(len(midi), S.shape[1])):
        if np.isnan(midi[i]):
            continue
        hz = librosa.midi_to_hz(midi[i])
        band = lambda f: S[(freqs > f * 0.96) & (freqs < f * 1.04), i].max(initial=0)
        if band(hz) * 6 < band(hz * 2):
            fixed[i] = midi[i] + 12
    quiet = level < 0.06
    pitch = np.where(np.isnan(fixed) | quiet, 0, np.round(fixed * 10)).astype(int)
    lv = np.round(level * 100).astype(int)
    pitch = np.pad(pitch, (0, max(0, n - len(pitch))))[:n]
    lv = np.pad(lv, (0, max(0, n - len(lv))))[:n]

    lines = [
        '// 자동 생성 — 분리 보컬 세기·음높이(scripts/mv/voice.py). 손으로 고치지 말 것.',
        '// level: 0~100, pitch: MIDI×10 (0 = 소리 없음). fps 간격.',
        "import type { MvVoice } from '../../voice';",
        '',
        'export const VOICE: MvVoice = {',
        f'  fps: {a.fps},',
        f'  level: [{",".join(map(str, lv))}],',
        f'  pitch: [{",".join(map(str, pitch))}],',
        '};',
        '',
    ]
    (d / 'voice.ts').write_text('\n'.join(lines), encoding='utf-8')
    top = np.nanmax(np.where(pitch > 0, pitch, np.nan)) / 10
    print('→', d / 'voice.ts', f'({n}칸, 최고음 MIDI {top:.1f} = {librosa.midi_to_note(top)})')


if __name__ == '__main__':
    main()
