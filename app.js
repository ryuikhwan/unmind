import * as THREE from 'three';

// ============================================================================
// DOM References
// ============================================================================
const container = document.getElementById('canvas-container');
const iosHapticLabel = document.getElementById('ios-haptic-label');
const gyroBtn = document.getElementById('gyro-permission-btn');
const gyroBtnText = document.getElementById('gyro-btn-text');

// ============================================================================
// Blueprint Physical Scale (150mm body, 240mm total length, 110mm handle, 260mm mallet)
// ============================================================================
const MM = 0.0135; // 150mm => 2.025 Three.js world units

// ============================================================================
// Cross-Platform Haptic Feedback (Android Vibration API + iOS 17.4+ Switch)
// ============================================================================
function triggerHaptic() {
  let vibrated = false;

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      vibrated = Boolean(navigator.vibrate(40));
    } catch {
      vibrated = false;
    }
  }

  // Synchronous <label>.click() inside user gesture triggers iOS 17.4+ Taptic Engine
  if (!vibrated && iosHapticLabel) {
    iosHapticLabel.click();
  }
}

// ============================================================================
// Web Audio API: Procedural Wooden Moktak Sound Synthesizer
// ============================================================================
class MoktakAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.92, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 0.06);
    }

    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  createNoiseBuffer(ctx, durationSec) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 1.5);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  playStrike(intensity = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.985 + Math.random() * 0.03;
    const vol = Math.min(Math.max(intensity, 0.7), 1.15);

    // 1. Primary hollow wooden cavity resonance (~640 Hz)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(725 * jitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(638 * jitter, now + 0.016);
    bodyOsc.frequency.exponentialRampToValueAtTime(628 * jitter, now + 0.14);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.54 * vol, now + 0.0025);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.24);

    // 2. Warm lower hollow chamber tone (~320 Hz)
    const lowOsc = ctx.createOscillator();
    const lowFilter = ctx.createBiquadFilter();
    const lowGain = ctx.createGain();
    lowOsc.type = 'triangle';
    lowOsc.frequency.setValueAtTime(348 * jitter, now);
    lowOsc.frequency.exponentialRampToValueAtTime(318 * jitter, now + 0.02);

    lowFilter.type = 'lowpass';
    lowFilter.frequency.setValueAtTime(880, now);

    lowGain.gain.setValueAtTime(0.0001, now);
    lowGain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.003);
    lowGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    lowOsc.connect(lowFilter);
    lowFilter.connect(lowGain);
    lowGain.connect(this.masterGain);
    lowOsc.start(now);
    lowOsc.stop(now + 0.16);

    // 3. Characteristic bright woody overtone (~1340 Hz)
    const overtoneOsc = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(1450 * jitter, now);
    overtoneOsc.frequency.exponentialRampToValueAtTime(1335 * jitter, now + 0.012);

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(0.28 * vol, now + 0.002);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(this.masterGain);
    overtoneOsc.start(now);
    overtoneOsc.stop(now + 0.11);

    // 4. Crisp upper wood rim transient harmonic (~2560 Hz)
    const rimOsc = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rimOsc.type = 'sine';
    rimOsc.frequency.setValueAtTime(2580 * jitter, now);

    rimGain.gain.setValueAtTime(0.0001, now);
    rimGain.gain.linearRampToValueAtTime(0.11 * vol, now + 0.0015);
    rimGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    rimOsc.connect(rimGain);
    rimGain.connect(this.masterGain);
    rimOsc.start(now);
    rimOsc.stop(now + 0.05);

    // 5. Dry wood-on-wood mallet knock (bandpass filtered noise burst)
    if (this.noiseBuffer) {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1880 * jitter, now);
      bandpass.Q.setValueAtTime(3.2, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.45 * vol, now + 0.0015);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

      noiseSrc.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(this.masterGain);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.035);
    }
  }
}

const audioEngine = new MoktakAudioEngine();

