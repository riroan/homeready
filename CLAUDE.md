# terrahoming

부동산 내 집 준비 앱. pnpm + turbo 모노레포.

- 엔진: `packages/engine` — 순수 함수만. UI·네트워크 의존 금지. 금액 단위 만원.
- 규제 수치를 코드 로직에 하드코딩하지 말고 `src/rules`의 `RuleSet`에 넣는다.
- 규칙을 바꾸면 `__tests__`에 해당 사례 테스트를 추가한다.
- 검사: `pnpm --filter @terrahoming/engine test`, `pnpm --filter web typecheck`, `pnpm --filter web build`, `pnpm --filter web e2e` (빌드 후)
- 나중에 Moneger(riroan/moneger), BeRich(riroan/BeRich)와 통합할 예정이므로 스택은 Moneger와 맞춘다 (Next.js, TypeScript, Tailwind 4).
- 범위: 지금은 매수 후 1주택(무주택, 처분조건부 1주택)만 화면에 노출한다. 다주택(oneHomeKeep, multiHome)은 엔진에만 남겨 둔다.
- 이름: 저장소·패키지·화면 이름은 terrahoming(테라호밍, 2026-12 homeready에서 바꿈). 쿠버네티스 namespace·Deployment·CronJob·secret, DB, 이미지 경로(`registry.gitlab.com/riroan/riroan/homeready`), 브라우저 저장 키(`homeready.*`)·백업 형식(`app: 'homeready'`)·캘린더 UID는 사용자 데이터와 운영을 지키려고 homeready 그대로 둔다. 바꾸지 말 것.
- 배포: `main` 머지 → CI, `vX.Y.Z` 태그 → 이미지 빌드(GitLab 레지스트리, arm64) → 쿠버네티스 롤아웃. 설정은 README "CI / CD", 매니페스트는 `deploy/k8s`.
