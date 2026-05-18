# 001 Step 1 실행 보고서

## 개요
`PRD_step1.md`를 바탕으로 냉장고 사진에서 식재료를 인식하는 1단계 웹 애플리케이션을 구현하고 로컬에서 실행 확인을 완료했다.

## 생성 및 수정 파일
- `package.json`: Node.js 실행 스크립트 추가
- `server.js`: OpenRouter 이미지 인식 API 프록시 서버 구현
- `public/index.html`: 이미지 업로드 및 결과 검토 화면 구현
- `public/styles.css`: Step 1 화면 스타일 구현
- `public/app.js`: 이미지 미리보기, 압축, 분석 요청, 결과 수정 기능 구현
- `.env.example`: OpenRouter API 키와 이미지 모델 설정 예시 추가

## 구현된 기능
- JPG, PNG, WEBP 이미지 업로드
- 브라우저 이미지 미리보기
- 업로드 이미지 크기 축소 후 서버 전송
- 서버에서 `.env`의 `OPENROUTER_API_KEY`를 사용해 OpenRouter 호출
- API 키가 브라우저에 노출되지 않는 구조
- 인식 결과를 재료 카드 형태로 표시
- 재료명, 카테고리, 수량, 신뢰도, 상태 메모 수정
- 재료 추가 및 삭제
- 검토 완료 재료 목록을 Step 2 입력용으로 `sessionStorage`에 저장

## 실행 및 검증 결과
- `node --check server.js`: 통과
- `node --check public/app.js`: 통과
- linter 오류: 없음
- 로컬 서버 응답: `http://localhost:3000`에서 `200 OK`

## OpenRouter 모델 확인 결과
PRD에 지정된 기본 모델은 `google/gemma-3-27b-it:free`이다.

작은 테스트 이미지로 실제 API 경로를 호출했을 때 OpenRouter가 다음 오류를 반환했다.

```text
No endpoints found for google/gemma-3-27b-it:free.
```

따라서 앱과 서버 연동 구조는 준비되었지만, 현재 해당 모델은 OpenRouter에서 사용 가능한 엔드포인트가 없는 상태다.

## 후속 조치
- 사용 가능한 OpenRouter 비전 모델을 확인한 뒤 `.env`에 `OPENROUTER_IMAGE_MODEL`로 지정한다.
- 서버를 재시작한 뒤 실제 냉장고 사진으로 인식 결과를 재검증한다.
- Step 2 구현 시 `sessionStorage`에 저장된 `step1Ingredients` 값을 입력 데이터로 사용한다.