// ============================================================================
// Procedural Warm Traditional Korean Wood Textures (살구나무 / 대추나무 나이테)
// ============================================================================
function createWoodTextures() {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const cData = cImg.data;
  const bData = bImg.data;

  // Generate smooth organic growth rings (나이테) & warm apricot/jujube grain
  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;

      // Flowing elliptical growth-ring distortion
      const warp =
        Math.sin(nx * Math.PI * 2 + Math.sin(ny * Math.PI * 2) * 0.7) * 0.16 +
        Math.sin(ny * Math.PI * 6 + nx * Math.PI * 2) * 0.06 +
        Math.sin((nx * 3 + ny * 5) * Math.PI * 2) * 0.025;

      const dx = (nx - 0.5) * 1.65;
      const dy = (ny - 0.5) * 0.95;
      const dist = Math.sqrt(dx * dx + dy * dy) + warp;

      const rings = (Math.sin(dist * Math.PI * 26) + 1) * 0.5;
      const ringSharp = Math.pow(rings, 2.2);

      // Fine longitudinal wood fibers
      const fiber =
        (Math.sin(ny * Math.PI * 190 + Math.sin(nx * Math.PI * 4) * 3.0) + 1) * 0.5;
      const microTone =
        (Math.sin(nx * Math.PI * 12 + ny * Math.PI * 4) + 1) * 0.5;

      // Warm golden-brown / apricot-jujube palette (#d79d62 <-> #8e5225)
      const darkFactor = ringSharp * 0.52 + fiber * 0.12 + microTone * 0.08;
      const r = Math.min(255, Math.max(0, 218 - darkFactor * 74));
      const g = Math.min(255, Math.max(0, 158 - darkFactor * 76));
      const b = Math.min(255, Math.max(0, 99 - darkFactor * 60));

      const idx = (y * size + x) * 4;
      cData[idx] = r;
      cData[idx + 1] = g;
      cData[idx + 2] = b;
      cData[idx + 3] = 255;

      const bumpVal = Math.floor(128 + (ringSharp - 0.5) * 78 + (fiber - 0.5) * 26);
      bData[idx] = bumpVal;
      bData[idx + 1] = bumpVal;
      bData[idx + 2] = bumpVal;
      bData[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(1.15, 1.15);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.15, 1.15);

  return { colorMap, bumpMap };
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.48, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.05)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

// ============================================================================
// Three.js Scene, Camera, Renderer & Shadow-Enabled Lighting
// ============================================================================
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  36,
  container.clientWidth / Math.max(container.clientHeight, 1),
  0.1,
  50
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Warm Zen Studio Lighting (AmbientLight + DirectionalLight w/ Shadows + PointLights)
const ambientLight = new THREE.AmbientLight(0xffe9cf, 0.64);
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0xfff0db, 0x261c15, 0.58);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff2de, 2.3);
dirLight.position.set(3.8, 6.2, 4.4);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 1.0;
dirLight.shadow.camera.far = 16.0;
dirLight.shadow.camera.left = -3.6;
dirLight.shadow.camera.right = 3.6;
dirLight.shadow.camera.top = 3.6;
dirLight.shadow.camera.bottom = -3.6;
dirLight.shadow.bias = -0.0005;
dirLight.shadow.radius = 4;
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0xdfc09d, 0.55);
fillLight.position.set(-4.2, 1.4, 2.6);
scene.add(fillLight);

const rimPointLight = new THREE.PointLight(0xffbe73, 3.4, 14, 1.8);
rimPointLight.position.set(-2.5, 2.4, -3.5);
scene.add(rimPointLight);

const impactPointLight = new THREE.PointLight(0xf6be7a, 0.45, 9, 2.0);
impactPointLight.position.set(0.2, 0.35, 2.2);
scene.add(impactPointLight);

// ============================================================================
// Materials (Warm Natural Korean Wood: roughness 0.44, metalness 0.0)
// ============================================================================
const { colorMap: woodColorMap, bumpMap: woodBumpMap } = createWoodTextures();
const maxAniso = renderer.capabilities.getMaxAnisotropy();
woodColorMap.anisotropy = Math.min(8, maxAniso);
woodBumpMap.anisotropy = Math.min(8, maxAniso);

const woodMaterial = new THREE.MeshStandardMaterial({
  map: woodColorMap,
  bumpMap: woodBumpMap,
  bumpScale: 0.022,
  roughness: 0.44,
  metalness: 0.0,
  emissive: new THREE.Color('#6a3812'),
  emissiveIntensity: 0.035,
});

// Slightly darker carved end-grain wood inside the slit & circular sound-holes
const cutEdgeWoodMaterial = new THREE.MeshStandardMaterial({
  map: woodColorMap,
  bumpMap: woodBumpMap,
  bumpScale: 0.028,
  color: new THREE.Color('#8e5c36'),
  roughness: 0.58,
  metalness: 0.0,
  emissive: new THREE.Color('#3b1e0a'),
  emissiveIntensity: 0.02,
});

// Deep shaded hollow acoustic chamber interior
const innerCavityMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#27150a'),
  roughness: 0.88,
  metalness: 0.0,
});

const malletWoodMaterial = new THREE.MeshStandardMaterial({
  map: woodColorMap,
  bumpMap: woodBumpMap,
  bumpScale: 0.016,
  color: new THREE.Color('#f0dec6'),
  roughness: 0.42,
  metalness: 0.0,
});

// ============================================================================
// Scene Hierarchy: Scene -> moktakRoot -> moktakRig -> moktakGroup
// ============================================================================
const moktakRoot = new THREE.Group();
moktakRoot.position.set(0, -0.18, 0);
scene.add(moktakRoot);

// Receives elastic impact physics (squash/stretch & strike recoil)
const moktakRig = new THREE.Group();
moktakRoot.add(moktakRig);

