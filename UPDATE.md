# Unmind 업데이트 내역

> **Unmind** — *Undo the noise in your head.*  
> No-Build 순수 웹(HTML / CSS / JS + Three.js) 기반 3D 디지털 목탁 프로젝트의 변경 이력입니다.

---

## v2.0 (2026-12-13) — 정밀 3D 목탁 CSG 모델링 & 기기 기울기 시차(Gyroscope) 연동

### 1. 레퍼런스 도면 기반 정밀 3D 목탁 & 목탁채 모델링
- **실제 비율 스케일 적용 (`Moktak Three.js Reference` 반영)**
  - 본체 지름 `~150mm`, 전체 길이 `~240mm`, 고리 손잡이 외경 `~110mm`, 목탁채 전장 `~260mm` 비율로 재설계
- **본체 (`BodyMesh`) & 고리 손잡이 (`HandleMesh`)**
  - `THREE.SphereGeometry` 버텍스를 비정형 물방울(배형) 실루엣과 완만한 하단 곡선(Bottom Contour)으로 변형해 후면과 자연스럽게 연결
  - 뒤쪽 손잡이를 전통 목탁 고리 형태(`THREE.TorusGeometry`, 수평 링 배치)로 구현
- **CSG 기반 소리 틈새 & 양쪽 원형 사운드 홀 (`three-bvh-csg`)**
  - `importmap`에 `three-mesh-bvh@0.7.8` 및 `three-bvh-csg@0.0.17` 추가
  - `Evaluator`의 `SUBTRACTION` 연산으로 내부 공명 공간(Hollow Chamber), 전면 수평 소리 틈새(`~9.5mm`), 양 측면 원형 구멍(`Ø26mm`)을 실제 입체 타공으로 구현
  - 외부 원목 / 절단면 / 내부 음향 공간에 각각 다른 음영의 목재 재질을 멀티 머티리얼 그룹으로 적용하고, CSG CDN 오류 시에도 동작하는 폴백(Fallback) 지오메트리 포함
- **목탁채 (`MalletGroup`)**
  - 둥근 타격 머리(`THREE.SphereGeometry`, `Ø28mm`) + 테이퍼형 자루(`THREE.CylinderGeometry`) + 둥근 손잡이 끝단(`THREE.SphereGeometry`)으로 구성
  - 타격 시 본체 상단 목재 곡면에 겹침 없이 맞닿도록 그립 피벗 궤적 보정

### 2. 한국 전통 원목 재질 및 실시간 그림자 조명
- **프로시저럴 원목 텍스처 고도화 (`1024×1024 CanvasTexture`)**
  - 살구나무·대추나무 톤의 따뜻한 황갈색 나이테(Growth Rings)와 미세 목재 섬유질, 대응 범프 맵 생성
  - `THREE.MeshStandardMaterial` (`roughness: 0.44`, `metalness: 0.0`) 적용
- **실시간 그림자 & 입체 조명**
  - `PCFSoftShadowMap` 활성화 및 `AmbientLight` + `HemisphereLight` + `DirectionalLight(castShadow)` + `PointLight`(림 라이트 / 타격 글로우) 구성
  - 바닥 `ShadowMaterial` 수신 평면과 소프트 컨택트 섀도우 결합

### 3. 모바일 기기 기울기 연동 (자이로스코프 / 중력 시차) & 드래그 회전
- **`DeviceOrientationEvent` (`beta`, `gamma`) 시차 연동**
  - 최초 센서 수신 시 사용자의 자연스러운 파지 각도를 기준점(Baseline)으로 자동 보정하고 화면 가로/세로 회전 각도(`screen.orientation.angle`) 대응
  - `targetRotationX = relBeta * 0.005`, `targetRotationY = relGamma * 0.005` 및 카메라 위치/목탁 위치에 선형 보간(`Lerp 0.08`)을 적용해 아이폰 홈 화면과 유사한 묵직한 중력 시차(Parallax) 구현
- **iOS Safari 센서 권한 요청 UI**
  - `DeviceOrientationEvent.requestPermission`이 필요한 iOS 기기에서만 하단 미니멀 버튼(`기울기 효과 켜기`)을 노출하고, 허용 시 자동으로 페이드 아웃
- **마우스 / 터치 드래그 둘러보기**
  - 탭(`pointerdown`)은 지연 없이 즉시 목탁 타격(사운드·햅틱·파동)으로 동작하며, 누른 채 드래그하면 목탁의 소리 구멍과 고리 손잡이를 각도 제한 내에서 부드럽게 회전해 관찰 가능
  - 손을 떼면 기본 구도로 부드럽게 복귀하며, 모바일에서는 기기 기울기(자이로스코프) 입력이 우선 적용

---

## v1.0 (2026-12-13) — Unmind 초기 디지털 목탁 프로토타입
- 빌드 도구 없는 순수 HTML/CSS/JS(`index.html`, `style.css`, `app.js`) 3파일 구조 및 GitHub Pages 즉시 배포 구성
- Three.js ES Module CDN(`importmap`) 기반 3D 목탁 인터랙션, 스프링 탄성 애니메이션 및 3D 확장 파동(Ripple) 효과 구현
- Web Audio API 자체 합성 목탁 타격음(연타 중첩 및 첫 인터랙션 `AudioContext.resume()` 대응)
- 크로스 플랫폼 햅틱 피드백(Android `navigator.vibrate(40)` + iOS Safari 17.4+ `<input type="checkbox" switch>` 동기 `<label>.click()` 우회)
- 반응형 뷰포트 리사이즈 및 모바일 터치 최적화(`touch-action`, `user-select: none`, `overflow: hidden`)
