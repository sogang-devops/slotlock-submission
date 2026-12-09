# SlotLock

SlotLock은 강의실과 스터디룸을 조회하고 빈 시간대에 좌석을 예약하는 웹 서비스입니다. 사용자는 예약 후 체크인하거나 취소할 수 있고, 관리자는 특정 시간대의 예약을 제한할 수 있습니다.

DevOps 팀 프로젝트에서 독립적으로 개발한 세 서비스를 한곳에 모았습니다. [개발, 검증, 배포 과정과 실험 결과](PIPELINE.md)에서 변경 사항이 어떤 조건을 통과해야 배포되는지 확인할 수 있습니다.

| 서비스 | 코드에서 볼 수 있는 내용 | 팀원 기여와 브랜치 이력 |
| --- | --- | --- |
| [백엔드](slotlock-backend/README.md) | FastAPI 예약 API, PostgreSQL 중복 예약 방지, Redis 세션과 공간 목록 캐시, 예약 종료 알림, 테스트 및 배포 스크립트 | [백엔드 저장소](https://github.com/sogang-devops/slotlock-backend-public) |
| [프런트엔드](slotlock-frontend/README.md) | React 기반 공간 조회, 좌석 예약, 체크인, 관리자 화면과 Docker 빌드 | [프런트엔드 저장소](https://github.com/sogang-devops/slotlock-frontend-public) |
| [게이트웨이](slotlock-gateway/README.md) | Nginx가 화면 요청은 프런트엔드로, `/api/`와 `/health` 요청은 백엔드로 전달하는 설정 | [게이트웨이 저장소](https://github.com/sogang-devops/slotlock-gateway-public) |

## 로컬에서 화면 보기

Node.js 22 환경에서 아래 명령을 실행하고 브라우저에서 `http://localhost:5173`을 엽니다. 모의 데이터로 작동해 백엔드 계정이나 외부 API 키가 필요하지 않습니다.

```sh
cd slotlock-frontend
npm ci
npm run dev:mock
```

## 세 서비스 함께 실행하기

Docker, Docker Compose, OpenSSL이 필요합니다. 저장소 최상위 폴더에서 실행합니다.

```sh
docker network inspect slotlock-net >/dev/null 2>&1 || docker network create slotlock-net
(cd slotlock-backend && bash scripts/init-local-env.sh && docker compose up -d --build)
(cd slotlock-frontend && docker compose up -d --build)
(cd slotlock-gateway && GATEWAY_PORT=8080 docker compose up -d)
```

컨테이너가 기동하면 `http://localhost:8080`에서 화면을 열고 새 계정으로 가입할 수 있습니다. `curl http://localhost:8080/health`로 게이트웨이에서 API까지의 연결을 확인할 수 있습니다. 개발용 DB 비밀번호와 서명 키는 각자 로컬에서 생성합니다.

## 제출본 구성

백엔드는 12월 6일 스테이징 릴리스, 프런트엔드는 최종 발표 당시의 개발 브랜치, 게이트웨이는 기본 브랜치의 소스를 기준으로 했습니다. 이 통합 실행본은 운영 서버 접속 설정과 실제 계정을 제외하고 백엔드 DB의 초기 공간 데이터를 가상 예시로 교체했습니다. 위 표의 서비스별 저장소에서 팀원별 커밋과 브랜치 이력을 확인할 수 있습니다. 배포 코드는 팀이 사용한 검증과 전환 과정을 살펴볼 수 있도록 포함했습니다.