// Receives device gyroscope tilt & user drag inspection rotation
const moktakGroup = new THREE.Group();
// Iconic 3/4 perspective matching the modeling reference sheet
const BASE_ROT_X = 0.24;
const BASE_ROT_Y = -0.58;
const BASE_ROT_Z = 0.02;
moktakGroup.rotation.set(BASE_ROT_X, BASE_ROT_Y, BASE_ROT_Z);
moktakRig.add(moktakGroup);

// Visual offset so body (+75mm) + ring handle (-165mm) stay centered optically
const moktakGeometryCenter = new THREE.Group();
moktakGeometryCenter.position.set(0, 0, 32 * MM);
moktakGroup.add(moktakGeometryCenter);

// ============================================================================
// 1. Deformed Pear-Shaped Body Geometry (~150mm diameter, blends to rear ring)
// ============================================================================
function createDeformedBodyGeometry() {
  const baseRadius = 75 * MM;
  const geo = new THREE.SphereGeometry(baseRadius, 64, 48);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / baseRadius;
    const ny = y / baseRadius;
    const nz = z / baseRadius;

    let rx = 75;
    let ry = 71;
    let rz = 75;

    // Gentle organic bottom contour (slightly fuller/flatter base)
    if (ny < 0) {
      ry *= 1 - 0.04 * Math.pow(-ny, 2.4);
    }

    // Rear teardrop taper smoothly joining the horizontal ring handle (ends at -82mm)
    if (nz < 0) {
      const t = -nz;
      rx *= 1 - 0.30 * Math.pow(t, 1.55);
      ry *= 1 - 0.50 * Math.pow(t, 1.45);
      rz = 82;
    }

    pos.setXYZ(i, nx * rx * MM, ny * ry * MM, nz * rz * MM);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 2. Build BodyMesh with CSG Sound Slit (9.5mm) + Side Sound-Holes (Ø26mm)
// ============================================================================
async function buildMoktakBodyMesh() {
  const bodyGeo = createDeformedBodyGeometry();

  try {
    const { Brush, Evaluator, SUBTRACTION } = await import('three-bvh-csg');

    const evaluator = new Evaluator();
    evaluator.useGroups = true;

    // Outer pear-shaped wooden solid
    const outerBrush = new Brush(bodyGeo, woodMaterial);
    outerBrush.updateMatrixWorld();

    // Inner hollow acoustic chamber (ends at z = -52mm, leaving sturdy wooden shell walls)
    const cavityGeo = new THREE.SphereGeometry(57 * MM, 40, 32);
    cavityGeo.scale(1.0, 0.92, 1.0);
    const cavityBrush = new Brush(cavityGeo, innerCavityMaterial);
    cavityBrush.position.set(0, 0, 5 * MM);
    cavityBrush.updateMatrixWorld();

    // Front horizontal sound slit (~9.5mm height) cutting from front (+Z) back to z = +2mm
    const slitGeo = new THREE.BoxGeometry(190 * MM, 9.5 * MM, 110 * MM);
    const slitBrush = new Brush(slitGeo, cutEdgeWoodMaterial);
    slitBrush.position.set(0, 0, 57 * MM);
    slitBrush.updateMatrixWorld();

    // Transverse circular endpoint sound-holes (Ø26mm) on left & right sides at z = +2mm
    const holeGeo = new THREE.CylinderGeometry(13 * MM, 13 * MM, 190 * MM, 40);
    holeGeo.rotateZ(Math.PI / 2);
    const holeBrush = new Brush(holeGeo, cutEdgeWoodMaterial);
    holeBrush.position.set(0, 0, 2 * MM);
    holeBrush.updateMatrixWorld();

    // Sequential CSG boolean subtractions
    const hollowed = evaluator.evaluate(outerBrush, cavityBrush, SUBTRACTION);
    hollowed.updateMatrixWorld();

    const withSlit = evaluator.evaluate(hollowed, slitBrush, SUBTRACTION);
    withSlit.updateMatrixWorld();

    const finalBody = evaluator.evaluate(withSlit, holeBrush, SUBTRACTION);
    finalBody.castShadow = true;
    finalBody.receiveShadow = true;

    // Dispose intermediate CSG geometries cleanly
    bodyGeo.dispose();
    cavityGeo.dispose();
    slitGeo.dispose();
    holeGeo.dispose();
    hollowed.geometry.dispose();
    withSlit.geometry.dispose();

    return finalBody;
  } catch (err) {
    // Graceful non-CSG geometric fallback if CSG CDN is unavailable
    console.warn('CSG module unavailable, using geometry fallback:', err);
    return buildFallbackBodyGroup();
  }
}

function buildFallbackBodyGroup() {
  const group = new THREE.Group();
  const r = 75 * MM;

  const upperGeo = new THREE.SphereGeometry(r, 56, 32, 0, Math.PI * 2, 0, Math.PI * 0.455);
  const upper = new THREE.Mesh(upperGeo, woodMaterial);
  upper.scale.set(1.0, 0.94, 1.04);
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  const lowerGeo = new THREE.SphereGeometry(r, 56, 32, 0, Math.PI * 2, Math.PI * 0.545, Math.PI * 0.455);
  const lower = new THREE.Mesh(lowerGeo, woodMaterial);
  lower.scale.set(1.0, 0.94, 1.04);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  const rearGeo = new THREE.SphereGeometry(r, 48, 18, Math.PI * 0.86, Math.PI * 1.28, Math.PI * 0.44, Math.PI * 0.12);
  const rear = new THREE.Mesh(rearGeo, woodMaterial);
  rear.scale.set(1.0, 0.94, 1.04);
  rear.castShadow = true;
  group.add(rear);

  const cavity = new THREE.Mesh(new THREE.SphereGeometry(r * 0.86, 32, 24), innerCavityMaterial);
  cavity.scale.set(1.0, 0.94, 1.04);
  group.add(cavity);

  return group;
}

// ============================================================================
// 3. HandleMesh: Horizontal Ring Handle (Outer Ø110mm, Total Length 240mm)
// ============================================================================
const handleTorusGeo = new THREE.TorusGeometry(40.5 * MM, 14.5 * MM, 32, 64);
handleTorusGeo.rotateX(Math.PI / 2); // Horizontal ring in XZ plane
const handleMesh = new THREE.Mesh(handleTorusGeo, woodMaterial);
handleMesh.scale.set(1.0, 0.9, 1.0);
handleMesh.position.set(0, 0, -110 * MM); // Front nose (+75mm) to rear (-165mm) = 240mm
handleMesh.castShadow = true;
handleMesh.receiveShadow = true;
moktakGeometryCenter.add(handleMesh);

// ============================================================================
// 4. MalletGroup: Traditional Wooden Mallet (~260mm length, Ø28mm round head)
// ============================================================================
const malletPivot = new THREE.Group();
// Grip-pivot calibrated so the 260mm mallet head kisses the upper crown cleanly on strike
malletPivot.position.set(2.65, 1.215, 1.415);
moktakGroup.add(malletPivot);

const malletGroup = new THREE.Group();
malletPivot.add(malletGroup);

// Tapered wooden handle shaft (~225mm shaft + head + butt cap ≈ 260mm total)
const malletShaftLen = 224 * MM;
const malletShaftGeo = new THREE.CylinderGeometry(5.6 * MM, 9.6 * MM, malletShaftLen, 24);
malletShaftGeo.rotateZ(Math.PI / 2);
const malletShaft = new THREE.Mesh(malletShaftGeo, malletWoodMaterial);
malletShaft.position.set(-65 * MM, 0, 0);
malletShaft.castShadow = true;
malletShaft.receiveShadow = true;
malletGroup.add(malletShaft);

// Rounded butt end cap (matches Capsule/rounded end in blueprint)
const malletButtGeo = new THREE.SphereGeometry(9.6 * MM, 20, 16);
const malletButt = new THREE.Mesh(malletButtGeo, malletWoodMaterial);
malletButt.position.set(47 * MM, 0, 0);
malletButt.castShadow = true;
malletGroup.add(malletButt);

// Spherical mallet striking head (~Ø28mm)
const malletHeadGeo = new THREE.SphereGeometry(14.2 * MM, 32, 24);
const malletHead = new THREE.Mesh(malletHeadGeo, malletWoodMaterial);
malletHead.position.set(-185 * MM, 0, 0);
malletHead.castShadow = true;
malletHead.receiveShadow = true;
malletGroup.add(malletHead);

// Resting & strike rotation angles (calibrated for crisp non-clipping crown contact)
const MALLET_REST_Z = -0.22;
const MALLET_STRIKE_Z = 0.05;
malletPivot.rotation.set(0.03, -0.32, MALLET_REST_Z);

// Async-build CSG body mesh and mount into moktakGeometryCenter
let moktakBodyRef = null;
buildMoktakBodyMesh().then((mesh) => {
  moktakBodyRef = mesh;
  moktakGeometryCenter.add(mesh);
});

// ============================================================================
// Ground Shadow Catcher & Soft Contact Shadow
// ============================================================================
const groundShadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.ShadowMaterial({ opacity: 0.34 })
);
groundShadowPlane.rotation.x = -Math.PI / 2;
groundShadowPlane.position.set(0, -1.32, 0);
groundShadowPlane.receiveShadow = true;
moktakRoot.add(groundShadowPlane);

