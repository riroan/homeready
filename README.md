# 홈레디 (homeready)

"이 집, 내가 살 수 있을까"에 답하는 내 집 준비 앱.

LTV, 시가별 주담대 총액 한도, 스트레스 DSR을 한 번에 계산해 실제 대출 한도와 그 한도를 결정하는 규제, 필요한 현금을 보여준다.

## 기능

> 지금은 **매수 후 1주택**이 되는 경우만 다룬다: 무주택(생애최초·일반)과 기존 집을 파는 갈아타기(처분조건부 1주택). 엔진은 다주택 규칙도 갖고 있지만 화면에서는 숨겼다.


- **실거래가 지도**: 아파트·빌라(연립다세대)를 골라 서울 25개 구와 경기 규제지역 14곳을 내 최대 매매가로 살 수 있는 거래 비율, 평당 가격, 전세 중앙값, 전세가율, 최근 가격 변화(같은 단지·면적끼리 비교, 오름 빨강·내림 파랑)로 색칠. 구를 누르면 지역이 바뀌고 면적대별 매매·전세·월세(보증금/월세) 중앙값, 전세가율, 전월세 전환율, 전세가율 80% 넘는 단지(깡통전세 주의), 최근 전월세 거래(전세·월세 골라 보기, "매수와 비교"로 같은 단지 매매 중앙값과 전월세 vs 매수 비교), 월별 평당 가격과 거래량(6개월·1년), 매매가 분포(최대 매매가 안의 가격대 표시), 최근 거래(단지 중앙값보다 8% 넘게 싼 거래와 기간 안 최고가 표시), 예산 안의 단지, 단지 찾기(면적별 매매·전세·월세 중앙값, 거래 흐름)가 나온다. 단지 이름으로 서울·경기 규제지역 전체에서 찾기(최근 3개월 거래). 관심 단지는 기기에 저장해 담은 뒤 시세 변화와 싼 최근 거래를 다시 볼 수 있다. 예산 안의 단지에는 기본 조건으로 되는 정책대출(전용 85㎡ 이하)을 표시한다. 해제·직거래는 시세에서 빼고, 전세 중앙값·전세가율·전환율은 신규 계약만으로 계산한다(갱신 계약은 목록에 '갱신'으로 표시). 단지·면적 매매가는 최근 3개월 중앙값이며 5건이 안 되면 한 달씩 넓혀 최대 12개월까지 보고, 모자라면 '거래 적음'으로 표시한다. API가 잠시 실패하면 서버는 예전에 받은 자료를 대신 쓰고, 자료를 받은 시각을 보여 준다. "이 값으로"로 그 거래 가격을 바로 계산 (국토교통부 실거래가 API. 지도 경계는 `scripts/maps` 로 만든다)
- **대출 한도 계산**: 시·구를 고르면 규제지역 여부가 자동으로 정해진다(서울·경기는 시·구를 몰라도 됨, 경기는 모르면 규제지역 기준). 한도를 결정한 규제와 필요 현금, 월 상환액을 보여준다. 선택으로 한 달 상환 상한(내 기준), 이사·입주 비용, 돌려받을 전세 보증금(잔금일에 보태고 계약금·중도금에는 못 씀)을 넣을 수 있다. 계산을 바꾸는 버튼(실거래가 '이 값으로', 한도 늘리기 적용 등)은 알림에서 되돌릴 수 있다.
- **역산**: 보유 현금과 소득으로 살 수 있는 최대 매매가. 현금이 계약금·세금에도 못 미치면 '현금 부족'으로 알린다
- **보유 현금별 집값**: 지금 현금을 가운데 두고 5천만(2억 이상이면 1억) 간격으로 현금을 바꿨을 때의 최대 매매가·대출·월 상환과 한도를 정한 규칙 (전세 보증금·집 판 돈이 있으면 합계 기준)
- **필수 칸**: 집값·보유 현금·연소득·금리와 빠른 시작·청약 가점의 필수 칸은 예시값으로 채우지 않고 비워 둔다. 비면 * 표시와 안내를 띄우고 결과·도구 계산을 멈춘다
- **한도 늘리기**: 고정금리, 신용대출 상환, 만기, 소득 증가 등을 하나씩 적용했을 때 늘어나는 한도. "적용해 보기"로 바로 반영
- **정책대출**: 신생아 특례 디딤돌, 디딤돌, 보금자리론 자격과 한도 (가구 조건: 신혼, 출산, 맞벌이, 순자산, 미혼 단독세대주와 나이). 받을 수 있는 상품은 그 대출로 살 때 필요한 현금·월 상환을 일반 주담대와 비교(상품별 가정 금리)하고, 월 상환이 세전 월소득의 40%를 넘으면 경고. 원문 대조 전 수치
- **기존 집 팔기** (갈아타기일 때만): 매도가, 취득가, 보유·거주 기간으로 1세대 1주택 양도세(12억 초과분, 장기보유특별공제, 단기세율)와 손에 쥐는 돈 계산. 보유 현금에 자동 반영
- **보유 비용**: 재산세(1주택 특례)·종부세(재산세 중복분 공제 반영, 세부담 상한 제외) 추정과 대출 원리금·관리비를 합친 매달 실제 부담
- **내 집 준비 단계**: 빚 정리 → 종잣돈 → 목표 근접 → 살 수 있음 → 준비 완료 5단계와 점검 항목(고금리 빚, 현금, 비상금, 상환 부담, 금리 2%p 상승)
- **금리가 바뀌면 / 더 갚으면**: 금리 유형별 재산정 시점의 월 상환액, 견딜 수 있는 최대 금리, 중도상환 시 단축 기간·아낀 이자·수수료
- **내 순자산**: 집값 상승률을 넣어 집값 − 대출 잔액 추이
- **같은 조건이면 어디서 얼마까지**: 규제지역·수도권 비규제·지방별 최대 매매가
- **부모님 지원**: 증여·빌리기·섞기별 증여세(10년 합산, 혼인·출산 공제), 가족 간 차용 적정이자 기준, 보유 현금에 반영
- **청약 가점**: 무주택 기간(집을 판 적 있으면 판 뒤 기간)·부양가족·통장 기간(배우자 합산)으로 84점 만점 가점
- **갈아타면**: 대환 시 월 상환 감소, 수수료·부대비용, 본전 찾는 개월
- **종부세 세액공제**: 1세대 1주택 고령자·장기보유 공제(최대 80%)
- **매달 진행 기록**: 한 달에 한 번 보유 현금을 기록하면 실제 저축 속도와 필요 현금 도달 시점 (기기에 저장)
- **빠른 시작·도구 묶음**: 첫 방문은 네 가지 질문으로 바로 최대 매매가, 도구는 대출 / 돈 마련 / 따져 보기 / 살 준비 4묶음
- **매수 절차**: 계약일 기준 기한이 붙는 체크리스트 (등기부, 토지거래허가, 자금조달계획서, 전입, 취득세 등), 기기에 저장
- **알아 두면 좋은 것**: 한도 구조, 스트레스 DSR, 취득세 구간, 6월 1일 잔금, 대출 불가 특약, 토지거래허가, 비과세 요건, 갈아타기 기한
- **인쇄·PDF 저장**: 다크 모드에서도 밝은 화면으로 인쇄
- **전월세 vs 매수**: 같은 집을 n년 전세나 월세(지역 전월세 전환율로 채우기)로 살 때와 사서 살 때의 순비용(이자·보유세·부대비용·기회비용−집값 상승, 전세보증보험료, 전월세 중개보수) 비교와 손익분기 집값 상승률(집값 하락도 입력 가능). 보증금이 집값의 80%를 넘으면 깡통전세 주의, 살 현금이 모자라거나 전세대출이 보증금의 80%를 넘으면 비교 전제를 알린다. 실거래 '매수와 비교'는 같은 단지 매매 중앙값, 없으면(전세) 구 전세가율로 어림한 매매가와 비교
- **돈 내는 일정**: 계약금·중도금·잔금·취득세 날짜별 현금 흐름, 처음 현금이 모자라는 단계 표시, 주말·6월 1일 전 잔금 알림. 전월세 만기를 넣으면 계약 갱신 거절 통지 기한(만기 2개월 전), 묵시적 갱신 시 해지 효력일(통지 3개월 뒤), 잔금일이 보증금 받는 날보다 빠를 때 경고 (주택임대차보호법 제6조·제6조의2)
- **상환 계획**: 원리금균등과 원금균등 비교, 잔액·이자 그래프, 연도별 표
- **저축 로드맵**: 월 저축(처음 값은 세전 월소득의 약 30%), 수익률, 집값·소득 상승률로 목표 달성 시점 계산
- **조건 비교**: 최대 6개 조건을 저장해 나란히 비교
- **조건 링크 공유**: 지금 입력값이 담긴 링크 복사. 링크를 열면 내 조건을 되돌릴 수 있고 주소에서 링크 값을 지운다. 입력값과 비교 목록은 브라우저에 저장하고, 불러온 값(가져온 파일·링크)은 검증해 잘못된 값은 기본값으로 바꾼다
- **내 데이터**: 브라우저에 저장된 조건·비교 목록·체크리스트·진행 기록·관심 단지를 JSON 파일로 내보내기·가져오기·모두 지우기 (서버로 보내지 않음)
- 글꼴(Noto Sans KR, OFL)은 `apps/web/public/fonts`에 두어 빌드가 Google Fonts에 기대지 않는다
- 용어 설명, 억 단위 금액 표시와 빠른 증감 버튼, 모바일 하단 결과 바, 다크 모드, 홈 화면에 추가(PWA, 한 번 연 뒤에는 오프라인에서도 열리고 시세는 마지막으로 받은 값)
- 규칙은 날짜로 고른다. 현행 규칙 기한(2026년 12월 31일)이 지나고 새 규칙이 아직 없으면 2027년 가정 규칙으로 계산하고 화면에 알린다 (`packages/engine/src/rules`)

