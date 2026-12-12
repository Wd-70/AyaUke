"""치지직 다시보기에서 클립 구간을 영상(소리 포함)으로 받는다 → work/<곡>/clip.mp4

사용: python scripts/mv/fetch_video.py honeyheart --video 14695290 --start 10167 --end 10353
  --video    치지직 다시보기 번호(chzzk.naver.com/video/<번호>)
  --start/--end  클립 범위(다시보기 기준 초)
  --pad      앞뒤 여유(초, 기본 5 — fetch_audio.py와 같게 두면 파일 시각 = MV 시각 + pad로 맞는다)
  --height   최대 세로 해상도(기본 720). 화면을 자세히 볼 땐 1080
  --out      파일 이름(기본 clip.mp4). 노래 앞뒤 이야기까지 보려면 --pad 120 --out context.mp4 처럼
fetch_audio.py와 같은 방식으로 주소를 얻는다(yt-dlp는 치지직 추출이 깨져 있음).
"""
import argparse
import json
import subprocess

from common import FFMPEG, work_dir
from fetch_audio import get


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('song')
    ap.add_argument('--video', required=True)
    ap.add_argument('--start', type=float, required=True)
    ap.add_argument('--end', type=float, required=True)
    ap.add_argument('--pad', type=float, default=5)
    ap.add_argument('--height', type=int, default=720)
    ap.add_argument('--out', default='clip.mp4')
    a = ap.parse_args()

    c = get(f'https://api.chzzk.naver.com/service/v3/videos/{a.video}', a.video)['content']
    pb = get(f"https://apis.naver.com/neonplayer/vodplay/v2/playback/{c['videoId']}?key={c['inKey']}", a.video)
    sets = [s for p in pb['period'] for s in p['adaptationSet']]
    reps = [r for s in sets if s.get('mimeType') == 'video/mp4' for r in s['representation']]
    fit = [r for r in reps if int(r.get('height') or 0) <= a.height] or reps
    video = max(fit, key=lambda r: (int(r.get('height') or 0), int(r.get('bandwidth') or 0)))
    audio_sets = [s for s in sets if s.get('mimeType') == 'audio/mp4']

    start = max(0.0, a.start - a.pad)
    dur = a.end - start + a.pad
    cmd = [FFMPEG, '-y', '-v', 'error', '-ss', str(start), '-i', video['baseURL'][0]['value']]
    if audio_sets:  # 새 다시보기: 영상·소리 트랙이 따로
        cmd += ['-ss', str(start), '-i', audio_sets[0]['representation'][0]['baseURL'][0]['value'], '-map', '0:v:0', '-map', '1:a:0']
    out = work_dir(a.song) / a.out
    cmd += ['-t', str(dur), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-c:a', 'aac', '-b:a', '160k',
            '-movflags', '+faststart', str(out)]
    subprocess.run(cmd, check=True)
    meta = {'file': str(out), 'video': a.video, 'start': a.start, 'end': a.end, 'offset': a.start - start,
            'height': video.get('height'), 'title': c.get('videoTitle')}
    print(json.dumps(meta, ensure_ascii=False))


if __name__ == '__main__':
    main()
