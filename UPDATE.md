# 비움 (Unmind) 업데이트 내역

> **비움** — *번뇌를 비우는 고요한 울림. Quiet your mind, release your worries.*  
> No-Build 순수 웹(HTML / CSS / JS + Three.js) 기반 3D 공중 부유 명상 목탁 프로젝트의 변경 이력입니다.

---

## v4.0 (2026-12-13) — 원목 질감·RoomEnvironment 조명·베벨 지오메트리·Bloom 후처리 전면 리팩토링

### 1. 사포질·오일 마감 원목 PBR 질감 개선 (거친 플라스틱 느낌 제거)
- **저주파·저대비 절차적 나뭇결 재설계 (`createSoftOiledWoodTextures`)**
  - 기존 고주파·고대비 노이즈 결을 전면 교체해, 결의 주기를 넓고 완만하게 펴고 밝은 결(`#b88256`)과 어두운 결(`#7a4b2a`) 사이를 부드럽게 블렌딩
  - Sobel 노멀 강도와 `normalScale`을 `0.12` 수준으로 대폭 낮춰 미세하고 매끄러운 호두나무/체리목 원목 표면 구현
- **`MeshPhysicalMaterial` 반무광 오일 마감 파라미터 적용**
  - `roughness: 0.70`, `metalness: 0.0`, `clearcoat: 0.15`, `clearcoatRoughness: 0.45`, `sheen: 0.3`, `sheenRoughness: 0.8`, `sheenColor: 0xd4a373`

### 2. `RoomEnvironment` 반사광·톤매핑 및 대각선 조명 재배치
- `three/addons/` importmap 추가 및 `RoomEnvironment` + `PMREMGenerator`로 부드러운 환경 반사(`scene.environmentIntensity = 0.6`) 적용
- `renderer.toneMapping = THREE.ACESFilmicToneMapping`, `toneMappingExposure = 1.05`로 하이라이트 번짐 없이 자연스러운 명암 전환
- 우측 상단 따뜻한 대각선 Key Light(`#ffdfb0`, `2048×2048 PCFSoftShadowMap`) + 집중 스포트 악센트 + 약한 Rim Light로 레퍼런스 3번 시안처럼 목탁 표면에 은은한 빛의 띠와 목탁채 그림자가 맺히도록 재배치

### 3. 지오메트리 다듬기 (베벨 홈 & 3번 시안 구형 목탁채)
- **가로 소리 홈 & 사운드 홀 베벨 강화:** CSG 타공된 입구 상·하단 모서리와 양쪽 원형 사운드 홀 가장자리에 둥근 목재 베벨 립(`TorusGeometry`)을 밀착 배치해 빛이 둥글고 부드럽게 맺히도록 개선
- **목탁채 실루엣 및 구도 교정:** 64세그먼트 고해상도 `LatheGeometry`로 둥근 구 형태 머리(Sphere)와 테이퍼 자루(Cylinder)가 오목 필렛으로 매끄럽게 이어지도록 제작하고, 3번 시안과 동일하게 우측에서 대각선으로 들어와 목탁 상단을 타격하도록 배치

### 4. 몽환적 분위기 연출 및 `UnrealBloomPass` 후처리
- **후처리 파이프라인:** `EffectComposer` + `RenderPass` + `UnrealBloomPass(strength: 0.3, radius: 0.8, threshold: 0.85)` + `OutputPass` 적용
- **배경 광선 셰이더:** 딥 차콜/인디고 배경 위에 우측 상단에서 대각선으로 내려오는 따뜻한 빛기둥을 풀스크린 셰이더로 구성해 후처리와 자연스럽게 합성
- **금빛 소리 파동(Ripple):** 대기 상태에서도 목탁 허리 둘레에 은은하게 감도는 금빛 동심원 파동 셰이더 + 타격 시 수평으로 확산되는 다중 HDR 공명 링 추가
- **향 연기·금빛 먼지·분홍 꽃잎:** 반투명 향 연기 레이어, 미세 금빛 먼지(`THREE.Points`), 간헐적 분홍 꽃잎 파티클 고도화

---

## v3.0 (2026-12-13) — '비움' UI 오버레이, PBR 맵 & 젠 분위기 초안
- 상단 `'비움'` 3단 타이틀 및 하단 글래스모피즘 `● 기울기 효과 켜기` 토글 버튼 적용
- 커스텀 GLSL 공명 링, 향 연기·금빛 먼지·분홍 꽃잎, `navigator.vibrate(25)` 및 `DeviceOrientationEvent` 시차 연동 점검

---

## v2.0 (2026-12-13) — 정밀 3D 목탁 CSG 모델링 & 자이로스코프 연동
- `150mm` 본체 / `240mm` 전장 / `110mm` 고리 손잡이 치수 반영 및 `three-bvh-csg` 기반 소리 틈새·원형 구멍 타공
- `DeviceOrientationEvent` 중력 시차(Lerp `0.08`) 및 마우스/터치 드래그 둘러보기 구현

---

## v1.0 (2026-12-13) — 초기 디지털 목탁 프로토타입
- No-Build 순수 HTML/CSS/JS 구조, Web Audio API 목탁 합성음, 크로스 플랫폼 햅틱, 반응형 뷰포트 구현
