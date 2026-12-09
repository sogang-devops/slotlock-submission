# SlotLock 프런트엔드

React와 Vite로 공간 조회, 예약, 체크인과 관리자 화면을 제공합니다. Node.js 22 환경에서 의존성을 설치하고 실행합니다.

```sh
npm ci
npm run dev:mock
```

개발용 모드에서는 예시 예약 데이터를 브라우저에 보관합니다. 실제 API와 연결하려면 로컬 백엔드를 8000번 포트에서 실행한 뒤 `npm run dev`를 사용합니다. 개발 서버의 기본 주소는 `http://localhost:5173`입니다. 배포 번들은 `npm run build`로 생성합니다.

## 컨테이너 배포와 코드 분석

Docker Compose에서는 `web` 서비스가 `slotlock-net` 네트워크의 3000번 포트에서 실행됩니다. 같은 네트워크의 SlotLock Gateway가 외부 요청을 전달합니다. 네트워크를 처음 사용할 때는 `docker network create slotlock-net`으로 생성합니다.

팀 개발 환경에서는 Jenkins가 `develop`의 변경을 5분 주기로 확인한 뒤 빌드와 배포를 시작했습니다. 이 제출본에서 같은 분석 작업을 구성할 때는 Jenkins의 스크립트 경로를 `slotlock-frontend/Jenkinsfile.sonar`로 지정합니다. 실행할 Jenkins에 `SonarScanner` 도구와 `SonarQube` 서버 연결을 설정해야 합니다.
