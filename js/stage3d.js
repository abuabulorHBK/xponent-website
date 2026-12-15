import * as THREE from 'three';
import { SITE_CONFIG } from './config.js';
import { getAudioMetrics, getCurrentTrackIndex } from './audio.js';

let stageEnabled = false;
let renderer = null;
let scene = null;
let camera = null;
let rimLight = null;
let targetRimColor = new THREE.Color(SITE_CONFIG.tracks[SITE_CONFIG.featuredTrackIndex].accent);
let artifacts = [];
let vaultUnlocked = false;
let playingTrackIdx = -1;
let isPlaying = false;
let pointerNDC = new THREE.Vector2(0, 0);
let smoothPointer = new THREE.Vector2(0, 0);
let raycaster = null;
let hoveredArtifactIndex = -1;
let onArtifactClickCb = null;
let heroSequenceStartedAt = 0;
let heroArchiveCabinet = null;

const HERO_FLOAT_DURATION = 5000;
const HERO_FEATURE_DURATION = 1100;
const HERO_CABINET_ARRIVAL_DURATION = 650;
const HERO_STORAGE_DURATION = 2200;
const HERO_CABINET_START = HERO_FLOAT_DURATION + HERO_FEATURE_DURATION;
const HERO_STORAGE_START = HERO_CABINET_START + HERO_CABINET_ARRIVAL_DURATION;

const HERO_ARCHIVE_SLOTS = [
  new THREE.Vector3(-0.38, 0.22, 0.18),
  new THREE.Vector3(0, 0.22, 0.18),
  new THREE.Vector3(0.38, 0.22, 0.18),
  new THREE.Vector3(-0.38, -0.22, 0.18),
  new THREE.Vector3(0, -0.22, 0.18),
  new THREE.Vector3(0.38, -0.22, 0.18)
];

// Act 5 Finale 3D Wire Record Crate
let crateRenderer = null;
let crateScene = null;
let crateCamera = null;
let crateGroup = null;
let crateRimLight = null;
let crateVisible = false;
let mainRafId = null;

function shouldUseFallback3D() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  const narrowLowPower =
    window.innerWidth < 768 && (navigator.hardwareConcurrency || 4) <= 4;
  if (narrowLowPower) {
    return true;
  }
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
  } catch (_) {
    return true;
  }
  return false;
}