const contactShadowTexture = createContactShadowTexture();
const contactShadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(4.6, 3.9),
  new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  })
);
contactShadowPlane.rotation.x = -Math.PI / 2;
contactShadowPlane.position.set(0.02, -1.31, -0.04);
moktakRoot.add(contactShadowPlane);

// ============================================================================
// 3D Expanding Ripple Waves Pool (Fast-Tap Friendly)
// ============================================================================
const RIPPLE_POOL_SIZE = 18;
const ripplePool = [];
const sharedRingGeo = new THREE.RingGeometry(0.92, 1.0, 64);
sharedRingGeo.rotateX(-Math.PI / 2);

for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f4c88c'),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(sharedRingGeo, mat);
  mesh.visible = false;
  moktakRoot.add(mesh);

  ripplePool.push({
    mesh,
    material: mat,
    active: false,
    age: 0,
    duration: 1.0,
    startScale: 1.0,
    endScale: 3.4,
    maxOpacity: 0.55,
  });
}

let rippleCursor = 0;

function spawnRipple(options) {
  const item = ripplePool[rippleCursor];
  rippleCursor = (rippleCursor + 1) % RIPPLE_POOL_SIZE;

  item.active = true;
  item.age = 0;
  item.duration = options.duration;
  item.startScale = options.startScale;
  item.endScale = options.endScale;
  item.maxOpacity = options.maxOpacity;

  item.material.color.set(options.color);
  item.material.opacity = options.maxOpacity;

  item.mesh.position.set(0, options.y, 0);
  item.mesh.rotation.set(options.tiltX, 0, options.tiltZ);
  item.mesh.scale.setScalar(options.startScale);
  item.mesh.visible = true;
}

