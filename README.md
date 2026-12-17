# 티니의 미적분 여행 — 강의용 (Firebase + GitHub Pages)

## 파일
- `index.html` — 게임 (기존 티니와 같음, 서버 연결만 Firebase로 바뀜)
- `tini-firebase.js` — 로그인·저장·친구들·하트·오류 제보를 Firebase로 처리
- `tini-limit.js` — **하루 학습 시간 제한** (학생 아이디마다 하루 최대 2시간, 파일 맨 위 `LIMIT_MIN`에서 분 단위로 바꿔요)
- `tini-league.js` — **학급 대항전** (학생이 처음에 반을 고르고, 🏆 버튼으로 반별 별 합계·공동 목표·순위를 봐요. 설정은 선생님 기록 화면의 '학급 대항전' 탭)
- `tini-logout.js` — 오른쪽 아래 **🚪 로그아웃** 버튼 (공용 기기에서는 꼭 눌러요)
- `firebase-config.js` — **Firebase 설정값을 넣는 곳**
- `firestore.rules` — Firestore 보안 규칙 (콘솔의 '규칙' 탭에 붙여 넣기)
- `vendor/` — Firebase 프로그램 파일 (학교 인터넷에서 외부 사이트가 막혀도 되도록 같이 올림)

## Firebase 준비 (한 번만)
1. https://console.firebase.google.com 에서 프로젝트 만들기 (예: tini-lecture, 애널리틱스는 꺼도 됨)
2. **Authentication → 시작하기 → 로그인 방법 → 이메일/비밀번호** 와 **Google** 사용 설정
3. **Firestore Database → 데이터베이스 만들기** (위치: asia-northeast3 서울, 프로덕션 모드)
4. Firestore → **규칙** 탭에 `firestore.rules` 내용을 붙여 넣고 게시
5. 프로젝트 설정(톱니) → 내 앱 → **웹 앱 추가(</>)** → 나오는 `firebaseConfig` 값을 `firebase-config.js`에 붙여 넣기
6. Authentication → 설정 → **승인된 도메인**에 `깃허브아이디.github.io` 추가

## GitHub Pages 배포
저장소에 이 폴더의 파일을 모두 올리고 → Settings → Pages → Branch: main / (root) → Save.
주소: `https://깃허브아이디.github.io/저장소이름/`

## 선생님용 학습 기록 화면
- 주소: `https://damoji-jamie.github.io/tini/teacher.html`
- **구글 계정 damoji@younghoon.sen.hs.kr** 로 들어가요. (Firebase → Authentication → 로그인 방법에서 **Google**도 사용 설정해야 해요)
- 또는 게임에서 관리자 아이디 **teacher** 로 가입한 비밀번호로 들어가요. (다른 아이디는 못 들어가요)
- 학생 요약 · 단원(마을)별 성취도 · 학생 상세(날짜별 학습 시간, 미션 풀이 기록) · 오류 제보, CSV 내려받기
- 관리자를 바꾸려면 `teacher.html`의 `ADMIN_ID`·`ADMIN_GOOGLE`과 `firestore.rules`의 `admin()` 이메일 값을 함께 바꿔요.

## 선생님이 확인하는 곳 (Firebase 콘솔 → Firestore)
- `bugs` 오류 제보 · `snacks` 간식 교환 기록 · `users` 참가자(닉네임·레벨·별·학급) · `private` 로그인 아이디(본인과 선생님만 볼 수 있음)
- 비밀번호를 잊은 참가자 (기록은 그대로 살릴 수 있어요)
  1. 선생님 기록 화면 → 학생 상세 → '이 학생이 비밀번호를 잊었을 때'에서 로그인 이메일을 복사
  2. Firebase 콘솔 → Authentication → 사용자에서 그 이메일을 찾아 계정 삭제 (게임 기록은 남아요)
  3. 학생이 같은 아이디로 새 비밀번호를 정해 다시 가입 → 임시 닉네임 → 바로 로그아웃
  4. 선생님 기록 화면 맨 위 '옛 기록 이어 붙이기' → 별·기록·닉네임·학급이 새 계정으로 옮겨져요
- 비밀번호 바꾸기: 학생이 게임의 🚪 로그아웃 창 아래 '🔑 비밀번호 바꾸기'에서 직접 바꿀 수 있어요

## 참고
- 아이디는 Firebase에 `u(아이디를 바꾼 글자)@tini.example.com` 형태로 저장돼요. 실제 메일은 가지 않아요.
- 무료 요금제(Spark)로 충분해요. (하루 읽기 5만·쓰기 2만 회)

## 개인정보·보안
- 모으는 정보: 로그인 아이디, 닉네임, 학급, 게임 기록(별·풀이 결과·학습 시간), 오류 제보(브라우저 종류만). **실명·전화번호·이메일은 모으지 않아요.**
- 비밀번호는 Firebase 인증이 암호화(해시)해서 보관해요. 선생님도 볼 수 없어요. 새로 가입할 때는 6자 이상.
- 저장된 데이터는 Google이 저장할 때·주고받을 때 모두 암호화해요.
- 로그인 아이디는 친구들에게 보이지 않아요 (친구들 탭에는 닉네임만).
- `firestore.rules`가 누가 무엇을 읽고 쓸 수 있는지, 어떤 값만 저장할 수 있는지 정해요. 이 파일을 바꾸면 Firebase 콘솔 규칙 탭에 다시 게시해야 해요.
- 수업이 끝나면 CSV를 받아 둔 뒤 Firebase 프로젝트를 삭제하면 학생 데이터가 모두 지워져요.

## 무료 사용량 아끼기
- 친구들 탭·🏆 대항전 정보는 반마다 문서 하나(`board/2-2` …)에 모여 있어요. 학생 화면은 탭을 열 때만 이 문서 몇 개를 읽고 90초 동안 다시 써요. (예전처럼 모든 학생 정보를 실시간으로 받지 않아요)
- 선생님 기록 화면은 열 때마다 모든 기록을 한 번 읽어요. 수업 중에는 한 창을 켜 둔 채로 보고, 너무 자주 새로고침하지 않는 게 좋아요.
- 무료 한도: 하루 읽기 5만 번 · 쓰기 2만 번. 한국 시간 오후 5시에 다시 채워져요. Firebase 콘솔 → Firestore → 사용량에서 확인해요.