function createGroovedVinylTexture(coverImage) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const cx = 256;
  const cy = 256;

  // Base dark vinyl
  ctx.fillStyle = '#0e0e10';
  ctx.beginPath();
  ctx.arc(cx, cy, 250, 0, Math.PI * 2);
  ctx.fill();

  // Concentric specular grooves
  for (let r = 92; r < 246; r += 3) {
    ctx.strokeStyle = r % 9 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle sheen wedges
  const grad = ctx.createRadialGradient(cx - 60, cy - 60, 20, cx, cy, 240);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.01)');
  grad.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Center label
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.clip();
  if (coverImage) {
    ctx.drawImage(coverImage, cx - 82, cy - 82, 164, 164);
  } else {
    ctx.fillStyle = '#e63946';
    ctx.fillRect(cx - 82, cy - 82, 164, 164);
  }
  ctx.restore();

  // Spindle hole
  ctx.fillStyle = '#080808';
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCassetteLabelTexture(track, coverImage) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 512, 256);

  if (coverImage) {
    ctx.globalAlpha = 0.88;
    ctx.drawImage(coverImage, 0, -40, 512, 336);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = 'rgba(10, 10, 12, 0.72)';
  ctx.fillRect(0, 0, 512, 74);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Oswald, sans-serif';
  ctx.fillText(track.title.slice(0, 26), 24, 44);

  ctx.fillStyle = track.accent || '#ffffff';
  ctx.fillRect(0, 74, 512, 6);

  // Tape window cutout look
  ctx.fillStyle = '#09090b';
  ctx.fillRect(96, 112, 320, 88);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(96, 112, 320, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArtifactMesh(track, textureLoader) {
  const group = new THREE.Group();
  group.userData.trackIndex = track.index;
  group.userData.artifactType = track.artifactType;

  const coverMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.08
  });

  const spineMat = new THREE.MeshStandardMaterial({
    color: 0x161618,
    roughness: 0.55,
    metalness: 0.15
  });

  let discGroup = null;
  let reels = [];

  const applyLoadedCover = (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    coverMat.map = tex;
    coverMat.needsUpdate = true;

    if (track.artifactType === 'vinyl' && discGroup) {
      const vinylTex = createGroovedVinylTexture(tex.image);
      discGroup.children[0].material.map = vinylTex;
      discGroup.children[0].material.needsUpdate = true;
    } else if (track.artifactType === 'cassette' && group.userData.labelMesh) {
      const casTex = createCassetteLabelTexture(track, tex.image);
      group.userData.labelMesh.material.map = casTex;
      group.userData.labelMesh.material.needsUpdate = true;
    }
  };

  textureLoader.load(track.cover, applyLoadedCover);

  if (track.artifactType === 'vinyl') {
    // 12" Matte Sleeve
    const sleeveGeo = new THREE.BoxGeometry(1.56, 1.56, 0.06);
    const sleeveMesh = new THREE.Mesh(sleeveGeo, [
      spineMat,
      spineMat,
      spineMat,
      spineMat,
      coverMat,
      spineMat
    ]);
    group.add(sleeveMesh);

    // Grooved Vinyl Disc
    discGroup = new THREE.Group();
    const discGeo = new THREE.CylinderGeometry(0.73, 0.73, 0.018, 48);
    const discMat = new THREE.MeshPhysicalMaterial({
      color: 0x141416,
      map: createGroovedVinylTexture(null),
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.75,
      clearcoatRoughness: 0.22
    });
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.rotation.x = Math.PI / 2;
    discGroup.add(discMesh);
    discGroup.position.set(0.42, 0, -0.025);
    group.add(discGroup);
  } else if (track.artifactType === 'jewelcase') {
    // Glossy Clearcoat CD Jewel Case
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x101012,
      roughness: 0.35,
      metalness: 0.25
    });
    const bookletGeo = new THREE.BoxGeometry(1.38, 1.24, 0.05);
    const bookletMesh = new THREE.Mesh(bookletGeo, [
      trayMat,
      trayMat,
      trayMat,
      trayMat,
      coverMat,
      trayMat
    ]);
    bookletMesh.position.x = 0.05;
    group.add(bookletMesh);

    const spineGeo = new THREE.BoxGeometry(0.14, 1.28, 0.12);
    const spineBar = new THREE.Mesh(spineGeo, trayMat);
    spineBar.position.x = -0.68;
    group.add(spineBar);

    const shellGeo = new THREE.BoxGeometry(1.52, 1.28, 0.13);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f7fb,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    group.add(shellMesh);

    // Subtle CD edge peek on right
    const cdGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.015, 40);
    const cdMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9e4f5,
      metalness: 0.9,
      roughness: 0.14,
      iridescence: 1.0
    });
    const cdMesh = new THREE.Mesh(cdGeo, cdMat);
    cdMesh.rotation.x = Math.PI / 2;
    cdMesh.position.set(0.24, 0, -0.02);
    group.add(cdMesh);
    discGroup = cdMesh;
  } else {
    // Metallic Chrome Cassette Shell
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xc8ccd4,
      metalness: 0.85,
      roughness: 0.25
    });
    const bodyGeo = new THREE.BoxGeometry(1.52, 0.96, 0.2);
    const bodyMesh = new THREE.Mesh(bodyGeo, shellMat);
    group.add(bodyMesh);

    const lipGeo = new THREE.BoxGeometry(1.16, 0.22, 0.24);
    const lipMesh = new THREE.Mesh(lipGeo, spineMat);
    lipMesh.position.set(0, -0.37, 0);
    group.add(lipMesh);

    const labelGeo = new THREE.PlaneGeometry(1.36, 0.68);
    const labelMat = new THREE.MeshStandardMaterial({
      map: createCassetteLabelTexture(track, null),
      roughness: 0.4,
      metalness: 0.2
    });
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(0, 0.06, 0.104);
    group.add(labelMesh);
    group.userData.labelMesh = labelMesh;

    const reelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12);
    const reelMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f5,
      roughness: 0.3,
      metalness: 0.4
    });
    [-0.36, 0.36].forEach((rx) => {
      const reel = new THREE.Mesh(reelGeo, reelMat);
      reel.rotation.x = Math.PI / 2;
      reel.position.set(rx, 0.02, 0.02);
      group.add(reel);
      reels.push(reel);
    });
  }

  return {
    track,
    group,
    discGroup,
    reels,
    currentPos: new THREE.Vector3(),
    currentRot: new THREE.Euler(),
    currentScale: 1,
    initialized: false
  };
}

