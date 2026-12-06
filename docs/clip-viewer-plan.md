# 노래책 클립 재생 화면 개편 + 클립 출처 (2026-12-06)

노래책 곡 상세(`SongDetailModal`)의 '라이브클립' 탭과 클립 데이터의 '출처'를 고친다.
작업은 세 묶음(A·B·C)으로 나눴다. 각 묶음은 자기 git worktree·브랜치에서 진행한다.

## 공통 규칙 (모든 묶음)

- **작업 위치**: 지시받은 worktree 폴더에서만 작업한다. `F:\Data\Git\Nextjs\ayauke-page`(main 폴더)는 읽지도 고치지도 않는다 — 사용자의 dev 서버가 돌고 있다.
- **git**: 자기 브랜치에 커밋만 한다. push·merge·rebase·브랜치 삭제 금지. 커밋 메시지는 영어 Conventional Commits(`feat(clips): ...`). 끝나면 작업 트리를 깨끗하게(커밋 완료) 둔다.
- **건드리지 말 것**: `src/app/game/_games/super-honeyz/**`, `scripts/clip-analysis/`, `.me`, `.claude/settings.local.json`.
- **DB**: 운영 DB에 접근하지 않는다. worktree에는 `.env.local`이 없다 — 만들거나 복사하지 않는다. 데이터 로직은 `MongoMemoryServer` 통합 테스트로 확인한다(예: `src/domains/archive/clip-create.integration.test.ts`).
- **프로세스**: node 프로세스를 넓게 죽이지 않는다(사용자 dev 서버). 서버를 띄워야 하면 3005가 아닌 다른 포트를 쓰고 끝나면 자기 PID만 종료.
- **설치**: worktree에서 처음 한 번 `npm ci`.
- **코드 규칙**: `ARCHITECTURE.md`, `CLAUDE.md`를 따른다. 새 API는 `withApi`. 알림은 `useToast`(alert 금지). 오버레이는 `useOverlayHistory`/`shared/motion/Sheet`. UI 문구는 짧고 쉬운 한국어 존댓말(기존 화면 말투).
- **검증(끝내기 전 전부 통과)**: `npx tsc --noEmit -p .`, 바꾼 파일 `npx eslint`, 관련 테스트. UI는 실제 컴포넌트를 vite로 번들해 Playwright로 띄우고 API·영상만 가짜로 바꾸는 **hermetic 브라우저 테스트**를 쓴다 — 본보기: `src/components/clip/edit/clip-editor.browser.test.ts`, `clip-creator.browser.test.ts`.
  - 이미 깨져 있는 테스트: `src/app/admin/tabs/clip-workflow/mobile-workflow.browser.test.ts` 2개(옛 "시작 시간 (초)" 라벨). `admin-overview.browser.test.ts`는 전체 동시 실행 때만 흔들린다(단독 통과). 이것들은 고치지 않아도 된다.
- **보고**: 끝나면 마지막 메시지에 ① 커밋 목록 ② 바꾼 동작 요약 ③ 테스트 결과(명령과 통과/실패 수) ④ 못 한 것·판단이 필요한 것을 적는다. 막히면 추측으로 밀지 말고 멈춰서 질문을 적는다.

## 지금 상태 (조사 결과)

- 데스크톱: 플레이어가 전체 폭 + 높이 40vh 제한이라 재생 시 양옆이 검은 띠, 목록은 한 줄만 보인다. 휴대폰: 플레이어와 목록이 한 스크롤이라 목록을 내리면 플레이어가 사라진다.
- 재생을 시작하면 무슨 클립인지(날짜·등록자·방송) 안 보인다(포스터에만 있음).
- 연속 재생(끝나면 다음 클립)은 있지만 스위치·이전/다음이 없다.
- 선택 행 도구가 이름 없는 아이콘 6개(원본·담기·공유·신고·수정·삭제) + 구간 조정.
- 길이가 `7:30.0`. 플레이어 축소 버튼이 `→` 아이콘.
- 탭 숫자 "라이브클립 (N)"은 클립 수가 아니라 `song.sungCount`.
- 곡당 클립: 최대 59개, 10개 이상 155곡, 20개 이상 36곡.
- 설명: 전체 4,216개 중 `@OO님의 댓글로부터 생성되었습니다` 3,975개, 그 뒤에 줄바꿈+메모 34개, `타임스탬프 파서로 자동 등록 (9:57)` 190개, 사람이 쓴 설명 12개, 빈 설명 5개. 클립에는 출처 필드가 없다.
- 관련 파일: `src/components/SongDetailModal.tsx`, `src/components/LiveClipManager.tsx`, `src/components/clip/ClipRow.tsx`, `src/components/clip/range/ResolvedClipPlayer.tsx`, `src/components/clip/ClipPlayer.tsx`(facade·컨트롤·`onNearEnd`·핸들 `play/pause/toggle/seekTo`), 전역 미니플레이어 `src/components/clip/player/{ClipPlayerProvider,MiniPlayer}.tsx`.