function triggerRippleBurst(hitX = 0) {
  spawnRipple({
    duration: 0.92,
    startScale: 1.15,
    endScale: 3.4,
    maxOpacity: 0.54,
    color: '#f8d29c',
    y: -0.06,
    tiltX: 0.12,
    tiltZ: -hitX * 0.08,
  });

  spawnRipple({
    duration: 1.38,
    startScale: 1.05,
    endScale: 4.45,
    maxOpacity: 0.26,
    color: '#d99a56',
    y: -0.22,
    tiltX: 0.08,
    tiltZ: hitX * 0.05,
  });
}

// ============================================================================
// Device Gyroscope (DeviceOrientationEvent) + Gravity Parallax + Drag State
// ============================================================================
const tiltState = {
  gyroActive: false,
  calibrated: false,
  baseBeta: 0,
  baseGamma: 0,
  targetRotX: 0,
  targetRotY: 0,
  targetCamX: 0,
  targetCamY: 0,
  curRotX: 0,
  curRotY: 0,
  curShiftX: 0,
  curShiftY: 0,
};

const dragState = {
  isDown: false,
  isDragging: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  targetRotX: 0,
  targetRotY: 0,
  curRotX: 0,
  curRotY: 0,
};

const hoverState = {
  targetX: 0,
  targetY: 0,
  curX: 0,
  curY: 0,
};

function getScreenOrientationAngle() {
  if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  return typeof window.orientation === 'number' ? window.orientation : 0;
}

function onDeviceOrientation(event) {
  if (event.beta == null || event.gamma == null) return;

  // Map beta/gamma according to screen orientation (portrait vs landscape)
  const angle = getScreenOrientationAngle();
  let beta = event.beta;
  let gamma = event.gamma;

  if (angle === 90) {
    const tmp = beta;
    beta = -gamma;
    gamma = tmp;
  } else if (angle === -90 || angle === 270) {
    const tmp = beta;
    beta = gamma;
    gamma = -tmp;
  } else if (angle === 180) {
    beta = -beta;
    gamma = -gamma;
  }

  // Capture user's natural holding posture on first valid reading
  if (!tiltState.calibrated) {
    tiltState.baseBeta = THREE.MathUtils.clamp(beta, -60, 80);
    tiltState.baseGamma = THREE.MathUtils.clamp(gamma, -45, 45);
    tiltState.calibrated = true;
  }

  const relBeta = THREE.MathUtils.clamp(beta - tiltState.baseBeta, -45, 45);
  const relGamma = THREE.MathUtils.clamp(gamma - tiltState.baseGamma, -45, 45);

  tiltState.gyroActive = true;

  // Subtle weighty parallax targets (iPhone lock/home screen spatial depth feel)
  tiltState.targetRotX = relBeta * 0.005;
  tiltState.targetRotY = relGamma * 0.005;
  tiltState.targetCamX = relGamma * 0.011;
  tiltState.targetCamY = -relBeta * 0.008;
}

function attachGyroListener() {
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
}

function hideGyroButtonSoon(delayMs = 200) {
  if (!gyroBtn) return;
  setTimeout(() => {
    gyroBtn.classList.add('is-fading');
    setTimeout(() => {
      gyroBtn.hidden = true;
    }, 360);
  }, delayMs);
}