function getWorldAtScreenPoint(screenX, screenY, zPlane = 0) {
  const ndcX = (screenX / window.innerWidth) * 2 - 1;
  const ndcY = -(screenY / window.innerHeight) * 2 + 1;
  const vec = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera);
  const dir = vec.sub(camera.position).normalize();
  const distance = (zPlane - camera.position.z) / dir.z;
  return camera.position.clone().add(dir.multiplyScalar(distance));
}

function getVisibleWorldHeight(zPlane = 0) {
  const dist = Math.abs(camera.position.z - zPlane);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  return 2 * Math.tan(vFov / 2) * dist;
}

function createHeroArchiveCabinet() {
  const cabinet = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x29211d,
    roughness: 0.72,
    metalness: 0.12
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x9b8064,
    roughness: 0.42,
    metalness: 0.42
  });

  const addPanel = (width, height, depth, x, y, z, material) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    panel.position.set(x, y, z);
    cabinet.add(panel);
  };

  addPanel(1.3, 0.88, 0.06, 0, 0, -0.22, bodyMat);
  addPanel(0.07, 0.96, 0.5, -0.615, 0, 0, bodyMat);
  addPanel(0.07, 0.96, 0.5, 0.615, 0, 0, bodyMat);
  addPanel(1.3, 0.07, 0.5, 0, 0.445, 0, bodyMat);
  addPanel(1.3, 0.07, 0.5, 0, -0.445, 0, bodyMat);
  addPanel(1.16, 0.035, 0.42, 0, 0, 0.02, trimMat);
  addPanel(1.18, 0.025, 0.045, 0, 0.39, 0.24, trimMat);
  addPanel(1.18, 0.025, 0.045, 0, -0.39, 0.24, trimMat);

  return cabinet;
}

function initCrateScene(textureLoader) {
  const crateCanvas = document.getElementById('crateCanvas');
  if (!crateCanvas) return;

  try {
    crateRenderer = new THREE.WebGLRenderer({
      canvas: crateCanvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (_) {
    return;
  }

  crateRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth <= 768 ? 1.5 : 2));
  crateRenderer.setSize(crateCanvas.clientWidth || 640, crateCanvas.clientHeight || 440, false);

  crateCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    crateVisible = false;
  });

  crateScene = new THREE.Scene();
  crateCamera = new THREE.PerspectiveCamera(
    36,
    (crateCanvas.clientWidth || 640) / (crateCanvas.clientHeight || 440),
    0.1,
    50
  );
  crateCamera.position.set(0, 1.35, 5.4);
  crateCamera.lookAt(0, 0.15, 0);

  crateScene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(3, 5, 4);
  crateScene.add(key);

  crateRimLight = new THREE.PointLight(new THREE.Color(SITE_CONFIG.tracks[0].accent), 2.4, 15);
  crateRimLight.position.set(-2.5, 1.8, 3.2);
  crateScene.add(crateRimLight);

  crateGroup = new THREE.Group();
  crateScene.add(crateGroup);

  // Stylized metallic wire record crate
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4dc,
    metalness: 0.92,
    roughness: 0.18
  });

  const crateW = 2.4;
  const crateH = 1.1;
  const crateD = 2.2;
  const rodRadius = 0.028;

  const addBar = (len, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const geo = new THREE.CylinderGeometry(rodRadius, rodRadius, len, 10);
    const bar = new THREE.Mesh(geo, wireMat);
    bar.position.set(x, y, z);
    bar.rotation.set(rx, ry, rz);
    crateGroup.add(bar);
  };

  // Vertical corner posts
  [-crateW / 2, crateW / 2].forEach((x) => {
    [-crateD / 2, crateD / 2].forEach((z) => {
      addBar(crateH, x, 0, z);
    });
  });

  // Horizontal perimeter rails (bottom, mid, top)
  [-crateH / 2, 0, crateH / 2].forEach((y) => {
    [-crateD / 2, crateD / 2].forEach((z) => {
      addBar(crateW, 0, y, z, 0, 0, Math.PI / 2);
    });
    [-crateW / 2, crateW / 2].forEach((x) => {
      addBar(crateD, x, y, 0, Math.PI / 2, 0, 0);
    });
  });

  // Base floor rails
  for (let i = -2; i <= 2; i++) {
    addBar(crateD, (i * crateW) / 5, -crateH / 2, 0, Math.PI / 2, 0, 0);
  }

  // Stack XPONENT physical artifacts inside crate
  SITE_CONFIG.tracks.forEach((track, i) => {
    const item = createArtifactMesh(track, textureLoader);
    item.group.scale.setScalar(0.95);
    const zOffset = -0.78 + i * 0.25;
    item.group.position.set((i % 2 === 0 ? -1 : 1) * 0.04, 0.35 + (i === 0 ? 0.14 : 0), zOffset);
    item.group.rotation.set(-0.22 + (i % 3) * 0.04, (i - 3) * 0.04, 0);
    if (item.discGroup && track.artifactType === 'vinyl') {
      item.discGroup.position.set(0.28, 0.22, -0.02);
    }
    crateGroup.add(item.group);
  });

  crateVisible = true;
}

