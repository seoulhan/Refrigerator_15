# 002 Step 2 실행 보고서

## 개요
`PRD_step2.md`를 바탕으로 Step 1에서 얻은 재료 목록과 사용자 조건을 사용해 레시피를 추천하는 2단계 기능을 구현하고 로컬 실행 확인을 완료했다.

## 생성 및 수정 파일
- `server.js`: 레시피 생성 API `/api/generate-recipes` 추가
- `public/index.html`: Step 2 입력 폼과 추천 결과 영역 추가
- `public/styles.css`: 레시피 입력, 카드, 태그, 상세 영역 스타일 추가
- `public/app.js`: Step 1 재료 불러오기, 조건 입력, 레시피 생성 요청, 결과 렌더링 구현
- `.env.example`: `OPENROUTER_RECIPE_MODEL` 설정 예시 추가

## 구현된 기능
- Step 1에서 `sessionStorage`에 저장한 재료 목록 불러오기
- 재료 목록 직접 입력 및 수정
- 최대 조리 시간, 선호 난이도, 식단 제한, 알레르기, 선호 요리, 제외 재료 입력
- 서버에서 `.env`의 `OPENROUTER_API_KEY`를 사용해 OpenRouter 호출
- 클라이언트에 API 키가 노출되지 않는 구조 유지
- `deepseek/deepseek-chat-v3.1:free` 모델을 기본 레시피 생성 모델로 설정
- 추천 레시피 카드 표시
- 사용 재료, 추가 필요 재료, 예상 시간, 난이도, 인분, 추천 이유 표시
- 상세 조리 순서, 영양 참고, 대체 재료, 보관 팁 표시

## 실행 및 검증 결과
- `node --check server.js`: 통과
- `node --check public/app.js`: 통과
- linter 오류: 없음
- 로컬 서버 응답: `http://localhost:3000`에서 `200 OK`

## OpenRouter 모델 확인 결과
PRD에 지정된 기본 모델은 `deepseek/deepseek-chat-v3.1:free`이다.

테스트 재료로 실제 레시피 생성 API를 호출했을 때 OpenRouter가 다음 오류를 반환했다.

```text
No endpoints found for deepseek/deepseek-chat-v3.1:free.
```

따라서 Step 2 앱 구조와 서버 연동은 준비되었지만, 현재 해당 모델은 OpenRouter에서 사용 가능한 엔드포인트가 없는 상태다.

## 후속 조치
- OpenRouter에서 사용 가능한 무료 또는 유료 텍스트 생성 모델을 확인한다.
- `.env`에 `OPENROUTER_RECIPE_MODEL=사용할_모델명`을 지정한다.
- 서버를 재시작한 뒤 실제 재료 목록으로 레시피 생성 결과를 재검증한다.
- Step 3 구현 시 추천 레시피 결과를 저장할 수 있도록 저장 버튼과 프로필 데이터를 연결한다.