---

## A. 재생 화면 배치·크게 보기·연속 재생 (브랜치 `feat/clip-viewer`)

**범위 파일**: `LiveClipManager.tsx`(시청 부분), `ClipRow.tsx`, 새 컴포넌트(예: `src/components/clip/viewer/*`), `SongDetailModal.tsx`(탭 숫자·하단 정보 줄·Escape 처리만). 클립 편집기(`SongbookClipEditor`)·추가 화면(`SongbookClipCreator`)은 그대로 쓰고 진입만 유지한다. C 묶음 파일(아래)은 건드리지 않는다.

1. **데스크톱(lg 이상) 좌우 배치**: 왼쪽 = 플레이어(16:9 유지, 검은 띠 없음) + '지금 재생' 정보줄, 오른쪽 = 클립 목록(따로 스크롤). 플레이어 크기는 남은 높이에 맞춰 16:9가 넘치지 않게. md~lg 사이는 보기 좋은 쪽으로 판단.
2. **크게 보기**: 버튼으로 전환. 목록을 숨기고 플레이어를 영역 안에서 최대 크기(16:9 contain)로. 플레이어 아래 얇은 줄에 이전·다음 클립, "3 / 12", 연속 재생 스위치, '목록 보기'. 뒤로가기·Escape는 창을 닫지 말고 목록 보기로 돌아온다(`useOverlayHistory`, `SongDetailModal`의 Escape capture가 이 상태를 알게). 마지막 보기(목록/크게)는 localStorage에 기억(실패해도 동작). 휴대폰에서는 크게 보기 버튼 대신 플레이어 전체 화면을 쓴다.
3. **휴대폰(md 미만)**: 플레이어를 목록 위에 고정(sticky). 목록을 내리면 플레이어가 작은 막대(작은 16:9 + 날짜·재생/정지)로 접히고, 맨 위로 올리면 다시 펼친다. 접기가 불안정하면 고정까지만 하고 보고에 적는다. 390px에서 가로 넘침 없음.
4. **지금 재생 정보줄**: 부른 날짜, 길이, 검증 표시, 등록자, 설명(여러 줄, `whitespace-pre-line`). 방송 제목은 쉽게 얻을 수 있으면(ClipPlayer가 이미 lazy로 가져오는 제목을 콜백으로 올리는 정도) 표시. 도구는 이름표가 있는 버튼으로 여기 모은다: 좋아요(`ClipLikeButton`), 담기(`AddClipToPlaylistButton`), 공유(`ClipShareButton`), 원본(`ClipSourceLink`), 구간 조정(`ClipRangeButton`), 신고(`ClipReportButton`), 권한자에게 수정·삭제. 휴대폰은 가로 스크롤 칩 줄.
   - 설명 표시는 `getClipNote(video)` 한 곳을 거치게 만들어 둔다(지금은 `video.description` 그대로 반환하는 작은 함수). 나중에 C의 출처 표시를 여기 연결한다.