function observeCrateScene(textureLoader) {
  const crateCanvas = document.getElementById('crateCanvas');
  if (!crateCanvas) return;

  if (!('IntersectionObserver' in window)) {
    initCrateScene(textureLoader);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      initCrateScene(textureLoader);
    },
    { rootMargin: '400px 0px', threshold: 0 }
  );
  observer.observe(crateCanvas);
}

function updateCrateSize() {
  if (!crateRenderer || !crateCamera) return;
  const canvas = crateRenderer.domElement;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  crateRenderer.setSize(w, h, false);
  crateCamera.aspect = w / h;
  crateCamera.updateProjectionMatrix();
}

function animate(now) {
  mainRafId = requestAnimationFrame(animate);
  if (document.hidden) return;

  const t = now * 0.001;
  smoothPointer.lerp(pointerNDC, 0.08);
  rimLight.color.lerp(targetRimColor, 0.06);

  const metrics = getAudioMetrics();
  const activeIdx = getCurrentTrackIndex();
  const scrollY = window.scrollY;
  const vh = window.innerHeight || 900;

  const heroEl = document.getElementById('home');
  const musicEl = document.getElementById('music');
  const curtainEl = document.getElementById('curtainAct');

  const heroRect = heroEl ? heroEl.getBoundingClientRect() : null;
  const musicRect = musicEl ? musicEl.getBoundingClientRect() : null;
  const curtainRect = curtainEl ? curtainEl.getBoundingClientRect() : null;

  const inAct1 = heroRect ? heroRect.top >= 0 && heroRect.bottom > 0 : scrollY <= 0;
  const curtainCovering = curtainRect ? curtainRect.top <= 0 && curtainRect.bottom >= vh : false;
  const heroSequenceElapsed = heroSequenceStartedAt
    ? Math.max(0, now - heroSequenceStartedAt)
    : 0;

  // Compute orbit anchor targets for Act 1
  const orbitAngles = [0, 1.05, 2.1, 3.15, 4.2, 5.25];
  const worldH = getVisibleWorldHeight(0);
  const worldW = worldH * camera.aspect;
  const isPortrait = camera.aspect < 0.75;
  const isNarrowPortrait = window.innerHeight > window.innerWidth;
  const isMobile = window.innerWidth <= 768;
  const radiusX = isPortrait ? Math.min(worldW * 0.36, 2.2) : Math.min(worldW * 0.34, 4.4);
  const radiusY = isPortrait ? Math.min(worldH * 0.25, 2.65) : Math.min(worldH * 0.28, 2.35);
  const cabinetScale = isNarrowPortrait ? 0.25 : isMobile ? 0.55 : 0.62;
  const cabinetX = worldW * (isNarrowPortrait ? 0.22 : 0.34);
  const cabinetY = isNarrowPortrait ? -worldH * 0.13 : -worldH * 0.225;
  const cabinetProgress = THREE.MathUtils.clamp(
    (heroSequenceElapsed - HERO_CABINET_START) / HERO_CABINET_ARRIVAL_DURATION,
    0,
    1
  );

  if (heroArchiveCabinet) {
    heroArchiveCabinet.visible = inAct1 && heroSequenceElapsed >= HERO_CABINET_START;
    heroArchiveCabinet.position.set(cabinetX, cabinetY, 0.2);
    heroArchiveCabinet.rotation.y = -0.08;
    heroArchiveCabinet.scale.setScalar(cabinetScale * cabinetProgress);
  }

  const dockElements = new Map();
  document.querySelectorAll('[data-specimen-dock]').forEach((el) => {
    const idx = parseInt(el.getAttribute('data-specimen-dock'), 10);
    dockElements.set(idx, el);
  });

  artifacts.forEach((art) => {
    const idx = art.track.index;
    const lockedVault = art.track.isVault && !vaultUnlocked;
    if (lockedVault) {
      art.group.visible = false;
      return;
    }

    let targetPos = new THREE.Vector3(0, -20, -4);
    let targetRot = new THREE.Euler(0, 0, 0);
    let targetScale = isMobile ? 0.72 : 1.0;
    let visible = !curtainCovering;

    if (inAct1 && !art.track.isVault) {
      // Let the catalogue orbit before featuring the latest release.
      const baseAngle = orbitAngles[idx % orbitAngles.length] + t * 0.14;
      const rx = idx === 0 ? 0 : Math.cos(baseAngle) * radiusX;
      const ry = idx === 0 ? 0.18 + Math.sin(t * 0.9) * 0.1 : Math.sin(baseAngle) * radiusY;
      const rz = idx === 0 ? 0.65 : Math.sin(baseAngle * 1.3) * 0.75 - 0.3;
      const orbitPosition = new THREE.Vector3(rx, ry, rz);
      targetPos.copy(orbitPosition);
      targetRot.set(
        Math.sin(t * 0.6 + idx) * 0.18 + smoothPointer.y * 0.25,
        Math.cos(t * 0.5 + idx) * 0.28 + smoothPointer.x * 0.35,
        Math.sin(t * 0.35 + idx) * 0.08
      );
      targetScale = idx === 0
        ? (isPortrait ? 0.78 : isMobile ? 0.92 : 1.24)
        : (isPortrait ? 0.48 : isMobile ? 0.62 : 0.88);
      if (hoveredArtifactIndex === idx) targetScale *= 1.09;

      if (heroSequenceElapsed >= HERO_FLOAT_DURATION && heroSequenceElapsed < HERO_STORAGE_START) {
        if (idx === SITE_CONFIG.featuredTrackIndex) {
          const featureProgress = THREE.MathUtils.clamp(
            (heroSequenceElapsed - HERO_FLOAT_DURATION) / HERO_FEATURE_DURATION,
            0,
            1
          );
          const easedFeatureProgress = featureProgress * featureProgress * (3 - 2 * featureProgress);
          targetPos.lerpVectors(orbitPosition, new THREE.Vector3(0, 0.12, 1.2), easedFeatureProgress);
          targetRot.set(0.08, -0.2 * easedFeatureProgress, 0);
          targetScale = THREE.MathUtils.lerp(targetScale, 1.45, easedFeatureProgress);
        }
      } else if (heroSequenceElapsed >= HERO_STORAGE_START) {
        const slot = HERO_ARCHIVE_SLOTS[idx];
        if (slot) {
          const slotPosition = new THREE.Vector3(
            cabinetX + slot.x * cabinetScale,
            cabinetY + slot.y * cabinetScale,
            0.2 + slot.z * cabinetScale
          );
          const storageProgress = THREE.MathUtils.clamp(
            (heroSequenceElapsed - HERO_STORAGE_START) / HERO_STORAGE_DURATION,
            0,
            1
          );
          const easedStorageProgress = storageProgress * storageProgress * (3 - 2 * storageProgress);
          targetPos.lerpVectors(orbitPosition, slotPosition, easedStorageProgress);
          targetRot.x *= 1 - easedStorageProgress;
          targetRot.y *= 1 - easedStorageProgress;
          targetRot.z *= 1 - easedStorageProgress;
          targetScale = THREE.MathUtils.lerp(targetScale, 0.14 * cabinetScale, easedStorageProgress);
        } else {
          visible = false;
        }
      }
    } else if (musicRect && musicRect.bottom > -120 && !curtainCovering) {
      // Act 3: World-space docking into [data-specimen-dock="N"]
      const dockEl = dockElements.get(idx);
      if (dockEl) {
        const rect = dockEl.getBoundingClientRect();
        const inViewport = rect.bottom > -80 && rect.top < vh + 80 && rect.width > 0;
        if (inViewport) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          targetPos = getWorldAtScreenPoint(cx, cy, 0);
          const worldScale = (rect.height / vh) * worldH * 0.52;
          targetScale = THREE.MathUtils.clamp(worldScale, 0.55, 1.35);
          targetRot.set(
            0.12 + smoothPointer.y * 0.18 + Math.sin(t * 0.7 + idx) * 0.05,
            -0.25 + smoothPointer.x * 0.28 + Math.cos(t * 0.55 + idx) * 0.08,
            0.03
          );
        } else {
          visible = false;
          targetPos.set(0, rect.top < 0 ? worldH : -worldH, -2);
        }
      } else {
        visible = false;
      }
    } else {
      visible = false;
    }

    // Audio-reactive pulse & spin for the currently playing track
    const isTrackPlaying = isPlaying && playingTrackIdx === idx;
    if (isTrackPlaying) {
      const bassBoost = 1 + metrics.bass * 0.07;
      targetScale *= bassBoost;
      if (art.discGroup && art.track.artifactType === 'vinyl') {
        art.discGroup.position.x = THREE.MathUtils.lerp(art.discGroup.position.x, 0.74, 0.1);
        art.discGroup.rotation.z -= 0.035 + metrics.average * 0.03;
      } else if (art.discGroup && art.track.artifactType === 'jewelcase') {
        art.discGroup.rotation.z -= 0.03;
      } else if (art.reels.length) {
        art.reels.forEach((r) => {
          r.rotation.y += 0.06;
        });
      }
    } else if (art.discGroup && art.track.artifactType === 'vinyl') {
      art.discGroup.position.x = THREE.MathUtils.lerp(art.discGroup.position.x, 0.42, 0.08);
    }

    art.group.visible = visible;
    if (!art.initialized) {
      art.currentPos.copy(targetPos);
      art.currentRot.copy(targetRot);
      art.currentScale = targetScale;
      art.initialized = true;
    } else {
      const isStoringArtwork = inAct1 && heroSequenceElapsed >= HERO_STORAGE_START;
      const lerpAmt = isStoringArtwork ? 0.12 : inAct1 ? 0.08 : 0.22;
      art.currentPos.lerp(targetPos, lerpAmt);
      art.currentRot.x = THREE.MathUtils.lerp(art.currentRot.x, targetRot.x, lerpAmt);
      art.currentRot.y = THREE.MathUtils.lerp(art.currentRot.y, targetRot.y, lerpAmt);
      art.currentRot.z = THREE.MathUtils.lerp(art.currentRot.z, targetRot.z, lerpAmt);
      art.currentScale = THREE.MathUtils.lerp(art.currentScale, targetScale, lerpAmt);
    }

    art.group.position.copy(art.currentPos);
    art.group.rotation.copy(art.currentRot);
    art.group.scale.setScalar(art.currentScale);
  });

  const hasVisibleArtifacts = artifacts.some((art) => art.group.visible);
  if (!curtainCovering && hasVisibleArtifacts) {
    renderer.render(scene, camera);
  } else if (!curtainCovering) {
    renderer.clear();
  }

  // Render Act 5 Finale 3D Wire Record Crate when visible
  if (crateRenderer && crateVisible && crateGroup) {
    crateRimLight.color.lerp(targetRimColor, 0.06);
    crateGroup.rotation.y = Math.sin(t * 0.45) * 0.28 + smoothPointer.x * 0.45;
    crateGroup.rotation.x = 0.08 + smoothPointer.y * 0.16;
    crateRenderer.render(crateScene, crateCamera);
  }
}

