# 아야가 아닌 MV 작업 지침 (다른 세션용)

이 레포의 MV 도구는 **아야 팬사이트의 클립 MV**용으로 만들어졌다.
이 문서는 그중 무엇을 그대로 쓰고, 무엇이 아야 전용이라 빼거나 바꿔야 하는지를 정리한다.
아야가 아닌 곡·인물·영상으로 MV를 만드는 세션이 대상이다.

먼저 `scripts/mv/README.md` 전체를 읽는다. 공용 도구·제작 순서·검수 목록은 거기에 있다.
이 문서는 README와 다른 점만 적는다.

## 0. 시작할 때 사용자에게 한 번에 물을 것

1. **곡**: 곡·아티스트, 음원 파일 위치, 공식 가사 출처, 번역 줄을 넣을지
2. **쓸 수 있는 범위**: 음원·영상의 권리와 결과물의 쓰임(개인 보관인지, 어디에 올리는지)
   - 아야 채널·아야 팬사이트에는 올리지 않는다.
3. **인물**: 누가 나오는지
   - 디자인 자료(전신 그림)를 받는다.
   - 얼굴(눈·입) 표현 방식을 묻는다. "눈·입을 그리지 않는다"는 아야 전용 규칙이다.
   - 인물 없이 만들 수도 있다.
4. **원본 영상**: 실사·방송 화면을 섞을지, 섞는다면 파일
5. **결과물**: 영상 파일만 만드는지, 썸네일도 필요한지

답을 받기 전에 장면을 그리지 않는다. 방향이 바뀌면 다시 그려야 한다.

## 1. 어디서 작업하나 — 아야 사이트와 섞지 않는다

이 레포의 main에 푸시하면 **아야 팬사이트에 바로 운영 배포**된다(Vercel). 아야가 아닌 작품은 main에 절대 들어가면 안 된다.

- **브랜치와 워크트리를 새로 만든다.**
  - 브랜치 `mv-studio`는 `mv-maker`에서 갈라낸다.
  - 워크트리는 `C:\Users\kjk70\.herdr\worktrees\ayauke-page\mv-studio`에 둔다.
  - main과 mv-maker로는 merge·push하지 않는다. 사용자가 원하면 나중에 별도 저장소로 분리한다.
- **건드리지 않는 곳**
  - 메인 워크트리 `F:/Data/Git/Nextjs/ayauke-page`
  - mv-maker·mv-codex 워크트리(진행 중인 아야 작업이 있다)
  - `D:\cache\ayauke-clip-analysis`
- **node_modules**: 워크트리에 없으면 `npm ci`를 한 번만 실행한다(동시에 두 번 실행하면 설치가 깨진다).
- **dev 서버**
  - 그 워크트리에서 자기 포트로 직접 띄운다(예: `npx next dev -p 3011`).
  - 사용자의 dev 서버(3001 등)는 끄지 않는다. node 프로세스를 넓게 죽이지 않는다.
  - 워크트리에서 `npm run build`를 하지 않는다.
- **git**
  - dev 서버가 켜진 워크트리에서 `rebase`·`checkout`으로 폴더를 지웠다 되살리지 않는다. 다른 브랜치를 반영할 땐 merge를 쓴다.
    - 2026-11-17에 이것 때문에 파일 감시기가 폭주해 메모리가 시간당 10GB씩 샜다.
  - `git stash`를 이름 없이 쓰지 않는다.
- **파일 두는 곳**
  - 음원·영상·모델 같은 무거운 파일은 `D:\cache`에 두고, 레포에는 코드만 커밋한다.
  - 음원·영상 파일은 커밋하지 않는다.

## 2. 그대로 쓰는 것 / 아야 전용이라 빼는 것