5. **목록 행 간소화**: 썸네일, 날짜, 길이(`7:30` — 정수 초면 소수점 없이), 검증, 좋아요. 선택 행 도구 줄은 없앤다(4번으로 이동). 재생 중 행에 움직이는 막대 표시(`prefers-reduced-motion`이면 정지). 권한자용 시간 중복 경고는 작게 유지.
6. **정렬·구분**: 최신·인기·검증에 '오래된순' 추가. 클립 10개 이상이고 날짜 정렬일 때 연도 구분선.
7. **연속 재생**: 이전·다음 버튼, 연속 재생 스위치(기본 켬, localStorage 기억). 끝나기 직전(`onNearEnd`)에 "다음 · 2024.11.23" 안내와 '취소'. 목록 끝이면 멈춘다.
8. **키보드(데스크톱)**: ↑↓ 클립 이동, Space 재생/정지. 입력칸에 포커스가 있거나, 편집·추가 중이거나, 위에 다른 창이 있으면(`hasOverlayAbove`) 무시.
9. **다이얼로그**: 탭 숫자는 클립 목록을 받았으면 실제 클립 수, 아니면 `sungCount`. 휴대폰 하단의 '불렀어요 · 추가 · 최근' 줄은 제목 아래로 옮겨 목록 공간 확보. 플레이어 축소(`→`) 버튼 삭제.
10. **유지할 동작**: `rangeSessionId`/구간 조정, `trackPlayClipId`(재생 기록), 추가 직후 새 클립 선택(`pendingSelectId`), 편집 열기/닫기, 삭제 확인, 좋아요 일괄 로딩, 클립 없을 때 빈 화면, 로그인 안 한 사용자 화면.

**테스트**: 새 hermetic 브라우저 테스트(1280px·390px) — 좌우 배치(목록이 플레이어 오른쪽, 각각 따로 스크롤), 크게 보기 진입/뒤로가기로 복귀, 이전·다음·연속 재생 스위치, 키보드, 휴대폰 고정·가로 넘침 없음, 재생 중 표시, 편집 진입이 여전히 됨. 기존 `clip-editor.browser.test.ts`가 선택자 변경으로 깨지면 같이 고친다.

## B. 미니플레이어 연결 (브랜치 `feat/clip-viewer-miniplayer`, A가 끝난 뒤 A 브랜치에서 시작)

1. **동시 재생 막기**: 곡 상세에서 재생하면 전역 미니플레이어를 멈춘다. 미니플레이어나 다른 클립 플레이어가 재생을 시작하면 곡 상세 플레이어를 멈춘다(작은 공용 이벤트/컨텍스트).
2. **닫을 때 이어 듣기**: 재생 중에 곡 상세를 닫으면 지금 클립을 현재 위치부터 미니플레이어로 이어 재생(큐 1개). 멈춘 상태면 아무것도 안 한다.
3. **이 곡 클립 모두 재생**: 목록 머리 더보기(⋯) 메뉴에만 둔다. 현재 목록 순서로 미니플레이어 큐에 넣는다.
4. **테스트**: hermetic 브라우저 테스트 + 필요한 단위 테스트.

## C. 클립 출처 (브랜치 `feat/clip-source`)

설명은 사람이 쓴 메모 칸으로 돌리고, 만든 방법·타임라인 작성자는 출처 필드에 둔다.

**범위 파일**: SongVideo 스키마·타입, `clip-create.service.ts`, `/api/admin/clips/bulk`, 클립 만들기 화면들, 표시 화면들(아래), 검색, 데이터 옮기기 스크립트. **A 묶음 파일(`LiveClipManager.tsx`, `ClipRow.tsx`, `SongDetailModal.tsx`, `ClipPlayer.tsx`, `src/components/clip/viewer/*`)은 건드리지 않는다** — 노래책 곡 상세 연결은 합칠 때 따로 한다.

1. **스키마**: `src/domains/archive/schemas/song-video.schema.ts`와 `src/types`의 SongVideo에 선택 필드 `source` 추가. 최소 `{ kind: 'songbook' | 'timeline' | 'legacy-parser' | 'admin', commentAuthor?: string }`. 타임라인 줄 id·플랫폼처럼 만들 때 이미 손에 있는 식별자가 있으면 같이 저장(없으면 억지로 만들지 않음).
2. **읽기 도우미**(공용, 클라이언트·서버 둘 다 쓸 수 있게 `src/shared/utils/`): `clipSourceOf(video)` → 출처, `clipNoteOf(video)` → 사람이 쓴 메모만. `source`가 없으면 옛 설명 패턴을 해석한다:
   - `^(.+)님의 댓글로부터 생성되었습니다$` → timeline, 작성자, 메모 없음
   - 같은 첫 줄 + 줄바꿈 + 나머지 → timeline, 작성자, 메모 = 나머지
   - `^타임스탬프 파서로 자동 등록( \(.*\))?$` → legacy-parser, 메모 없음
   - `댓글 타임라인 기반 생성` → timeline, 작성자 없음
   - 그 외 → 출처 없음, 메모 = 설명 그대로
   - 표시 문구 도우미: 예) "타임라인 · @몰랑-b3q", 상세용 "@몰랑-b3q님의 타임라인 댓글로 만든 클립".
   - 단위 테스트 필수.