export function setStageTrackTheme(accentHex) {
  if (!accentHex) return;
  targetRimColor = new THREE.Color(accentHex);
}

export function setStagePlayback(playing, trackIdx) {
  isPlaying = Boolean(playing);
  playingTrackIdx = trackIdx;
}

export function setStageVaultUnlocked(unlocked) {
  vaultUnlocked = Boolean(unlocked);
}

export function initStage3D({ onArtifactClick } = {}) {
  onArtifactClickCb = onArtifactClick || null;
  const canvas = document.getElementById('webglStage');

  if (shouldUseFallback3D() || !canvas) {
    document.body.classList.add('fallback-3d');
    if (canvas) canvas.hidden = true;
    const crateCanvas = document.getElementById('crateCanvas');
    if (crateCanvas) crateCanvas.hidden = true;
    return { fallback: true };
  }

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (_) {
    document.body.classList.add('fallback-3d');
    canvas.hidden = true;
    return { fallback: true };
  }

  stageEnabled = true;
  const getDprCap = () => Math.min(window.devicePixelRatio || 1, window.innerWidth <= 768 ? 1.5 : 2);
  renderer.setPixelRatio(getDprCap());
  renderer.setSize(window.innerWidth, window.innerHeight);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stageEnabled = false;
    if (mainRafId) {
      cancelAnimationFrame(mainRafId);
      mainRafId = null;
    }
    document.body.classList.add('fallback-3d');
    canvas.hidden = true;
  });

  canvas.addEventListener('webglcontextrestored', () => {
    document.body.classList.remove('fallback-3d');
    canvas.hidden = false;
    stageEnabled = true;
    if (!mainRafId) mainRafId = requestAnimationFrame(animate);
  });

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 8.2);

  scene.add(new THREE.AmbientLight(0xffffff, 1.05));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
  keyLight.position.set(4, 6, 7);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdbe4ff, 0.55);
  fillLight.position.set(-5, -3, 4);
  scene.add(fillLight);

  rimLight = new THREE.PointLight(targetRimColor, 2.8, 26);
  rimLight.position.set(-3, 2, 4.5);
  scene.add(rimLight);

  const textureLoader = new THREE.TextureLoader();
  artifacts = SITE_CONFIG.tracks.map((track) => {
    const art = createArtifactMesh(track, textureLoader);
    scene.add(art.group);
    return art;
  });
  heroArchiveCabinet = createHeroArchiveCabinet();
  heroArchiveCabinet.visible = false;
  scene.add(heroArchiveCabinet);

  observeCrateScene(textureLoader);
  raycaster = new THREE.Raycaster();

  const heroSection = document.getElementById('home');

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;

    if (!heroSection || !raycaster) return;
    const rect = heroSection.getBoundingClientRect();
    if (rect.bottom > window.innerHeight * 0.35 && e.clientY > 60 && e.clientY < window.innerHeight - 75) {
      raycaster.setFromCamera(pointerNDC, camera);
      const visibleGroups = artifacts.filter((a) => a.group.visible).map((a) => a.group);
      const hits = raycaster.intersectObjects(visibleGroups, true);
      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj && obj.userData.trackIndex === undefined) obj = obj.parent;
        hoveredArtifactIndex = obj ? obj.userData.trackIndex : -1;
        heroSection.style.cursor = hoveredArtifactIndex >= 0 ? 'pointer' : '';
      } else {
        hoveredArtifactIndex = -1;
        heroSection.style.cursor = '';
      }
    } else {
      hoveredArtifactIndex = -1;
    }
  });

  heroSection?.addEventListener('click', (e) => {
    if (!stageEnabled || !raycaster) return;
    if (e.target.closest('a, button')) return;
    const ndc = new THREE.Vector2(
      (e.clientX / window.innerWidth) * 2 - 1,
      -(e.clientY / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const visibleGroups = artifacts.filter((a) => a.group.visible).map((a) => a.group);
    const hits = raycaster.intersectObjects(visibleGroups, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && obj.userData.trackIndex === undefined) obj = obj.parent;
      if (obj && typeof obj.userData.trackIndex === 'number' && onArtifactClickCb) {
        onArtifactClickCb(obj.userData.trackIndex);
      }
    }
  });

  const handleResize = () => {
    if (!renderer || !camera) return;
    const width = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    renderer.setPixelRatio(getDprCap());
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (crateRenderer) {
      crateRenderer.setPixelRatio(getDprCap());
      updateCrateSize();
    }
  };

  window.addEventListener('resize', handleResize);
  window.visualViewport?.addEventListener('resize', handleResize);

  heroSequenceStartedAt = performance.now();
  mainRafId = requestAnimationFrame(animate);
  return { fallback: false };
}