function initDeviceOrientation() {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;

  // iOS 13+ Safari requires explicit user gesture permission request
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    if (gyroBtn) {
      gyroBtn.hidden = false;
      gyroBtn.addEventListener('click', async (event) => {
        event.stopPropagation();
        try {
          const response = await DeviceOrientationEvent.requestPermission();
          if (response === 'granted') {
            tiltState.calibrated = false;
            attachGyroListener();
            if (gyroBtnText) gyroBtnText.textContent = '기울기 효과 켜짐';
            hideGyroButtonSoon(650);
          } else {
            if (gyroBtnText) gyroBtnText.textContent = '권한이 거부되었습니다';
            hideGyroButtonSoon(1400);
          }
        } catch {
          if (gyroBtnText) gyroBtnText.textContent = '센서를 사용할 수 없습니다';
          hideGyroButtonSoon(1400);
        }
      });
    }
  } else {
    // Android / standard browsers activate automatically
    attachGyroListener();
  }
}

initDeviceOrientation();

// ============================================================================
// Elastic Impact Spring Physics (Instant Rapid-Tap Response)
// ============================================================================
const physics = {
  compress: 0,
  compressVel: 0,
  tiltX: 0,
  tiltXVel: 0,
  tiltZ: 0,
  tiltZVel: 0,
  glow: 0,
  malletPhase: 0,
  malletStriking: false,
  malletStrikeTime: 0,
};

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function triggerMoktakStrike(clientX, clientY) {
  // 1. Trigger synthesized wood audio & cross-platform haptic synchronously
  audioEngine.playStrike(1.0);
  triggerHaptic();

  // 2. Optional directional hit bias via raycast
  let biasX = 0;
  let biasY = 0;

  if (typeof clientX === 'number' && typeof clientY === 'number') {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObject(moktakGroup, true);
      if (hits.length > 0) {
        const localPoint = moktakGroup.worldToLocal(hits[0].point.clone());
        biasX = THREE.MathUtils.clamp(localPoint.x * 0.65, -0.7, 0.7);
        biasY = THREE.MathUtils.clamp(localPoint.z * 0.5, -0.5, 0.5);
      } else {
        biasX = THREE.MathUtils.clamp(pointerNDC.x * 0.45, -0.5, 0.5);
      }
    }
  }

  // 3. Additive spring impulse (zero stutter even on rapid tapping)
  physics.compress = Math.min(physics.compress + 0.062, 0.16);
  physics.compressVel = Math.min(physics.compressVel + 1.5, 2.35);

  physics.tiltXVel = THREE.MathUtils.clamp(physics.tiltXVel + 1.25 + biasY * 0.55, -2.2, 2.3);
  physics.tiltZVel = THREE.MathUtils.clamp(
    physics.tiltZVel - biasX * 1.4 + (Math.random() - 0.5) * 0.22,
    -2.1,
    2.1
  );

  physics.glow = 1.0;

  // 4. Re-trigger mallet strike animation immediately
  physics.malletStriking = true;
  physics.malletStrikeTime = 0;

  // 5. Spawn layered 3D ripple rings
  triggerRippleBurst(biasX);
}

// ============================================================================
// Pointer (Tap to Strike + Gentle Drag Inspection) & Keyboard Input
// ============================================================================
container.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;

  // Fire strike immediately on pointerdown for zero-latency tapping & iOS sync haptic
  triggerMoktakStrike(event.clientX, event.clientY);

  dragState.isDown = true;
  dragState.isDragging = false;
  dragState.pointerId = event.pointerId;
  dragState.startX = event.clientX;
  dragState.startY = event.clientY;
  dragState.lastX = event.clientX;
  dragState.lastY = event.clientY;

  try {
    container.setPointerCapture(event.pointerId);
  } catch {
    // Ignore if pointer capture is unsupported
  }
});

container.addEventListener('pointermove', (event) => {
  // Subtle mouse hover parallax on desktop when gyroscope is not active
  if (event.pointerType === 'mouse' && !dragState.isDown && !tiltState.gyroActive) {
    const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    hoverState.targetX = THREE.MathUtils.clamp(nx, -1, 1);
    hoverState.targetY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  if (!dragState.isDown || event.pointerId !== dragState.pointerId) return;

  const totalDx = event.clientX - dragState.startX;
  const totalDy = event.clientY - dragState.startY;
  if (!dragState.isDragging && Math.hypot(totalDx, totalDy) > 6) {
    dragState.isDragging = true;
    container.classList.add('is-dragging');
  }

  if (dragState.isDragging) {
    const dx = event.clientX - dragState.lastX;
    const dy = event.clientY - dragState.lastY;

    // Gentle bounded drag orbit to inspect slit, sound-holes & rear ring handle
    dragState.targetRotY = THREE.MathUtils.clamp(dragState.targetRotY + dx * 0.0075, -1.15, 1.15);
    dragState.targetRotX = THREE.MathUtils.clamp(dragState.targetRotX + dy * 0.0055, -0.55, 0.55);
  }

  dragState.lastX = event.clientX;
  dragState.lastY = event.clientY;
});

function endPointerDrag(event) {
  if (!dragState.isDown || (event && event.pointerId !== dragState.pointerId)) return;

  dragState.isDown = false;
  dragState.isDragging = false;
  dragState.pointerId = null;
  container.classList.remove('is-dragging');
}

container.addEventListener('pointerup', endPointerDrag);
container.addEventListener('pointercancel', endPointerDrag);

container.addEventListener('pointerleave', () => {
  hoverState.targetX = 0;
  hoverState.targetY = 0;
});

container.addEventListener('contextmenu', (event) => {
  event.preventDefault();
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') {
    if (event.repeat) return;
    event.preventDefault();
    triggerMoktakStrike();
  }
});