## 구조

```
packages/engine   대출·비용 계산 엔진 (순수 TypeScript, 규칙은 시행일별 데이터)
apps/web          Next.js 웹 계산기
```

## 실행

```bash
pnpm install
pnpm dev:web          # http://localhost:3000
pnpm --filter @homeready/engine test
```

## 규칙 엔진

- 금액 단위는 모두 **만원**, 비율은 **% 숫자**.
- 규제 수치는 `packages/engine/src/rules/index.ts`의 `RuleSet`으로 관리한다. 규제가 바뀌면 새 `RuleSet`을 시행일과 함께 추가한다.
- `provisional: true`는 발표 전 가정 규칙이다. `getRuleSet(date, true)`로만 선택된다.
- `verify` 목록은 금융위 원문과 아직 대조하지 않은 값이다. 출시 전에 모두 비워야 한다.

### 현행 규칙 (2026H2)

| 항목 | 값 |
|---|---|
| LTV 규제지역 | 무주택·처분조건 40%, 생애최초 70%, 1주택 유지·다주택 0% |
| LTV 수도권 비규제 | 70% (생애최초 70%), 1주택 유지·다주택 0% |
| LTV 지방 | 70%, 생애최초 80%, 1주택 유지·다주택 60% |
| 총액 한도 (수도권·규제) | 시가 15억 이하 6억, 25억 이하 4억, 초과 2억 |
| DSR | 은행 40%, 2금융권 50% |
| 스트레스 금리 | 수도권·규제 3.0% × 100%, 지방 1.5% × 50% (~2026.12.31) |
| 금리 유형 적용비율 | 변동 100%, 혼합형 80%, 주기형 40%, 고정 0% (검증 필요) |
| 신용대출 | 1억 초과 시 스트레스 1.5%, DSR 산정 만기 5년 |
| 만기 | 수도권·규제 최장 30년 |

