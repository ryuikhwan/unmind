# 비움 (Unmind) 업데이트 내역

> **비움** — *번뇌를 비우는 고요한 울림. Quiet your mind, release your worries.*  
> No-Build 순수 웹(HTML / CSS / JS + Three.js) 기반 3D 공중 부유 명상 목탁 프로젝트의 변경 이력입니다.

---

## v3.0 (2026-12-13) — '비움' PBR 원목 고도화, 목탁채 방향 교정 & 젠 음파 공명 리팩토링

### 1. 목탁채(Mallet) 방향 및 피벗 전면 교정 (★ 핵심 수정)
- **손잡이/타격부 방향 정상화:** 2번 블루프린트 기준으로 **동그란 구슬 모양 쪽을 손잡이(Handle) 겸 회전 피벗(`origin`)**으로 재설정하고, **길고 가늘어지며 끝이 둥근 반대쪽 끝단을 타격부(Striking Head)**로 `LatheGeometry` 일체형 모델링 구현
- **진자 호(Pendulum Arc) 타격 궤적 보정:** 구슬 손잡이 피벗을 중심으로 타격부 끝단이 목탁 상단 곡면을 향해 겹침 없이 정확한 호를 그리며 타격 후 탄성 복원되도록 3D 궤적 정밀 계산

### 2. 초실감 PBR 원목 재질 및 3점 스튜디오 조명 고도화
- **`THREE.MeshPhysicalMaterial` PBR 업그레이드**
  - `roughness: 0.45`, `metalness: 0.05`, `clearcoat: 0.15`, `clearcoatRoughness: 0.4`, `envMapIntensity: 1.2` 적용
  - 4번 원목 시안의 따뜻한 황갈색·적갈색 살구나무/대추나무 톤과 아치형 나이테·미세 도관(기공)을 반영한 `1024×1024` 절차적 **Albedo(`map`) + Sobel Tangent `normalMap` + `roughnessMap` + `aoMap`** 4종 PBR 텍스처 세트 생성
  - `THREE.PMREMGenerator`로 3점 가상 스튜디오 환경맵(`scene.environment`)을 절차적 베이킹해 옻칠 반광 반사감 구현
- **3점 조명 & 부드러운 그림자**
  - 우측 상단 따뜻한 `SpotLight(castShadow)` + 자연광 `DirectionalLight(castShadow, bias: -0.001)` + 딥 인디고/앰버 림 라이트(`PointLight`, `HemisphereLight`)로 입체적 음영 강화

### 3. 젠(Zen) 명상 분위기 & 커스텀 셰이더 공명 링 업그레이드
- **깊은 밤 사찰 명상 분위기:** 어두운 차콜·딥 인디고 그라데이션 배경, 우측 상단 따뜻한 사선 빛무리, `THREE.FogExp2(0x0b0e14, 0.044)` 적용
- **무중력 공중 부유 모션:** `y = Math.sin(time) * 0.05` 기반 잔잔한 공중 부유 + 타격 시 스프링/감쇠(Damping) 미세 진동 반동
- **커스텀 GLSL 셰이더 공명 링 (`ZenRippleRing`):** 타격 순간 목탁 가로 소리 틈새 위치에서 `THREE.RingGeometry` + Vertex/Fragment Shader(사인파 일렁임·다중 동심원·반경 확장·투명도 감쇄)로 수평 음파 공명 연출
- **명상 공간 파티클 연출:**
  - 은은하게 피어오르는 반투명 **향 연기(Incense Smoke)** 스프라이트
  - 위로 잔잔히 부유하고 타격 시 미세하게 반응하는 **금빛 먼지 파티클(`THREE.Points`)**
  - 간헐적으로 흩날리며 회전하는 입체 **분홍빛 꽃잎(Blossom Petals)**

### 4. UI 오버레이 & 모바일/태블릿 인터랙션 점검
- 상단 타이틀을 **`비움` / `번뇌를 비우는 고요한 울림.` / `Quiet your mind, release your worries.`** 3단 비례로 다듬고, 하단에 글래스모피즘 알약 버튼(`● 기울기 효과 켜기` / `● 기울기 효과 켜짐` 토글) 배치
- 타격 시 `navigator.vibrate(25)`(미지원 기기 예외 처리 및 iOS 17.4+ 스위치 햅틱 폴백 유지) + `DeviceOrientationEvent`(iOS `requestPermission` 포함) + `Lerp(0.08)` 기반 부드러운 시차(Parallax) 연동 점검 완료

---

## v2.0 (2026-12-13) — 정밀 3D 목탁 CSG 모델링 & 기기 기울기 시차(Gyroscope) 연동
- 레퍼런스 도면 치수(`150mm` 본체 / `240mm` 전장 / `110mm` 고리 손잡이 / `260mm` 목탁채) 반영 및 `three-bvh-csg` 기반 소리 틈새·원형 사운드 홀 실제 타공 구현
- `DeviceOrientationEvent` 기반 모바일 기기 기울기 시차 연동 및 마우스/터치 드래그 둘러보기 추가

---

## v1.0 (2026-12-13) — 초기 디지털 목탁 프로토타입
- No-Build 순수 HTML/CSS/JS 구조 및 GitHub Pages 즉시 배포 구성
- Web Audio API 목탁 합성음(연타 중첩 & 첫 인터랙션 `AudioContext.resume()`), 크로스 플랫폼 햅틱, 반응형 뷰포트 구현
