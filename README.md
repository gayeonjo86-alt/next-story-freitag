# NEXT STORY 쇼케이스 v7 — 그리드·무드 정리

## 바꿔 넣을 파일 (사이트 소스 폴더 최상위)
- `index.html` → 기존 파일 교체
- `showcase-grid.css` → 새로 추가 (기존 `showcase.css`, `showcase.js`, `assets/`는 그대로)

## 그리드 (1920 캔버스 기준 12단)
- 좌우 여백 140 · 단 100 · 거터 40 → n번째 단 시작 x = 140 + (n−1)×140
- 섹션 라벨 y 120 · 콘텐츠 시작 y 240 · 섹션 하단 여백 160
- 주소 뒤에 `?grid` 를 붙이면 그리드 오버레이가 보입니다.

## 변경 요약
- 설명글 영문: Futura (없으면 Futura PT → Jost → Century Gothic), 한글은 Pretendard로 자동 대체
- 본문 크기·행간 통일: 20 / 32, 라벨 22 회색(#757575, 다크 섹션 #bdbdbd)
- 섹션별 이미지·텍스트를 12단 그리드에 맞춰 재배치 (Values 3등분, Instagram 6+6, Pop-up 7단 지그재그 등)
- iMac: 이미지 대신 CSS로 실제 비율(54.7×46.1cm, 16:9 화면, 스탠드 14.7cm) 프레임을 그림
- App·Web 섹션 뒤 가방 배경 사진 제거
- Typeface 섹션의 Pretendard 견본은 그대로 Pretendard 유지

## 히어로 배경 사진 (Unsplash License, 무료 사용 가능)
assets/hero/photo-01~10.webp — Unsplash 사진 ID 순서대로:
1772516912379-caa274672aa8, 1761064040010-17193d2bf287, 1706288457096-2e9b24eb2823,
1637750586228-179a1a7aef84, 1783700697522-fb6c760dae82, 1737527974527-ccc57e97cda5,
1614535683569-129faaa108f7, 1603484477859-abe6a73f9366, 1796411013958-603b8dc8c547,
1575722290270-626b0208df99

## 배포 (GitHub Pages)
주소: https://gayeonjo86-alt.github.io/next-story-freitag/

`main`에 push하면 `.github/workflows/pages.yml`이 실행돼요.
저장소에 없는 이미지·폰트는 `scripts/fetch-assets.sh`가 받아서 저장소에 커밋하고, 사이트를 Pages로 배포해요.