| 그대로 쓴다 | 아야 전용 — 쓰지 않거나 바꾼다 |
|---|---|
| `src/components/mv/types.ts`의 `MvWork`·`MvRenderer` 계약<br>(시각만으로 그리는 결정적 렌더러) | `approved-clips.json`·`registry.ts`의 클립 허용 목록과 `draft` |
| `engine.ts`(박 격자·가사 덩어리), `lyrics-doc.ts` | `/mv/[id]` 페이지<br>(DB `getPublicClip` → songId → 작품, `ClipPlayer`로 치지직 재생) |
| `paint.ts`·`ink.ts`·`depth.ts`·`people.ts` | `fetch_audio.py`·`fetch_video.py`(치지직 다시보기), `npm run mv:candidates` |
| `MvTimingEditor`(가사·효과 탭 편집기)와 저장 API의 "타이밍만 바꾼다" 규칙 | SongDetail DB 가사, `scripts/db/fix-lyrics.mjs` |
| 참고 코드:<br>`odo/pose.ts`(관절 인물), `santa-tell-me/hand.ts`(손), `cord.ts`, `dance.ts`의 방식,<br>`kawaikute/kit.ts`(망점·`cached`) | `aya.ts`·`chidori/figure.ts`의 아야 의상과 규칙<br>(눈·입 없음, 노란 바보털, 베레모) |
| `separate.py`·`analyze.py`·`align_lyrics.py`·`voice.py` | `thumb.mjs`의 라이브2D 잘라 붙이기(`cutout.py`)와 `AyaUke MV` 꼬리표(`thumb-portrait.ts`) |
| `sheet`·`motion`·`smooth`·`perf`·`export.mjs`·`master.py`·`refs.mjs`·`gen_image.py` | '아야 뮤비' 유튜브 채널, `youtube-auth`·`youtube-localize` 토큰(`D:\cache\ayauke-mv\secrets`) |
| README '검수 목록'의 '움직임'·'화면'·'만드는 법' 전부 | 방송일을 피하는 공개, 방송 채팅 홍보 금지, `live.mjs`(치지직 화면) |

## 3. 처음 만들 것 — DB·치지직 없는 로컬 무대

지금 무대는 "아야 클립(DB) → 곡 → 작품" 구조라, 아야 클립이 없는 작품은 페이지가 열리지 않는다.
첫 작업으로 로컬 무대를 만든다. 아래는 권장 설계이고, 세부는 그 세션이 정한다.

1. **작품 등록**
   - `src/components/mv/local-works.ts`에 `slug → () => import('./works-local/<slug>')`를 둔다.
   - 작품 폴더는 아야 작품(`works/`)과 섞이지 않게 `works-local/<slug>`로 한다.
2. **페이지(dev 전용)**
   - `src/app/mv-local/[slug]/page.tsx`와 `/edit`을 만든다.
   - `process.env.NODE_ENV !== 'development'`이면 `notFound()`로 막는다.
3. **소리 원천**
   - `MvStage`는 지금 `ClipPlayer.getCurrentTime()`에 묶여 있다.
   - `audioSrc`가 오면 `<audio>`로 재생하고 그 `currentTime`을 MV 시각으로 쓰게 넓힌다.
   - 음원은 `public/`에 두지 않는다(권리·용량·배포).
   - dev 전용 API(`/api/dev/mv-audio?slug=`, NODE_ENV로 막고 Range 지원)로 `D:/cache/ayauke-mv/work/<slug>/source.wav`를 보낸다.
   - 기존 `/mv/[id]` 동작은 그대로 둔다(아야 사이트에 영향이 없게).
4. **검수·내보내기 모드**
   - `?t=`(정지 화면), `?preview=`, `?export=1920`, `window.__mvSeek`, `window.__mvExport`가 로컬 무대에서도 똑같이 돌아야 한다.
   - 그래야 `sheet`·`motion`·`smooth`·`perf`·`export`·`thumb` 도구를 그대로 쓴다.
   - 도구들은 주소가 `${base}/mv/${id}`로 고정돼 있다. `--path /mv-local/<slug>` 옵션을 더한다.
5. **편집기 저장**
   - `timing-files.ts`의 키에 `local:<slug>`를 더한다.
   - 저장 API의 "등록된 파일만, 타이밍 값만" 제한은 유지한다.
6. **확인**: 로컬 무대를 만든 뒤 아야 작품 하나(예: `/mv/OL9zru8t9zzD`)가 전처럼 열리는지 본다.
   그다음 `npx tsc --noEmit -p .`(src 오류만 본다), eslint, vitest를 돌린다.

## 4. 소리 준비 (`fetch_audio.py` 대신)

1. 사용자가 준 음원을 같은 규격으로 바꾼다.
   - 규격: 44.1k 스테레오, 앞뒤 5초 여유(정렬기에 유리).
   ```bash
   ffmpeg -i <원본> -af "adelay=5000|5000,apad=pad_dur=5" -ar 44100 -ac 2 D:/cache/ayauke-mv/work/<slug>/source.wav
   ```
2. `source.json`을 직접 쓴다.
   ```json
   {"offset": 5.0, "start": 0, "end": <곡 길이>, "title": "<곡>"}
   ```
   - `video`가 없으므로 `export.mjs`는 `--no-footage`로 돌린다(원본 화면 받기를 건너뛴다).