3. **만드는 곳 5곳**:
   - 노래책 '클립 추가' `src/domains/archive/clip-create.service.ts`: `source.kind='songbook'`. 서버가 같은 영상의 타임라인 줄 중 시작 ±30초·이 곡과 맞는 줄을 찾으면 그 작성자를 `commentAuthor`로(클라이언트 값을 믿지 않는다).
   - 관리자 클립 만들기 `src/app/admin/tabs/clip-workflow/VideoWorkPanel.tsx`, `SongWorkPanel.tsx`: 자동 문구 대신 `source: { kind: 'timeline', commentAuthor }` + 메모(`customDescription`)만 description으로. `ItemEditor.tsx` 메모 입력칸 안내 문구도 고친다.
   - 유튜브 클립 빌더 `src/app/admin/yt-clip-builder/YtClipBuilderClient.tsx`: 같은 방식.
   - 옛 파서 `src/app/test-db/tabs/TimestampParserTab.tsx`: `source.kind='legacy-parser'`, 자동 문구 제거.
   - 공통 저장 API `src/app/api/admin/clips/bulk/route.ts`: 클립별 `source`를 받아 검증·저장, 기본 설명("타임스탬프 파서로 자동 등록") 제거, 설명은 비어도 됨.
4. **표시**: 출처 줄 + 메모만 보여 준다(옛 데이터는 도우미가 해석). 대상 — 클립 갤러리 상세 `src/components/clip/ClipDetailDialog.tsx`, 공유 `src/components/clip/ClipShareView.tsx`, 미니플레이어 `src/components/clip/player/MiniPlayer.tsx`, 임베드 `src/app/embed/clip/[id]/page.tsx`, `src/app/clip/[id]/page.tsx`(메타 description), 클립 플레이리스트 `src/components/clip/ClipPlaylistDetailView.tsx`, 관리자 `src/app/admin/tabs/live-clips/*`, `CreatedClipsReview.tsx`. 플레이어 facade 제목(`posterDescription`)에는 메모만 넘긴다(자동 문구가 제목처럼 뜨지 않게). 클립을 내려 주는 API/서비스가 `source`를 함께 내려 주게 한다.
5. **수정**: 클립 수정(`clip-edit.service.ts` `updateClip`)은 메모만 바꾸고 `source`는 건드리지 않는다. 옛 데이터 클립의 메모를 수정 화면에 띄울 때는 메모만 보이게 하고, 저장하면 설명=메모, `source`=해석한 출처로 함께 정리되게(한 클립씩 자연스럽게 옮겨짐).
6. **검색**: `src/domains/archive/clip.service.ts`(설명 regex 검색 부분)에 `source.commentAuthor`도 넣는다.
7. **데이터 옮기기**: 변환 함수는 `src/domains/archive/`에 순수 함수로(2번 도우미 재사용) + 테스트. 실행 스크립트 `scripts/migrate-clip-source.mjs`는 **기본이 미리 보기**(묶음별 개수·예시만 출력), `--apply`일 때만 저장, 이미 `source`가 있으면 건너뜀(여러 번 돌려도 안전). MongoMemoryServer 통합 테스트로 미리 보기/적용/재실행을 확인. **운영 DB에는 실행하지 않는다** — 실행은 배포 후 사용자 승인으로 따로 한다.
8. **테스트**: 도우미 단위 테스트, 생성 경로 통합 테스트(노래책 추가 시 작성자 자동 기록, bulk의 source 저장), 옮기기 통합 테스트, 표시 화면 중 최소 한 곳 브라우저 테스트.