// ============================================================================
// Responsive Viewport Layout (Desktop, Tablet, Mobile Portrait & Landscape)
// ============================================================================
const cameraBase = {
  x: 0,
  y: 1.25,
  z: 6.1,
  lookY: -0.14,
};

function updateViewportLayout() {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const aspect = width / Math.max(height, 1);

  camera.aspect = aspect;

  let camZ = 6.1;
  let camY = 1.25;
  let rootY = -0.18;

  if (aspect < 0.7) {
    // Portrait phones
    camZ = THREE.MathUtils.clamp((7.3 / Math.max(aspect, 0.45)) * 0.56 + 3.0, 6.8, 8.8);
    camY = 1.45;
    rootY = -0.22;
  } else if (aspect < 1.05) {
    // Tablets / square viewports
    camZ = 6.7;
    camY = 1.32;
    rootY = -0.2;
  } else if (height < 520) {
    // Compact landscape mobile
    camZ = 6.6;
    camY = 1.05;
    rootY = -0.32;
  }

  cameraBase.x = 0;
  cameraBase.y = camY;
  cameraBase.z = camZ;

  camera.position.set(cameraBase.x, cameraBase.y, cameraBase.z);
  camera.lookAt(0, cameraBase.lookY, 0);
  camera.updateProjectionMatrix();

  moktakRoot.position.y = rootY;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
}

window.addEventListener('resize', updateViewportLayout);
window.addEventListener('orientationchange', () => {
  tiltState.calibrated = false;
  setTimeout(updateViewportLayout, 90);
});
updateViewportLayout();