세금 규칙은 `src/rules/tax.ts`(2026년 귀속), 정책대출은 `src/rules/policy.ts`에 있다. 2027년 귀속분은 2026-12-02 국회를 통과한 종부세법 개정(1주택 공시 14억 이하 비과세, 넘으면 실거주 14억·비거주 12억 공제, 공정시장가액비율 하한 70%, 과표 6억 초과 구간 세율 인상)을 `TAX_2027_PROVISIONAL`로 넣어 두었다. 12억 초과 구간 세율과 실제 공정시장가액비율은 보도 기준이라 시행령이 나오면 확인하고 provisional을 끈다.

계산 결과는 참고용이다. 실제 한도는 은행 심사에 따라 달라진다.

## CI / CD

| 언제 | 워크플로 | 하는 일 |
|------|----------|---------|
| `main` 푸시(머지), PR | `CI` | 엔진 테스트, 타입 검사, `next build`, Playwright 브라우저 테스트(PC·휴대폰) |
| `vX.Y.Z` 태그 푸시 | `Release image` | 테스트 후 arm64 이미지를 `registry.gitlab.com/riroan/riroan/homeready:vX.Y.Z` 로 푸시 |
| `Release image` 성공 | `Deploy` | 쿠버네티스 Deployment 이미지를 그 태그로 바꾸고 롤아웃 완료까지 대기 |

릴리스:

```bash
git tag v0.2.0 && git push origin v0.2.0
```

Actions 에서 `Deploy` 를 수동 실행하면서 예전 태그를 넣으면 롤백이 된다.

### GitHub 설정 (Settings → Secrets and variables → Actions)

| 종류 | 이름 | 값 |
|------|------|----|
| Repository secret | `GITLAB_REGISTRY_USERNAME` | GitLab 사용자 (BeRich와 같은 값) |
| Repository secret | `GITLAB_REGISTRY_TOKEN` | `write_registry` 권한 토큰 |
| Environment `production` secret | `KUBE_CONFIG` | 아래에서 만드는 kubeconfig 내용 (base64 아님) |
| Variable (선택) | `K8S_NAMESPACE`, `K8S_DEPLOYMENT`, `K8S_CONTAINER` | 기본값 모두 `homeready` |
| Variable (선택) | `SITE_URL` | 서비스 주소 (예: `https://homeready.example.com`). 링크 공유 미리보기 이미지 주소에 쓴다 |

