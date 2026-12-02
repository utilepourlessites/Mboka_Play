import * as THREE from 'three';
import { CourtyardKit, animatePerson, disposeKit, SKIN_TONES, WAX_COLORS } from './CourtyardKit.js';

const ENV_PALETTES = {
  traditional: {
    sky: 0x74c0fc,
    fog: 0xe6b98a,
    ground: 0xc26935,
    sun: 0xfff3d6,
    houseWalls: [0xd98a55, 0xe8c79b, 0xb85830, 0xd4a373],
    roofs: [0x6b4f3a, 0x7f5539, 0x5c4033],
    chalk: '#fff8ec',
  },
  sand: {
    sky: 0x80d0ff,
    fog: 0xebd9b7,
    ground: 0xd4b986,
    sun: 0xfff8e2,
    houseWalls: [0xc96a4b, 0xead8b8, 0xb85d43, 0xd9c29c],
    roofs: [0x137a63, 0x475569, 0x0f766e],
    chalk: '#4a3114',
  },
  sunset: {
    sky: 0x6b2d5c,
    fog: 0xd97736,
    ground: 0xb35a2d,
    sun: 0xffb36b,
    houseWalls: [0xc96f45, 0xdf9a64, 0x9c4631, 0xd48c5c],
    roofs: [0x4a2c2a, 0x5e342e, 0x3b2322],
    chalk: '#fff3d6',
  },
  modern: {
    sky: 0x93c5fd,
    fog: 0xdbeafe,
    ground: 0xbac4ce,
    sun: 0xffffff,
    houseWalls: [0xf1f5f9, 0xfde68a, 0xbae6fd, 0xfecdd3],
    roofs: [0x334155, 0x1e293b, 0x475569],
    chalk: '#1e293b',
  },
};

