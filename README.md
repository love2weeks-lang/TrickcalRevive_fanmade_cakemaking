# 두두의 크리스마스 케이크 대작전!

트릭컬 리바이브 팬메이드 웹게임입니다. 두두와 함께 사도에게 줄 크리스마스 케이크를 만들어 보세요.

## 플레이

GitHub Pages 로 배포된 주소에서 바로 플레이할 수 있습니다.
(1920×1080 기준 화면이며 창 크기에 맞춰 자동으로 축소·확대됩니다.)

## 화면 흐름

시작 주소 `index.html` 은 BGM 이 끊기지 않게 하는 틀이고, 게임 화면은 그 안에서 바뀝니다.
메인(`main.html`) → 오프닝(`opening.html`) → 로딩 → 사도 선택(`select.html`)
→ 생크림(`cream.html`) → 토핑(`topping.html`) → 장식(`decoration.html`) → 결과(`result.html`)

## 로컬에서 실행

이미지·애니메이션을 불러오기 때문에 파일을 더블클릭하지 말고 간단한 웹 서버로 엽니다.

```
python -m http.server 5173
```

그다음 브라우저에서 `http://localhost:5173` 을 엽니다.

## 폴더 구성

| 경로 | 내용 |
|---|---|
| `*.html` | 각 화면 |
| `css/`, `js/` | 화면별 스타일·스크립트 (`js/common` 공통, `js/cake` 케이크 단계, `js/result` 결과) |
| `@…/` | 화면별 이미지 리소스 |
| `assets/anim/` | 캐릭터 Idle 애니메이션 (WebP) |
| `assets/audio/` | BGM(`bgm_christmas.mp3`) · 재료 선택 효과음(`sfx_select.mp3`) — 연결·음량은 `js/common/sound.js` |
| `tools/` | 개발용 도구 (애니메이션 생성 등, 게임 실행에는 필요 없음) |

원본 PSD·시안 이미지(JPG)·참고 영상은 `.gitignore` 로 저장소에서 제외했습니다.

## 업데이트할 때

- **이미지 추가·교체**: PNG 를 넣은 뒤 `python tools/convert_webp.py` 로 무손실 WebP 를 만들고 커밋합니다.
  게임은 `.webp` 를 쓰며, 원본 PNG 는 배포에서 제외됩니다.
- **JS·CSS 수정**: 각 HTML 의 `?v=날짜` 를 새 값으로 바꿉니다.
  (GitHub Pages 는 파일을 최대 10분 캐시하므로, 버전을 바꿔야 새 파일이 한 묶음으로 내려갑니다.)
