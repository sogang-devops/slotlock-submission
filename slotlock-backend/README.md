# SlotLock backend

FastAPI와 PostgreSQL이 공간 조회, 예약 충돌 방지, 체크인 및 이용 한도를 처리한다. Redis에 세션과 조회 캐시를 보관하며, 별도 워커가 노쇼와 퇴실 알림을 처리한다. 이 사본의 공간과 좌석은 합성 예시다.

## 로컬 실행

Docker Compose와 OpenSSL이 필요하다. 이 디렉터리에서 실행한다.

```sh
bash scripts/init-local-env.sh
docker network inspect slotlock-net >/dev/null 2>&1 || docker network create slotlock-net
docker compose up -d --build
curl -fsS http://127.0.0.1:8000/health
```

API 문서는 `http://127.0.0.1:8000/docs`에 있다. 게이트웨이는 공유 네트워크의 `slotlock-backend-api-1:8000`을 사용한다. PostgreSQL과 Redis는 백엔드 전용 네트워크에만 연결된다. 계정을 직접 가입할 수 있다. 관리 계정이 필요하면 `.env`의 `SEED_DEMO_ACCOUNTS`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`를 설정한 후 앱을 다시 기동한다.

Web Push를 시험하려면 `(umask 077; docker compose exec -T api python scripts/gen_vapid_keys.py > .env.vapid.generated)`로 새 키를 생성한다. 이 두 값을 개인 `.env`에 옮기고 `VAPID_SUBJECT`에 자신이 관리하는 연락처 URI를 입력한다. 키가 없으면 예약과 조회는 계속 작동하고 알림 발송은 비활성화된다.

## 테스트와 배포 단계

`bash scripts/test-ci.sh`는 Docker 이미지를 빌드하고 전용 임시 PostgreSQL에서 마이그레이션과 pytest를 수행한다. JUnit과 커버리지 XML은 `reports/`에 저장된다. Jenkinsfile은 같은 명령을 실행하며, Jenkins에 SonarScanner와 SonarQube를 등록하면 선택적으로 커버리지를 포함한 분석을 실행한다.

팀 환경에서는 릴리스 후보의 세 저장소 커밋을 고정한 후 스테이징에서 이미지 빌드와 테스트, 레지스트리 게시, Alembic, Gateway·DB·Redis 검사를 순서대로 수행했다. `deploy/staging/`은 그 단계의 스크립트와 앱 정의다. `ci.sh`와 `publish.sh`를 운영 환경에서 사용하려면 `frontend.ref`와 `gateway.ref`에 대상의 전체 Git 커밋을 기록하고, 두 체크아웃을 `.staging-build/frontend`와 `.staging-build/gateway`에 준비해야 한다. 이미지 게시에는 대상 레지스트리 주소, 두 이미지 저장소 이름과 인증이 필요하다. 대상 호스트는 앱 설정 파일, 데이터 연결과 네트워크를 직접 갖춰야 한다. 이 사본은 팀의 원격 작업을 시작할 Jenkins 접속 정보나 실행 가능한 스테이징·운영 Job을 제공하지 않는다.

`deploy/prod/`에는 대기 색상 기동, 헬스 검사, 트래픽 전환, 관찰, 직전 색상 복구를 수행하는 배포 구성과 스크립트가 있다. 팀의 운영 승격에는 검증된 이미지 다이제스트와 담당자의 승인이 필요했다. 현재 로컬 Jenkins 예제는 빌드·테스트·선택적 분석에서 종료한다. 학교 데이터, 운영 호스트 접속 설정, 원격 자동조치, 실제 알림·장애 기록과 개인별 커밋 이력은 배포본에서 제외했다.