function makeNumberTexture(text, color = '#fff9f0', bg = 'transparent') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);
  }
  ctx.fillStyle = color;
  ctx.font = '900 58px "Fredoka", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeText(text, 64, 66);
  ctx.fillText(text, 64, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * ThreeBoardRenderer — Véritable scène 3D WebGL (Three.js) de cour africaine :
 * sol en terre rouge/sable, maisons autour de la cour, palmiers, spectateurs 3D animés,
 * plateau exact intégré au sol, personnage 3D articulé et caillou avec ombres portées.
 */
export class ThreeBoardRenderer {
  constructor(canvasEl, stageEl, quality = 'high') {
    this.canvas = canvasEl;
    this.stage = stageEl;
    this.quality = quality;
    this.is3D = true;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 90);
    this.renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    if ('outputColorSpace' in this.renderer) this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.boardGroup = new THREE.Group();
    this.envGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.spectatorsGroup = new THREE.Group();
    this.particlesGroup = new THREE.Group();

    this.scene.add(this.envGroup, this.boardGroup, this.dynamicGroup, this.spectatorsGroup, this.particlesGroup);

    this.cellMeshes = new Map();
    this.markMeshes = new Map();
    this.spectators = [];
    this.particles = [];
    this.staticDirty = true;
    this.lastEnv = null;
    this.lastBoardKey = null;
    this.lastBounds = { cx: 0, cy: 0, w: 4, h: 4 };

    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.cheerTimer = 0;
    this.disappointTimer = 0;
    this.errorFlashCellId = null;
    this.errorFlashTimer = 0;

    this._initLights();
    this._initDynamicActors();
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfff5e0, 0x8b5a2b, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 1.35);
    this.sunLight.position.set(6, 12, 7);
    this.sunLight.castShadow = this.quality !== 'low';
    this.sunLight.shadow.mapSize.set(this.quality === 'high' ? 1024 : 512, this.quality === 'high' ? 1024 : 512);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 35;
    const d = 9;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
  }

  _initDynamicActors() {
    // 3D Stone / Pebble + subtle ground contact halo
    const stoneGeo = new THREE.DodecahedronGeometry(0.11, 1);
    stoneGeo.scale(1.15, 0.52, 0.95);
    this.stoneMat = new THREE.MeshStandardMaterial({ color: 0xdcd0be, roughness: 0.72, metalness: 0.08 });
    this.stoneMesh = new THREE.Mesh(stoneGeo, this.stoneMat);
    this.stoneMesh.castShadow = true;
    this.stoneMesh.position.set(0, 0.06, 0);
    this.dynamicGroup.add(this.stoneMesh);

    const stoneHaloGeo = new THREE.RingGeometry(0.11, 0.16, 20);
    stoneHaloGeo.rotateX(-Math.PI / 2);
    this.stoneHalo = new THREE.Mesh(
      stoneHaloGeo,
      new THREE.MeshBasicMaterial({ color: 0xfbde4a, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    this.stoneHalo.position.set(0, 0.022, 0);
    this.dynamicGroup.add(this.stoneHalo);

    // 3D Parabolic Trajectory Arc Dots (shown while charging throw)
    this.arcDots = [];
    const arcDotGeo = new THREE.SphereGeometry(0.032, 8, 8);
    this.arcDotMat = new THREE.MeshBasicMaterial({ color: 0xfbde4a, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 7; i++) {
      const dot = new THREE.Mesh(arcDotGeo, this.arcDotMat);
      dot.visible = false;
      this.dynamicGroup.add(dot);
      this.arcDots.push(dot);
    }

    // 3D Aim Arrow
    this.aimGroup = new THREE.Group();
    const shaftGeo = new THREE.BoxGeometry(0.05, 0.015, 0.75);
    shaftGeo.translate(0, 0, 0.375);
    this.aimMat = new THREE.MeshBasicMaterial({ color: 0x009543, transparent: true, opacity: 0.9 });
    this.aimShaft = new THREE.Mesh(shaftGeo, this.aimMat);
    const headGeo = new THREE.ConeGeometry(0.11, 0.22, 6);
    headGeo.rotateX(Math.PI / 2);
    this.aimHead = new THREE.Mesh(headGeo, this.aimMat);
    this.aimHead.position.set(0, 0, 0.8);
    this.aimGroup.add(this.aimShaft, this.aimHead);
    this.aimGroup.position.y = 0.05;
    this.dynamicGroup.add(this.aimGroup);

    // Coach target ring
    const ringGeo = new THREE.RingGeometry(0.16, 0.23, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.coachRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0x009543, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    this.coachRing.position.y = 0.03;
    this.coachRing.visible = false;
    this.dynamicGroup.add(this.coachRing);

    // Landing prediction ring when charging power (0-200%)
    const landGeo = new THREE.RingGeometry(0.1, 0.16, 20);
    landGeo.rotateX(-Math.PI / 2);
    this.landingMat = new THREE.MeshBasicMaterial({ color: 0xfbde4a, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    this.landingRing = new THREE.Mesh(landGeo, this.landingMat);
    this.landingRing.position.y = 0.035;
    this.landingRing.visible = false;
    this.dynamicGroup.add(this.landingRing);

    // 3D Articulated Character
    this.avatarGroup = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x6b3a22, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x160f0b, roughness: 0.9 });
    this.jerseyMat = new THREE.MeshStandardMaterial({ color: 0x1d64d8, roughness: 0.6 });
    this.bottomMat = new THREE.MeshStandardMaterial({ color: 0x137a63, roughness: 0.65 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55 });
    this.shoeMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });

    // Torso
    this.torso = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.32, 10), this.jerseyMat);
    this.torso.position.y = 0.54;
    this.torso.castShadow = true;
    this.avatarGroup.add(this.torso);

    // School collar ring
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 12), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.69;
    this.avatarGroup.add(collar);

    // Shorts / Skirt
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.16, 10), this.bottomMat);
    shorts.position.y = 0.34;
    shorts.castShadow = true;
    this.avatarGroup.add(shorts);

    // Head + Eyes + Hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), skinMat);
    head.position.y = 0.84;
    head.castShadow = true;
    this.avatarGroup.add(head);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x160f0b });
    const eyeGeo = new THREE.SphereGeometry(0.018, 6, 6);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.048, 0.85, 0.13);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.048, 0.85, 0.13);
    this.avatarGroup.add(eyeL, eyeR);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hair.position.set(0, 0.87, -0.015);
    this.avatarGroup.add(hair);

    // Coiffure dynamique (Afro / Puffs) synchronisée avec le profil
    this.afroMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 1), hairMat);
    this.afroMesh.position.set(0, 0.9, -0.025);
    this.afroMesh.scale.set(1, 0.85, 1);
    this.afroMesh.visible = false;
    this.puffL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.072, 1), hairMat);
    this.puffL.position.set(-0.12, 0.96, -0.015);
    this.puffR = new THREE.Mesh(new THREE.IcosahedronGeometry(0.072, 1), hairMat);
    this.puffR.position.set(0.12, 0.96, -0.015);
    this.puffL.visible = false;
    this.puffR.visible = false;
    this.avatarGroup.add(this.afroMesh, this.puffL, this.puffR);

    // Legs (pivoted at hip)
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.075, 0.32, 0);
    const lLimb = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.28, 8), skinMat);
    lLimb.position.y = -0.14;
    lLimb.castShadow = true;
    this.leftFoot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.14), this.shoeMat);
    this.leftFoot.position.set(0, -0.29, 0.025);
    this.leftLeg.add(lLimb, this.leftFoot);
    this.avatarGroup.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.075, 0.32, 0);
    const rLimb = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.28, 8), skinMat);
    rLimb.position.y = -0.14;
    rLimb.castShadow = true;
    this.rightFoot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.14), this.shoeMat);
    this.rightFoot.position.set(0, -0.29, 0.025);
    this.rightLeg.add(rLimb, this.rightFoot);
    this.avatarGroup.add(this.rightLeg);

    // Arms
    this.leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.24, 8), skinMat);
    this.leftArm.position.set(-0.18, 0.56, 0);
    this.leftArm.rotation.z = 0.42;
    this.rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.24, 8), skinMat);
    this.rightArm.position.set(0.18, 0.56, 0);
    this.rightArm.rotation.z = -0.42;
    this.avatarGroup.add(this.leftArm, this.rightArm);

    this.dynamicGroup.add(this.avatarGroup);
  }

  invalidateStatic() {
    this.staticDirty = true;
  }

  resize(board) {
    if (!this.stage || !this.canvas) return;
    const rect = this.stage.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(rect.width, rect.height, false);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    board.fitViewport(rect.width, rect.height);
    this._positionCamera(board);
  }

  _positionCamera(board) {
    const b = board.bounds;
    this.lastBounds = b;
    const rad = ((board.rotationDeg || 0) * Math.PI) / 180;
    const swapped = (board.rotationDeg % 180) !== 0;
    const effW = (swapped ? b.h : b.w) + 0.9;
    const effH = (swapped ? b.w : b.h) + 0.9;

    const aspect = Math.max(0.45, this.camera.aspect || 1);
    const vFovRad = (this.camera.fov * Math.PI) / 180;
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    // Distance exacte pour que TOUTES les cases restent visibles en portrait, paysage et écran large
    const distForH = (effH * 0.62) / Math.tan(vFovRad / 2);
    const distForW = (effW * 0.62) / Math.tan(hFovRad / 2);
    const dist = Math.max(5.2, distForH, distForW);

    const elevAngle = aspect < 0.85 ? 0.98 : 0.84; // Un peu plus plongeant en portrait mobile pour tout voir
    const horizFactor = aspect < 0.85 ? 0.56 : 0.7;

    const camX = Math.sin(rad) * dist * horizFactor;
    const camZ = Math.cos(rad) * dist * horizFactor;
    this.camera.position.set(camX, dist * elevAngle, camZ);
    this.camera.lookAt(0, 0, 0);
  }

  /**
   * Raycast précis de l'écran (sx, sy) sur le plan du sol 3D y=0 -> coordonnées plateau (bx, by).
   */
  screenToBoard(sx, sy, board) {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = (sx / rect.width) * 2 - 1;
    const ndcY = -(sy / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return {
        x: hit.x + board.bounds.cx,
        y: hit.z + board.bounds.cy,
      };
    }
    return { x: board.bounds.cx, y: board.bounds.cy };
  }

  _buildEnvironment(envId) {
    while (this.envGroup.children.length) this.envGroup.remove(this.envGroup.children[0]);
    while (this.spectatorsGroup.children.length) this.spectatorsGroup.remove(this.spectatorsGroup.children[0]);
    this.spectators = [];
    if (this.kit) disposeKit(this.kit);
    const kit = new CourtyardKit(this.quality);
    this.kit = kit;

    const pal = ENV_PALETTES[envId] || ENV_PALETTES.traditional;
    this.scene.background = new THREE.Color(pal.sky);
    this.scene.fog = new THREE.Fog(pal.fog, 16, 38);
    this.sunLight.color.setHex(pal.sun);

    // Grand sol de cour africaine (terre battue texturée)
    const groundHex = `#${new THREE.Color(pal.ground).getHexString()}`;
    const ground = kit.mesh(
      new THREE.CircleGeometry(24, 40),
      kit.mat(0xffffff, { roughness: 0.94, map: kit.groundTexture(groundHex) }),
      { cast: false, receive: true }
    );
    ground.rotation.x = -Math.PI / 2;
    this.envGroup.add(ground);

    // Maisons congolaises autour de la cour (loin du plateau pour ne jamais masquer une case)
    const houseSlots = [
      { x: -7.0, z: -6.2, rot: 0.42, w: 3.2, h: 2.1 },
      { x: -2.0, z: -7.8, rot: 0.06, w: 3.5, h: 2.3 },
      { x: 3.4, z: -7.6, rot: -0.12, w: 3.3, h: 2.0 },
      { x: 7.6, z: -5.0, rot: -0.62, w: 3.0, h: 2.2 },
      { x: -8.2, z: -0.4, rot: 1.38, w: 2.9, h: 2.0 },
      { x: 8.2, z: 0.6, rot: -1.42, w: 2.9, h: 2.1 },
    ];
    const shutters = [0x0f766e, 0x1d64d8, 0x009543, 0xdc241f, 0x7c3aed, 0x0f766e];
    houseSlots.forEach((h, i) => {
      const house = kit.house({
        w: h.w,
        h: h.h,
        d: 2.4,
        wall: pal.houseWalls[i % pal.houseWalls.length],
        roof: pal.roofs[i % pal.roofs.length],
        shutter: shutters[i % shutters.length],
        veranda: this.quality !== 'low' && i < 4,
      });
      house.position.set(h.x, 0, h.z);
      house.rotation.y = h.rot;
      this.envGroup.add(house);
    });

    // Palmiers, manguier, pots et linge
    [
      [-5.4, -5.4, 3.4, 0.14],
      [5.8, -5.6, 3.7, -0.12],
      [-6.6, 3.8, 3.2, 0.1],
      [6.6, 4.0, 3.5, -0.14],
    ].forEach(([x, z, hgt, lean]) => {
      const p = kit.palm(hgt, lean);
      p.position.set(x, 0, z);
      p.rotation.y = x;
      this.envGroup.add(p);
    });
    if (this.quality !== 'low') {
      const mango = kit.mangoTree(1.1);
      mango.position.set(0.6, 0, -9.6);
      this.envGroup.add(mango);
      const line = kit.clothesline(2.8);
      line.position.set(-4.6, 0, -4.9);
      line.rotation.y = 0.35;
      this.envGroup.add(line);
      [
        [-3.6, -6.6],
        [1.6, -6.9],
        [5.0, -3.6],
      ].forEach(([x, z], i) => {
        const pot = kit.pottedPlant(i % 2 ? 0xb4532a : 0x9c4631);
        pot.position.set(x, 0, z);
        this.envGroup.add(pot);
      });
    }

    // Enfants & habitants spectateurs (applaudissent et célèbrent selon le moteur)
    const specConfigs = [
      { x: -3.2, z: -4.2, shirt: 0x009543, bottom: 0x1e293b, hair: 'short', phase: 0.2 },
      { x: -1.9, z: -4.5, shirt: 0xfbde4a, bottom: 0x137a63, hair: 'puffs', dress: true, phase: 1.1 },
      { x: 1.8, z: -4.4, shirt: 0xdc241f, bottom: 0x1e293b, hair: 'afro', phase: 2.0 },
      { x: 3.3, z: -4.0, shirt: 0x1d64d8, bottom: 0xfbde4a, hair: 'braids', dress: true, phase: 2.9 },
      { x: -4.4, z: 1.2, shirt: 0xe67628, bottom: 0x7c3aed, hair: 'puffs', dress: true, phase: 3.8 },
      { x: 4.4, z: 1.0, shirt: 0x009543, bottom: 0x3b2416, hair: 'short', phase: 4.6 },
      { x: -5.2, z: -2.8, shirt: WAX_COLORS[4], bottom: WAX_COLORS[0], dress: true, adult: true, headwrap: 0xdc241f, phase: 0.6 },
      { x: 5.3, z: -2.4, shirt: 0xf4e3c3, bottom: 0x1e293b, adult: true, phase: 1.7 },
    ];
    const count = this.quality === 'low' ? 6 : specConfigs.length;
    specConfigs.slice(0, count).forEach((sc, i) => {
      const p = kit.person({
        skin: SKIN_TONES[i % SKIN_TONES.length],
        shirt: sc.shirt,
        bottom: sc.bottom,
        hair: sc.hair,
        dress: sc.dress,
        adult: sc.adult,
        headwrap: sc.headwrap,
      });
      p.group.position.set(sc.x, 0, sc.z);
      p.group.lookAt(0, 0, 0);
      this.spectatorsGroup.add(p.group);
      this.spectators.push({ group: p.group, rig: p.rig, phase: sc.phase, adult: Boolean(sc.adult) });
    });
  }

  _buildBoardMeshes(board, visualCfg) {
    while (this.boardGroup.children.length) this.boardGroup.remove(this.boardGroup.children[0]);
    this.cellMeshes.clear();
    this.markMeshes.clear();

    const pal = ENV_PALETTES[visualCfg.environment] || ENV_PALETTES.traditional;
    const lineColor = visualCfg.environment === 'sand' ? 0x5c401e : new THREE.Color(visualCfg.cellColor || pal.chalk);
    const lineMat = new THREE.MeshBasicMaterial({ color: lineColor });
    const cx0 = board.bounds.cx;
    const cy0 = board.bounds.cy;

    const addZone = (zone, label, fillHex, opacity = 0.22) => {
      const zGroup = new THREE.Group();
      const x = zone.cx - cx0;
      const z = zone.cy - cy0;
      const mesh = new THREE.Mesh(
        zone.shape === 'semicircle'
          ? new THREE.CircleGeometry(zone.radius, 24, 0, Math.PI)
          : new THREE.PlaneGeometry(zone.w, zone.h),
        new THREE.MeshBasicMaterial({ color: fillHex, transparent: true, opacity, side: THREE.DoubleSide })
      );
      mesh.rotation.x = -Math.PI / 2;
      if (zone.shape === 'semicircle') {
        mesh.position.set(zone.arcCx - cx0, 0.015, zone.arcCy - cy0);
      } else {
        mesh.position.set(x, 0.015, z);
      }
      zGroup.add(mesh);

      const lblTex = makeNumberTexture(label, visualCfg.environment === 'sand' ? '#4a3114' : '#fff9f0');
      const lbl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 0.42),
        new THREE.MeshBasicMaterial({ map: lblTex, transparent: true })
      );
      lbl.rotation.x = -Math.PI / 2;
      lbl.position.set(x, 0.025, z);
      zGroup.add(lbl);
      this.boardGroup.add(zGroup);
      this.cellMeshes.set(zone.id, mesh);
    };

    addZone(board.startZone, board.startZone.label, 0x009543, 0.2);
    addZone(board.exitZone, board.exitZone.label, 0xfbde4a, 0.24);

    for (const cell of board.cells) {
      const x = cell.cx - cx0;
      const z = cell.cy - cy0;

      // Fill plane for dynamic highlight
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
      });
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(cell.w - 0.06, cell.h - 0.06), fillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.position.set(x, 0.014, z);
      this.boardGroup.add(fill);
      this.cellMeshes.set(cell.id, fill);

      // Crisp chalk / furrow border bars
      const bw = 0.045;
      const bars = [
        [cell.w, bw, x, z - cell.h / 2],
        [cell.w, bw, x, z + cell.h / 2],
        [bw, cell.h, x - cell.w / 2, z],
        [bw, cell.h, x + cell.w / 2, z],
      ];
      for (const [w, d, bx, bz] of bars) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, d), lineMat);
        bar.position.set(bx, 0.008, bz);
        this.boardGroup.add(bar);
      }

      // Cell number
      const numTex = makeNumberTexture(String(cell.id), visualCfg.environment === 'sand' ? '#4a3114' : '#fff9f0');
      const numPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.46),
        new THREE.MeshBasicMaterial({ map: numTex, transparent: true })
      );
      numPlane.rotation.x = -Math.PI / 2;
      numPlane.position.set(x - 0.22, 0.022, z - 0.22);
      this.boardGroup.add(numPlane);

      // 3D X mark group (hidden until marked)
      const xGroup = new THREE.Group();
      const xMat = new THREE.MeshBasicMaterial({ color: 0xfbde4a });
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.07), xMat);
      bar1.rotation.y = Math.PI / 4;
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.07), xMat);
      bar2.rotation.y = -Math.PI / 4;
      xGroup.add(bar1, bar2);
      xGroup.position.set(x, 0.024, z);
      xGroup.visible = false;
      this.boardGroup.add(xGroup);
      this.markMeshes.set(cell.id, { group: xGroup, mat: xMat });
    }
  }

  addFloat() {
    // Les toasts & scores flottants restent gérés proprement par le HUD React en 3D
  }

  spawnBurst(board, bx, by, color = '#fbde4a', count = 10) {
    const x = bx - board.bounds.cx;
    const z = by - board.bounds.cy;
    const mat = new THREE.MeshBasicMaterial({ color });
    const geo = new THREE.SphereGeometry(0.035, 5, 5);
    for (let i = 0; i < Math.min(count, 14); i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 0.12, z);
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.8;
      this.particlesGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 1.2 + Math.random() * 1.6,
        vz: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }

  triggerShake(intensity = 6, duration = 0.24) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  triggerCheer(duration = 1.6) {
    this.cheerTimer = Math.max(this.cheerTimer, duration);
  }

  flashErrorCell(cellId) {
    this.errorFlashCellId = cellId;
    this.errorFlashTimer = 0.55;
    this.disappointTimer = 1.4;
  }

  updateEffects(dt) {
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    if (this.disappointTimer > 0) this.disappointTimer = Math.max(0, this.disappointTimer - dt);
    if (this.errorFlashTimer > 0) {
      this.errorFlashTimer = Math.max(0, this.errorFlashTimer - dt);
      if (this.errorFlashTimer === 0) this.errorFlashCellId = null;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 5.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.02, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      if (p.life <= 0) {
        this.particlesGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  render(engine, visualCfg, aimState) {
    const board = engine.board;
    const boardKey = `${board.type}_${board.getCellCount()}_${visualCfg.cellColor}_${visualCfg.environment}_${board.rotationDeg}`;

    if (this.lastEnv !== visualCfg.environment) {
      this.lastEnv = visualCfg.environment;
      this._buildEnvironment(visualCfg.environment);
    }
    if (this.staticDirty || this.lastBoardKey !== boardKey) {
      this.staticDirty = false;
      this.lastBoardKey = boardKey;
      this._buildBoardMeshes(board, visualCfg);
      this._positionCamera(board);
    }

    const nowSec = performance.now() / 1000;
    const player = engine.getActivePlayer();
    const cx0 = board.bounds.cx;
    const cy0 = board.bounds.cy;

    // Update cell highlights & X marks
    const nextHopInfo = engine.phase === 'HOP' && player ? engine.getExpectedNextHopInfo(player) : null;
    const nextHopCells = nextHopInfo ? nextHopInfo.cells : [];

    for (const cell of board.cells) {
      const mesh = this.cellMeshes.get(cell.id);
      const st = engine.cellStateMap.get(cell.id);
      if (mesh) {
        if (this.errorFlashCellId === cell.id && this.errorFlashTimer > 0) {
          mesh.material.color.setHex(0xdc241f);
          mesh.material.opacity = 0.55;
        } else if (engine.phase === 'THROW' && cell.id === engine.targetThrowCellId && !engine.pebble.moving) {
          mesh.material.color.setHex(0xfbde4a);
          mesh.material.opacity = 0.34 + Math.sin(nowSec * 5.5) * 0.1;
        } else if (engine.phase === 'PICKUP' && cell.id === engine.pebble.cellId) {
          mesh.material.color.setHex(0xfbde4a);
          mesh.material.opacity = 0.45 + Math.sin(nowSec * 7.5) * 0.12;
        } else if (engine.phase === 'HOP' && nextHopCells.includes(cell.id) && !engine.avatar.hopping) {
          mesh.material.color.setHex(0x009543);
          mesh.material.opacity = 0.38 + Math.sin(nowSec * 6.5) * 0.1;
        } else if (engine.phase === 'MARK_X' && st && st.status === 'free') {
          mesh.material.color.setHex(0xfbde4a);
          mesh.material.opacity = 0.28 + Math.sin(nowSec * 5 + cell.id) * 0.08;
        } else {
          mesh.material.color.setHex(0xffffff);
          mesh.material.opacity = 0.06;
        }
      }

      const mark = this.markMeshes.get(cell.id);
      if (mark && st) {
        mark.group.visible = st.status === 'marked';
        if (st.status === 'marked') {
          mark.mat.color.set(st.ownerColor || '#fbde4a');
          const sc = Math.max(0.05, st.animProgress);
          mark.group.scale.set(sc, 1, sc);
        }
      }
    }

    // Update Stone (avec léger rebond en mouvement + halo au sol)
    this.stoneMesh.visible = engine.pebble.status !== 'pickedUp';
    this.stoneHalo.visible = this.stoneMesh.visible && !engine.pebble.moving;
    this.stoneMat.color.set(visualCfg.pebbleColor || '#dcd0be');
    const stoneSpd = Math.hypot(engine.pebble.vx || 0, engine.pebble.vy || 0);
    const stoneBounceY = engine.pebble.moving ? 0.06 + Math.abs(Math.sin(nowSec * 18)) * Math.min(0.18, stoneSpd * 0.025) : 0.06;
    this.stoneMesh.position.set(engine.pebble.x - cx0, stoneBounceY, engine.pebble.y - cy0);
    this.stoneMesh.rotation.y = engine.pebble.rot;
    if (this.stoneHalo.visible) {
      this.stoneHalo.position.set(engine.pebble.x - cx0, 0.022, engine.pebble.y - cy0);
      const hp = 1 + Math.sin(nowSec * 5) * 0.12;
      this.stoneHalo.scale.set(hp, 1, hp);
    }

    // Update Aim Arrow, Parabolic Arc & Coach Guide
    const showAim = (engine.phase === 'THROW' || engine.phase === 'PUSH') && !engine.pebble.moving && !engine.avatar.hopping;
    this.aimGroup.visible = showAim;
    if (showAim) {
      this.aimGroup.position.set(engine.pebble.x - cx0, 0.06, engine.pebble.y - cy0);
      this.aimGroup.rotation.y = Math.PI / 2 - aimState.angleBoard;
      const len = aimState.active ? 0.55 + Math.min(2, aimState.power) * 1.1 : 0.72;
      this.aimGroup.scale.set(1, 1, len);
      const inSweet = aimState.power >= aimState.sweetMin && aimState.power <= aimState.sweetMax;
      const hex = !aimState.active ? 0xfff8ec : inSweet ? 0x009543 : aimState.power < 1.0 ? 0xfbde4a : 0xdc241f;
      this.aimMat.color.setHex(hex);
      this.arcDotMat.color.setHex(hex);
      if (aimState.active && engine.physics && typeof engine.physics.estimateDistance === 'function') {
        const dist = engine.physics.estimateDistance(aimState.power, engine.phase);
        const sx = engine.pebble.x - cx0;
        const sz = engine.pebble.y - cy0;
        const lx = engine.pebble.x + Math.cos(aimState.angleBoard) * dist - cx0;
        const lz = engine.pebble.y + Math.sin(aimState.angleBoard) * dist - cy0;
        this.landingRing.visible = true;
        this.landingRing.position.set(lx, 0.035, lz);
        const lp = 1 + Math.sin(nowSec * 8) * 0.14;
        this.landingRing.scale.set(lp, 1, lp);
        this.landingMat.color.setHex(hex);
        const arcPeak = engine.phase === 'THROW' ? Math.min(0.85, 0.22 + dist * 0.12) : 0.06;
        for (let i = 0; i < this.arcDots.length; i++) {
          const u = (i + 1) / (this.arcDots.length + 1);
          const dot = this.arcDots[i];
          dot.visible = true;
          dot.position.set(sx + (lx - sx) * u, 0.06 + Math.sin(u * Math.PI) * arcPeak, sz + (lz - sz) * u);
        }
      } else {
        this.landingRing.visible = false;
        this.arcDots.forEach((d) => { d.visible = false; });
      }
    } else {
      this.landingRing.visible = false;
      this.arcDots.forEach((d) => { d.visible = false; });
    }

    if (visualCfg.coachGuide && showAim && aimState.source !== 'ai') {
      const ideal = engine.getIdealShotParams();
      if (ideal && ideal.targetPos !== null) {
        const tgt = board.getZoneCenter(ideal.targetPos);
        this.coachRing.visible = true;
        this.coachRing.position.set(tgt.x - cx0, 0.03, tgt.y - cy0);
        const cp = 1 + Math.sin(nowSec * 6) * 0.12;
        this.coachRing.scale.set(cp, 1, cp);
      }
    } else {
      this.coachRing.visible = false;
    }

    // Update 3D Avatar
    const av = engine.avatar;
    if (player) {
      this.jerseyMat.color.set(player.color || '#1d64d8');
      this.bottomMat.color.set(player.outfit === 'school' ? '#137a63' : player.outfit === 'wax' ? '#9d3b12' : '#1e293b');
      this.shoeMat.color.set(player.barefoot ? '#6b3a22' : '#1f2937');
      this.afroMesh.visible = player.hairStyle === 'afro';
      const isPuffs = player.hairStyle === 'puffs' || player.hairStyle === 'braids';
      this.puffL.visible = isPuffs;
      this.puffR.visible = isPuffs;
    }
    const bal = av.balance ?? 1;
    const armTilt = av.onOneFoot && bal < 0.7 ? 0.95 + Math.sin(nowSec * 12) * 0.35 : 0.42;
    this.leftArm.rotation.z = armTilt;
    this.rightArm.rotation.z = -armTilt;
    let hopY = 0;
    if (av.hopping) {
      const airT = Math.max(0, Math.min(1, (av.hopT - 0.12) / 0.76));
      hopY = Math.sin(airT * Math.PI) * 0.52;
    } else if (av.celebrateT > 0) {
      hopY = Math.abs(Math.sin(av.celebrateT * 10)) * 0.25;
    }
    this.avatarGroup.position.set(av.x - cx0, hopY, av.y - cy0);
    this.avatarGroup.rotation.y = Math.atan2(av.dirBx, av.dirBy);

    // 1-foot vs 2-foot leg posture
    if (av.stance === 'twoFeet' && !av.onOneFoot) {
      this.leftLeg.rotation.set(0, 0, -0.28);
      this.rightLeg.rotation.set(0, 0, 0.28);
    } else if (av.onOneFoot) {
      if (av.supportFoot === 'left') {
        this.leftLeg.rotation.set(0, 0, 0);
        this.rightLeg.rotation.set(-0.95, 0, 0);
      } else {
        this.rightLeg.rotation.set(0, 0, 0);
        this.leftLeg.rotation.set(-0.95, 0, 0);
      }
    } else {
      this.leftLeg.rotation.set(0, 0, 0);
      this.rightLeg.rotation.set(0, 0, 0);
    }

    // Animate 3D Spectators : applaudissent/célèbrent sur victoire, mains sur la tête sur faute
    const cheering = this.cheerTimer > 0;
    const disapp = this.disappointTimer > 0;
    for (const sp of this.spectators) {
      const mode = cheering ? (sp.adult ? 'clap' : 'cheer') : disapp ? 'disappointed' : 'idle';
      animatePerson(sp.rig, mode, nowSec, sp.phase);
    }

    // Subtle camera shake on error
    if (this.shakeTimer > 0) {
      const mag = (this.shakeIntensity * 0.014) * (this.shakeTimer / 0.24);
      this.camera.position.x += (Math.random() - 0.5) * mag;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.kit) disposeKit(this.kit);
    this.kit = null;
    this.renderer.dispose();
  }
}
