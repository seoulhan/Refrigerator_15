# 005 server.js 코드 리뷰 보고서

## 개요
`code-reviewer` 에이전트를 사용해 `server.js`를 읽기 전용으로 리뷰했다. 검토 범위는 버그 가능성, 보안 및 비밀정보 처리, 오류 처리, OpenRouter API 호출 안정성, 입력 검증, 정적 파일 서빙 안전성, 성능 및 유지보수성이다.

## 리뷰 대상
- `server.js`

## 주요 발견 사항

### High: OpenRouter 호출에 타임아웃과 재시도 처리가 없음
`analyzeImage()`와 `generateRecipes()`의 OpenRouter `fetch()` 호출에 타임아웃, 취소, 재시도 처리가 없다.

OpenRouter 응답이 지연되거나 연결이 멈추면 요청이 오래 대기하면서 서버 리소스가 묶일 수 있다.

권장 조치:
- `AbortSignal.timeout(...)` 적용
- 429, 5xx 오류에 제한적 재시도 적용
- 타임아웃 발생 시 사용자 친화적인 오류 메시지 반환

### Medium: 레시피 생성 입력 검증이 느슨함
`generateRecipes()`는 `ingredients`가 배열이고 비어 있지 않은지만 확인한다.

재료 개수, 문자열 길이, 필드 스키마, `preferences` 크기 및 타입 제한이 없어 큰 입력이 그대로 프롬프트에 들어갈 수 있다.

권장 조치:
- 재료 최대 개수 제한
- 각 문자열 길이 제한
- 허용 필드만 정규화
- `preferences` 값 타입과 길이 검증

### Medium: OpenRouter 및 모델 응답 파싱 실패 처리가 부족함
`JSON.parse(responseText)` 또는 `extractJson()` 실패 시 일반 서버 오류로 처리될 수 있다.

OpenRouter 응답 형식 문제, 모델 출력 형식 문제, 잘린 JSON 문제를 구분하기 어렵다.

권장 조치:
- upstream JSON 파싱 실패와 모델 JSON 파싱 실패를 구분
- 사용자에게 명확한 오류 메시지 제공
- 필요 시 모델에 JSON 재생성 요청 또는 재시도 적용

### Medium: OpenRouter 오류 상세가 클라이언트에 전달됨
OpenRouter 오류 응답 일부가 `details`로 클라이언트에 전달된다.

API 키가 직접 노출되지는 않지만 provider 오류 본문에 계정, 모델, 정책 등 내부 정보가 포함될 수 있다.

권장 조치:
- 클라이언트에는 일반화된 오류 메시지만 반환
- 상세 오류는 서버 로그에만 기록

### Low: 정적 파일 URL 파싱 예외가 500으로 처리될 수 있음
`serveStatic()`에서 malformed URL 또는 잘못된 percent encoding이 들어오면 예외가 발생할 수 있고, 현재는 일반 서버 오류로 응답될 수 있다.

권장 조치:
- 잘못된 URL 및 경로 인코딩 오류는 400으로 분리

### Low: 대용량 요청 차단 상태 코드가 명확하지 않음
`readRequestJson()`에서 8MB 초과 요청을 차단하지만 명시적인 413 상태가 설정되지 않는다.

권장 조치:
- 요청 크기 초과 시 413 Payload Too Large 반환
- 연결 리셋 대신 JSON 오류 응답을 안정적으로 제공

## 긍정적으로 확인된 점
- API 키가 프론트엔드로 직접 전달되는 구조는 발견되지 않았다.
- 정적 파일은 `public` 하위에서만 제공되도록 기본적인 경로 제한이 적용되어 있다.
- 명확한 정적 파일 경로 탈출 취약점은 발견되지 않았다.

## 테스트 공백
- OpenRouter timeout
- 429 및 5xx 응답
- invalid JSON 응답
- 모델의 잘린 JSON 출력
- 초대형 요청
- malformed URL 요청

## 결론
치명적인 API 키 직접 노출이나 명확한 경로 탈출 문제는 발견되지 않았다. 다만 외부 API 호출 안정성, 입력 검증, 오류 상세 노출은 실제 데모 또는 운영 환경에서 장애와 정보 노출로 이어질 수 있으므로 우선 보완이 필요하다.