// ============================================================================
// Main Animation Loop
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // --- 1. Damped Harmonic Spring Physics (Tap Recoil & Elasticity) ---
  const stiffness = 210;
  const damping = 16.5;

  const compressAcc = -stiffness * physics.compress - damping * physics.compressVel;
  physics.compressVel += compressAcc * dt;
  physics.compress += physics.compressVel * dt;

  const tiltStiffness = 145;
  const tiltDamping = 13;

  const tiltXAcc = -tiltStiffness * physics.tiltX - tiltDamping * physics.tiltXVel;
  physics.tiltXVel += tiltXAcc * dt;
  physics.tiltX += physics.tiltXVel * dt;

  const tiltZAcc = -tiltStiffness * physics.tiltZ - tiltDamping * physics.tiltZVel;
  physics.tiltZVel += tiltZAcc * dt;
  physics.tiltZ += physics.tiltZVel * dt;

  const c = THREE.MathUtils.clamp(physics.compress, -0.09, 0.22);
  const scaleY = 1 - c;
  const scaleXZ = 1 + c * 0.56;

  // Calm meditative idle breathing
  const idleFloatY = Math.sin(elapsed * 1.45) * 0.04;
  const idleSwayY = Math.sin(elapsed * 0.72) * 0.028;

  // --- 2. Device Gyroscope Tilt (Priority) & Gentle Drag / Hover Lerp ---
  // Smooth frame-rate normalized Lerp (~0.08 at 60fps)
  const lerpAlpha = 1 - Math.pow(1 - 0.08, dt * 60);

  if (!dragState.isDown) {
    // Gently return drag offset toward neutral (faster when device tilt is active)
    const decay = tiltState.gyroActive ? 0.065 : 0.032;
    const returnAlpha = 1 - Math.pow(1 - decay, dt * 60);
    dragState.targetRotX += (0 - dragState.targetRotX) * returnAlpha;
    dragState.targetRotY += (0 - dragState.targetRotY) * returnAlpha;
  }

  dragState.curRotX += (dragState.targetRotX - dragState.curRotX) * lerpAlpha;
  dragState.curRotY += (dragState.targetRotY - dragState.curRotY) * lerpAlpha;

  tiltState.curRotX += (tiltState.targetRotX - tiltState.curRotX) * lerpAlpha;
  tiltState.curRotY += (tiltState.targetRotY - tiltState.curRotY) * lerpAlpha;

  hoverState.curX += (hoverState.targetX - hoverState.curX) * lerpAlpha;
  hoverState.curY += (hoverState.targetY - hoverState.curY) * lerpAlpha;

  // Prioritize gyroscope on mobile; use subtle mouse hover parallax on desktop
  const activeTiltRotX = tiltState.gyroActive ? tiltState.curRotX : hoverState.curY * 0.075;
  const activeTiltRotY = tiltState.gyroActive ? tiltState.curRotY : hoverState.curX * 0.11;

  const targetCamX = cameraBase.x + (tiltState.gyroActive ? tiltState.targetCamX : hoverState.curX * 0.24);
  const targetCamY = cameraBase.y + (tiltState.gyroActive ? tiltState.targetCamY : -hoverState.curY * 0.16);

  camera.position.x += (targetCamX - camera.position.x) * lerpAlpha;
  camera.position.y += (targetCamY - camera.position.y) * lerpAlpha;
  camera.lookAt(0, cameraBase.lookY, 0);

  // Subtle gravity shift on moktakRoot for rich spatial depth
  const targetShiftX = tiltState.gyroActive ? tiltState.curRotY * 0.55 : hoverState.curX * 0.06;
  const targetShiftY = tiltState.gyroActive ? -tiltState.curRotX * 0.4 : -hoverState.curY * 0.04;
  tiltState.curShiftX += (targetShiftX - tiltState.curShiftX) * lerpAlpha;
  tiltState.curShiftY += (targetShiftY - tiltState.curShiftY) * lerpAlpha;

  // Apply transforms cleanly across hierarchy
  moktakRig.scale.set(scaleXZ, scaleY, scaleXZ);
  moktakRig.position.set(tiltState.curShiftX, idleFloatY - c * 0.34 + tiltState.curShiftY, 0);
  moktakRig.rotation.set(physics.tiltX, idleSwayY, physics.tiltZ);

  moktakGroup.rotation.set(
    BASE_ROT_X + activeTiltRotX + dragState.curRotX,
    BASE_ROT_Y + activeTiltRotY + dragState.curRotY,
    BASE_ROT_Z - activeTiltRotY * 0.18
  );

  // Contact shadow response
  const shadowScale = 1 + c * 0.42 - idleFloatY * 0.55;
  contactShadowPlane.position.x = 0.02 + tiltState.curShiftX * 0.85;
  contactShadowPlane.scale.set(shadowScale, shadowScale, 1);
  contactShadowPlane.material.opacity = THREE.MathUtils.clamp(
    0.62 + c * 0.45 - idleFloatY * 0.7,
    0.42,
    0.84
  );

  // --- 3. Warm Wood Emissive & Light Pulse ---
  physics.glow = Math.max(0, physics.glow - dt * 3.8);
  const easedGlow = physics.glow * physics.glow;
  woodMaterial.emissiveIntensity = 0.035 + easedGlow * 0.22;
  cutEdgeWoodMaterial.emissiveIntensity = 0.02 + easedGlow * 0.1;
  impactPointLight.intensity = 0.45 + easedGlow * 1.45;

  // --- 4. Mallet Strike & Elastic Rebound Animation ---
  if (physics.malletStriking) {
    physics.malletStrikeTime += dt;
    const hitDuration = 0.048;
    const returnDuration = 0.22;

    if (physics.malletStrikeTime <= hitDuration) {
      const t = physics.malletStrikeTime / hitDuration;
      physics.malletPhase = 1 - Math.pow(1 - t, 3);
    } else if (physics.malletStrikeTime <= hitDuration + returnDuration) {
      const t = (physics.malletStrikeTime - hitDuration) / returnDuration;
      const easeOut = 1 - Math.pow(1 - t, 2.4);
      physics.malletPhase = 1 - easeOut;
    } else {
      physics.malletPhase = 0;
      physics.malletStriking = false;
    }
  }

  const malletIdle = Math.sin(elapsed * 1.45 - 0.5) * 0.022;
  malletPivot.rotation.z =
    THREE.MathUtils.lerp(MALLET_REST_Z, MALLET_STRIKE_Z, physics.malletPhase) + malletIdle;
  malletPivot.position.y = 1.215 + idleFloatY * 0.55;

  // --- 5. Update Expanding 3D Ripple Rings ---
  for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
    const ripple = ripplePool[i];
    if (!ripple.active) continue;

    ripple.age += dt;
    const progress = ripple.age / ripple.duration;

    if (progress >= 1) {
      ripple.active = false;
      ripple.mesh.visible = false;
      ripple.material.opacity = 0;
      continue;
    }

    const eased = 1 - Math.pow(1 - progress, 3);
    const currentScale = THREE.MathUtils.lerp(ripple.startScale, ripple.endScale, eased);
    ripple.mesh.scale.setScalar(currentScale);

    const fadeOut = Math.pow(1 - progress, 2.1);
    ripple.material.opacity = ripple.maxOpacity * fadeOut;
  }

  renderer.render(scene, camera);
}

animate();