### 쿠버네티스 최초 설치

매니페스트는 `deploy/k8s/` 에 있다. 앱은 상태가 없다. 환경변수는 실거래가 API 키 하나뿐이고 없어도 뜬다.

```bash
# 1) 네임스페이스
kubectl apply -f deploy/k8s/namespace.yaml

# 2) GitLab 레지스트리 pull secret (read_registry 권한 토큰)
kubectl -n homeready create secret docker-registry gitlab-registry \
  --docker-server=registry.gitlab.com \
  --docker-username=<사용자> --docker-password=<토큰>

# 3) 나머지 전부
kubectl apply -k deploy/k8s

# 4) (선택) 실거래가 API 키. 바꾼 뒤에는 rollout restart
kubectl -n homeready create secret generic homeready-env --from-literal=MOLIT_SERVICE_KEY=<키>
kubectl -n homeready rollout restart deployment/homeready
```

- 실거래가 키는 공공데이터포털(data.go.kr)에서 **국토교통부_아파트 매매 실거래가 자료**와 **국토교통부_아파트 전월세 실거래가 자료**를 활용 신청하면 나온다 (키는 같다). 전월세를 신청하지 않으면 전세 시세·전세가율만 빠진다. 빌라 보기는 **국토교통부_연립다세대 매매 실거래가 자료**와 **국토교통부_연립다세대 전월세 실거래가 자료**를 같은 키로 신청해야 나온다 (`RTMSDataSvcRHTrade`, `RTMSDataSvcRHRent`). 인코딩·디코딩 키 어느 쪽을 넣어도 된다. 키가 없으면 실거래가 탭은 지도로 지역만 고를 수 있다. 클러스터에서 `apis.data.go.kr` 로 나가는 HTTPS 가 열려 있어야 한다.
- 로컬 개발은 `MOLIT_SERVICE_KEY=<키> pnpm dev:web`.

- 첫 배포 전에는 `deployment.yaml` 의 이미지 태그(`v0.1.0`)가 아직 없으니 파드가 `ImagePullBackOff` 상태로 기다린다. 태그를 한 번 푸시하면 `Deploy` 가 바꿔 준다.
- `RollingUpdate`(`maxUnavailable: 0`)라 새 파드가 `/healthz` 에 응답한 뒤 옛 파드를 내린다.
- Service 는 ClusterIP(`homeready:3000`)다. 외부 접속은 `deploy/k8s/ingress.example.yaml` 을 복사해 host 와 ingressClassName 을 고쳐 적용하거나 `kubectl port-forward` 를 쓴다.

### 배포용 kubeconfig

`deployer-rbac.yaml` 의 `github-deployer` 계정은 homeready Deployment 의 이미지만 바꿀 수 있다.

```bash
SERVER=https://<외부에서 접속 가능한 API 서버 주소>:6443
TOKEN=$(kubectl -n homeready get secret github-deployer-token -o jsonpath='{.data.token}' | base64 -d)
CA=$(kubectl -n homeready get secret github-deployer-token -o jsonpath='{.data.ca\.crt}')
[ -n "$TOKEN" ] && [ -n "$CA" ] || echo "토큰/CA 가 비어 있음 — deployer-rbac.yaml 적용 여부 확인"
cat > deployer.kubeconfig <<EOF2
apiVersion: v1
kind: Config
clusters:
  - name: homeready
    cluster: { server: $SERVER, certificate-authority-data: $CA }
users:
  - name: github-deployer
    user: { token: $TOKEN }
contexts:
  - name: homeready
    context: { cluster: homeready, user: github-deployer, namespace: homeready }
current-context: homeready
EOF2
kubectl --kubeconfig deployer.kubeconfig -n homeready auth can-i patch deployment/homeready   # yes 가 나와야 한다
```

이 파일 내용을 `production` 환경의 `KUBE_CONFIG` 시크릿으로 넣는다. GitHub 러너가 API 서버에 접속할 수 없으면 그 네트워크에 self-hosted runner 를 두고 `deploy.yml` 의 `runs-on` 을 `self-hosted` 로 바꾼다.

### 로컬에서 이미지 확인

```bash
docker build -f apps/web/Dockerfile -t homeready .
docker run --rm -p 3000:3000 homeready   # http://localhost:3000, 헬스체크 /healthz
```
