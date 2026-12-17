// 곡(SongDetail _id) → 타이밍 파일(레포 루트 기준 경로): 가사 lyrics.json, 효과 cues.json.
// 로컬 타이밍 편집기의 저장 API가 이 목록에 있는 파일만 쓴다(임의 경로 쓰기 방지).
export const TIMING_FILES: Record<string, { lyrics: string; cues?: string }> = {
  '68610d1f042fb27d04542372': {
    lyrics: 'src/components/mv/works/santa-tell-me/lyrics.json',
    cues: 'src/components/mv/works/santa-tell-me/cues.json',
  },
  '686f6ce9f4cd24e5e3c69f34': {
    lyrics: 'src/components/mv/works/honeyheart/lyrics.json',
    cues: 'src/components/mv/works/honeyheart/cues.json',
  },
  '68610d4b042fb27d04542791': {
    lyrics: 'src/components/mv/works/samurai-heart/lyrics.json',
    cues: 'src/components/mv/works/samurai-heart/cues.json',
  },
  '68610d51042fb27d04542823': {
    lyrics: 'src/components/mv/works/katappo/lyrics.json',
    cues: 'src/components/mv/works/katappo/cues.json',
  },
  '68610d4c042fb27d045427ac': {
    lyrics: 'src/components/mv/works/odo/lyrics.json',
    cues: 'src/components/mv/works/odo/cues.json',
  },
  '6a3ea053f8b2d65ca2e858ec': {
    lyrics: 'src/components/mv/works/chidori/lyrics.json',
    cues: 'src/components/mv/works/chidori/cues.json',
  },
  '68610d2f042fb27d045424f5': {
    lyrics: 'src/components/mv/works/mangaehwa/lyrics.json',
    cues: 'src/components/mv/works/mangaehwa/cues.json',
  },
  '68610d53042fb27d04542860': {
    lyrics: 'src/components/mv/works/kawaikute/lyrics.json',
    cues: 'src/components/mv/works/kawaikute/cues.json',
  },
};