3. 작업 폴더 이름(`<slug>`)이 `D:/cache/ayauke-mv/work/`의 기존 폴더와 겹치지 않는지 본다.
4. 그다음은 README와 같다.
   - `separate.py` → `analyze.py` → 큰 박 확인 → 가사 정렬·편집기 탭.
5. **마스터링**: `master.py`는 이미 크게 눌린 방송 음원을 가볍게 다듬는 용도다.
   - 공식·스튜디오 음원은 이미 마스터링돼 있으니 기본은 하지 않는다(`export.mjs --raw-audio`). 사용자에게 확인한다.
   - 음원 앞뒤 말소리를 지워야 하면 README '소리 마스터링'의 `--input source-clean.wav` 방식을 따른다.

## 5. 가사·인물·연출

- **가사**
  - 화면 가사는 공식 가사다. 가사 사이트 두 곳과 대조한다.
  - DB가 없으니 출처는 `PLAN.md`와 작업 폴더의 `lyrics.txt`에 남긴다.
  - 강제 정렬·음성 인식은 타이밍에만 쓴다.
- **인물**
  - 사용자 자료로 디자인을 확정하고, 인물을 먼저 완성 수준으로 만든 뒤 장면을 그린다.
  - 실존 인물의 초상, 다른 작품의 캐릭터, 공식 MV의 장면·상징을 그대로 그리지 않는다.
  - 품질 기준은 README 검수 목록을 그대로 따른다.
    - 굵기가 변하는 팔다리와 손(손가락마다 세 마디 — `hand.ts`)
    - 걸음 방향(무릎은 다리가 앞으로 나갈 때 접힌다)
    - 다리로 박을 타지 않는다(개다리춤처럼 보인다). 박은 고개로 탄다.
    - 춤은 곡마다 새로 짠다.
    - 클로즈업 소품은 입체·재질까지 그린다.
- **연출**
  - README '기획 원칙'과 '연출 참고'(`refs.mjs`)를 따른다.
  - 붉은 원 + 방사선 무늬, 박당 한 번 넘는 전체 화면 점멸은 어떤 작품에서도 금지다.
  - 실사 영상을 섞으면 README '원본 영상' 원칙을 따른다(늘 지금 화면, 얼굴을 모양 가운데에).
- **순서**: README '새 곡 순서'의 나~바를 그대로 따른다. 1단계 클립 고르기와 4단계 아야 자료는 위 0번 확인으로 대신한다.
  - `PLAN.md`는 사용자 확인을 받고 제작한다.
  - 구간마다 장면 모음을 보고 커밋한다.
  - 내 검수(정지 화면으로 못 본 것은 못 봤다고 보고)를 거친다.
  - 사용자 검수는 분:초 단위로 받는다.

## 6. 내보내기·썸네일·올리기

- **내보내기**
  ```bash
  node scripts/mv/export.mjs <slug> --song <slug> --no-footage --path /mv-local/<slug> --base http://localhost:<포트>
  ```
  - `--path`는 3번에서 더할 옵션이다.
  - 결과는 1080p60이고 `D:/cache/ayauke-mv/final/<slug>/`에 생긴다.
  - 내보내는 동안 작품 코드를 고치지 않는다.
- **썸네일**: 작품의 `thumbnail()`에서 그린다.
  - 라이브2D 잘라 붙이기와 `AyaUke MV` 꼬리표는 쓰지 않는다. 다른 꼬리표는 사용자가 정한다.
  - 320×180으로 줄여서 제목·얼굴이 읽히는지 본다.
  - 오른쪽 아래는 영상 길이 표시가 덮으니 비운다.
- **올리기**
  - '아야 뮤비' 채널과 그 토큰을 쓰지 않는다.
  - 어디에 올릴지는 사용자 지시를 따르고, 공개는 늘 사용자 확인 뒤에 한다.

## 7. 늘 지킬 것

- **소통**: 한국어로 답한다.
- **git**
  - 커밋만 하고, 푸시는 사용자가 말할 때만 한다(이 브랜치는 main으로 가지 않는다).
  - 커밋 꼬리말은 그 세션이 받은 형식을 쓴다.
- **확인 먼저**: 지우거나 덮어쓰는 일, 밖으로 나가는 일(업로드·게시)은 사용자에게 먼저 묻는다.
- **비밀·개인정보**
  - 비밀값(토큰 등)은 레포 밖에 둔다.
  - 사용자의 이메일·개인정보를 외부 요청에 넣지 않는다.
- **마무리**: 끝나면 배운 것을 README '검수 목록'에 더한다(아야 작품에도 쓸 수 있는 것만).
