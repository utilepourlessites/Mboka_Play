import * as THREE from 'three';

/**
 * CourtyardKit — Bibliothèque de construction 3D de la cour congolaise MBOKA PLAY.
 * Maisons (murs ocre, véranda, toit en tôle ondulée), palmiers, manguiers, pots,
 * linge suspendu et enfants/adultes articulés et animés (attente, applaudir,
 * célébrer, saluer, saut à cloche-pied).
 *
 * Chaque instance possède son propre cache de matériaux/géométries et sait tout
 * libérer via dispose() : plusieurs scènes (accueil, aperçu, partie) peuvent
 * coexister sans fuite mémoire GPU.
 */

export const SKIN_TONES = [0x5a3220, 0x6b3a22, 0x7a4528, 0x4a2a1a, 0x8a5233];
export const WAX_COLORS = [0x009543, 0xfbde4a, 0xdc241f, 0x1d64d8, 0xe67628, 0x7c3aed, 0x0f766e, 0xdb2777];

export class CourtyardKit {
  constructor(quality = 'high') {
    this.quality = quality;
    this.materials = new Map();
    this.textures = [];
    this.geometries = [];
    this.shadows = quality !== 'low';
  }

  // ---------------------------------------------------------------------------
  // Ressources partagées
  // ---------------------------------------------------------------------------
  mat(color, opts = {}) {
    const key = `${color}_${opts.roughness ?? 0.8}_${opts.metalness ?? 0}_${opts.map ? opts.map.uuid : ''}_${opts.side ?? 0}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness: opts.roughness ?? 0.8,
        metalness: opts.metalness ?? 0,
        map: opts.map || null,
        side: opts.side ?? THREE.FrontSide,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  geo(g) {
    this.geometries.push(g);
    return g;
  }

  mesh(geometry, material, { cast = true, receive = false } = {}) {
    const m = new THREE.Mesh(this.geo(geometry), material);
    m.castShadow = cast && this.shadows;
    m.receiveShadow = receive && this.shadows;
    return m;
  }

  /** Texture de pagne Wax / Kuba procédurale (motifs géométriques africains). */
  waxTexture(baseHex = 0x009543, accentHex = '#fbde4a') {
    const key = `wax_${baseHex}_${accentHex}`;
    if (!this._waxCache) this._waxCache = new Map();
    if (this._waxCache.has(key)) return this._waxCache.get(key);
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const base = `#${new THREE.Color(baseHex).getHexString()}`;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    for (let y = 0; y < 128; y += 32) {
      for (let x = 0; x < 128; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 4);
        ctx.lineTo(x + 28, y + 16);
        ctx.lineTo(x + 16, y + 28);
        ctx.lineTo(x + 4, y + 16);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 251, 244, 0.35)';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    this._waxCache.set(key, tex);
    return tex;
  }

  /** Texture de tôle ondulée (bandes claires/sombres). */
  corrugatedTexture() {
    if (this._corrugated) return this._corrugated;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    for (let x = 0; x < 64; x++) {
      const v = 150 + Math.round(Math.sin((x / 64) * Math.PI * 8) * 55);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    this.textures.push(tex);
    this._corrugated = tex;
    return tex;
  }

  /** Texture de terre battue rouge/ocre avec grain, traces et cailloux. */
  groundTexture(base = '#c26935', grain = 'rgba(80,30,10,0.16)') {
    const size = this.quality === 'low' ? 256 : 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    // Grain fin déterministe (pas de Math.random pour un rendu stable)
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < size * 6; i++) {
      ctx.fillStyle = rnd() > 0.5 ? grain : 'rgba(255,220,170,0.10)';
      const s = 1 + rnd() * 3;
      ctx.fillRect(rnd() * size, rnd() * size, s, s);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(90,40,15,0.08)';
      ctx.beginPath();
      ctx.ellipse(rnd() * size, rnd() * size, 10 + rnd() * 40, 6 + rnd() * 20, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }

  // ---------------------------------------------------------------------------
  // Architecture
  // ---------------------------------------------------------------------------
  /**
   * Maison congolaise : murs crépis, soubassement, véranda à poteaux,
   * toit à deux pans en tôle ondulée, porte, fenêtres à volets.
   * La façade (porte) est orientée vers +Z local.
   */
  house({ w = 3.2, h = 2.1, d = 2.4, wall = 0xd98a55, roof = 0x8a8f94, trim = 0xf4e3c3, door = 0x4a2c18, shutter = 0x0f766e, veranda = true } = {}) {
    const grp = new THREE.Group();

    const body = this.mesh(new THREE.BoxGeometry(w, h, d), this.mat(wall, { roughness: 0.92 }), { receive: true });
    body.position.y = h / 2;
    grp.add(body);

    // Soubassement plus sombre (éclaboussures de terre rouge)
    const plinth = this.mesh(new THREE.BoxGeometry(w + 0.04, 0.32, d + 0.04), this.mat(0x8c4a26, { roughness: 0.95 }), { cast: false });
    plinth.position.y = 0.16;
    grp.add(plinth);

    // Bandeau décoratif sous le toit
    const band = this.mesh(new THREE.BoxGeometry(w + 0.05, 0.12, d + 0.05), this.mat(trim, { roughness: 0.8 }), { cast: false });
    band.position.y = h - 0.06;
    grp.add(band);

    // Toit à deux pans en tôle (prisme extrudé)
    const roofOver = 0.28;
    const rw = w / 2 + roofOver;
    const rh = 0.85;
    const shape = new THREE.Shape();
    shape.moveTo(-rw, 0);
    shape.lineTo(0, rh);
    shape.lineTo(rw, 0);
    shape.lineTo(rw, -0.06);
    shape.lineTo(0, rh - 0.06);
    shape.lineTo(-rw, -0.06);
    shape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: d + roofOver * 2, bevelEnabled: false });
    roofGeo.translate(0, 0, -(d + roofOver * 2) / 2);
    const roofMesh = this.mesh(roofGeo, this.mat(roof, { roughness: 0.5, metalness: 0.45, map: this.corrugatedTexture() }));
    roofMesh.position.y = h;
    grp.add(roofMesh);

    // Pignons (triangles de mur sous le toit)
    const gable = new THREE.Shape();
    gable.moveTo(-w / 2, 0);
    gable.lineTo(0, rh - 0.08);
    gable.lineTo(w / 2, 0);
    gable.closePath();
    const gableGeo = this.geo(new THREE.ShapeGeometry(gable));
    for (const sz of [d / 2 + 0.001, -d / 2 - 0.001]) {
      const g = new THREE.Mesh(gableGeo, this.mat(wall, { roughness: 0.92, side: THREE.DoubleSide }));
      g.position.set(0, h, sz);
      grp.add(g);
    }

    const fz = d / 2 + 0.03;
    // Porte en bois + encadrement
    const frame = this.mesh(new THREE.BoxGeometry(0.74, 1.32, 0.05), this.mat(trim), { cast: false });
    frame.position.set(-w * 0.18, 0.66, fz - 0.01);
    const doorMesh = this.mesh(new THREE.BoxGeometry(0.6, 1.2, 0.06), this.mat(door, { roughness: 0.85 }), { cast: false });
    doorMesh.position.set(-w * 0.18, 0.62, fz);
    grp.add(frame, doorMesh);

    // Fenêtres à volets colorés
    const winXs = w > 2.8 ? [w * 0.22] : [w * 0.25];
    if (w > 3.3) winXs.push(-w * 0.4);
    for (const wx of winXs) {
      const glass = this.mesh(new THREE.BoxGeometry(0.5, 0.46, 0.05), this.mat(0x2a1d15, { roughness: 0.4 }), { cast: false });
      glass.position.set(wx, 1.25, fz);
      const sl = this.mesh(new THREE.BoxGeometry(0.24, 0.5, 0.05), this.mat(shutter, { roughness: 0.7 }), { cast: false });
      sl.position.set(wx - 0.38, 1.25, fz + 0.01);
      const sr = sl.clone();
      sr.position.x = wx + 0.38;
      grp.add(glass, sl, sr);
    }

    // Véranda : dalle, poteaux en bois, auvent en tôle
    if (veranda) {
      const vd = 0.95;
      const slab = this.mesh(new THREE.BoxGeometry(w + 0.2, 0.1, vd), this.mat(0xb8a089, { roughness: 0.95 }), { cast: false, receive: true });
      slab.position.set(0, 0.05, d / 2 + vd / 2);
      grp.add(slab);
      const postMat = this.mat(0x6b4423, { roughness: 0.9 });
      const postGeo = this.geo(new THREE.CylinderGeometry(0.05, 0.06, h * 0.82, 6));
      for (const px of [-w / 2 + 0.08, 0, w / 2 - 0.08]) {
        const p = new THREE.Mesh(postGeo, postMat);
        p.castShadow = this.shadows;
        p.position.set(px, (h * 0.82) / 2, d / 2 + vd - 0.08);
        grp.add(p);
      }
      const awning = this.mesh(new THREE.BoxGeometry(w + 0.35, 0.04, vd + 0.25), this.mat(roof, { roughness: 0.5, metalness: 0.45, map: this.corrugatedTexture() }));
      awning.position.set(0, h * 0.84, d / 2 + vd / 2 + 0.05);
      awning.rotation.x = 0.12;
      grp.add(awning);
    }

    return grp;
  }

  // ---------------------------------------------------------------------------
  // Végétation & objets du quotidien
  // ---------------------------------------------------------------------------
  palm(height = 3.2, lean = 0.12) {
    const grp = new THREE.Group();
    const trunkMat = this.mat(0x7a5232, { roughness: 0.95 });
    const segs = 6;
    let y = 0;
    let x = 0;
    for (let i = 0; i < segs; i++) {
      const sh = height / segs;
      const r0 = 0.15 - i * 0.012;
      const seg = this.mesh(new THREE.CylinderGeometry(r0 - 0.012, r0, sh, 7), trunkMat);
      x += lean * (i / segs) * 0.35;
      seg.position.set(x, y + sh / 2, 0);
      seg.rotation.z = -lean * 0.5;
      grp.add(seg);
      y += sh;
    }
    const frondMat = this.mat(0x1f8a3f, { roughness: 0.7, side: THREE.DoubleSide });
    const frondGeo = this.geo(new THREE.ConeGeometry(0.22, 1.7, 4, 1, true));
    frondGeo.translate(0, 0.85, 0);
    frondGeo.scale(1, 1, 0.25);
    const crown = new THREE.Group();
    crown.position.set(x, y, 0);
    const n = this.quality === 'low' ? 6 : 9;
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(frondGeo, frondMat);
      f.castShadow = this.shadows;
      f.rotation.y = (i / n) * Math.PI * 2;
      f.rotation.z = 1.05 + (i % 2) * 0.25;
      crown.add(f);
    }
    // Noix de coco
    const nutMat = this.mat(0x5b3a1a, { roughness: 0.8 });
    const nutGeo = this.geo(new THREE.SphereGeometry(0.09, 6, 6));
    for (let i = 0; i < 3; i++) {
      const nut = new THREE.Mesh(nutGeo, nutMat);
      nut.position.set(Math.cos(i * 2.1) * 0.12, -0.1, Math.sin(i * 2.1) * 0.12);
      crown.add(nut);
    }
    grp.add(crown);
    grp.userData.crown = crown;
    return grp;
  }

  mangoTree(scale = 1) {
    const grp = new THREE.Group();
    const trunk = this.mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 7), this.mat(0x5e3b22, { roughness: 0.95 }));
    trunk.position.y = 0.8;
    grp.add(trunk);
    const leafA = this.mat(0x1b7a43, { roughness: 0.75 });
    const leafB = this.mat(0x2e9b4f, { roughness: 0.75 });
    const blobs = [
      [0, 2.1, 0, 1.05],
      [0.65, 1.85, 0.2, 0.75],
      [-0.6, 1.9, -0.15, 0.8],
      [0.1, 2.5, -0.35, 0.7],
    ];
    blobs.forEach(([bx, by, bz, r], i) => {
      const b = this.mesh(new THREE.IcosahedronGeometry(r, 1), i % 2 ? leafB : leafA);
      b.position.set(bx, by, bz);
      grp.add(b);
    });
    grp.scale.setScalar(scale);
    return grp;
  }

  pottedPlant(potColor = 0xb4532a) {
    const grp = new THREE.Group();
    const pot = this.mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.32, 10), this.mat(potColor, { roughness: 0.9 }));
    pot.position.y = 0.16;
    grp.add(pot);
    const leaf = this.mat(0x2e9b4f, { roughness: 0.75 });
    const leafGeo = this.geo(new THREE.ConeGeometry(0.07, 0.55, 4));
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(leafGeo, leaf);
      l.position.set(0, 0.5, 0);
      l.rotation.set(Math.cos(i) * 0.5, (i / 6) * Math.PI * 2, Math.sin(i * 1.7) * 0.5);
      grp.add(l);
    }
    return grp;
  }

  /** Corde à linge entre deux poteaux avec pagnes wax colorés. */
  clothesline(length = 3, colors = WAX_COLORS) {
    const grp = new THREE.Group();
    const poleMat = this.mat(0x6b4423, { roughness: 0.9 });
    const poleGeo = this.geo(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 6));
    for (const px of [-length / 2, length / 2]) {
      const p = new THREE.Mesh(poleGeo, poleMat);
      p.castShadow = this.shadows;
      p.position.set(px, 0.9, 0);
      grp.add(p);
    }
    const rope = this.mesh(new THREE.CylinderGeometry(0.008, 0.008, length, 4), this.mat(0xf4e3c3), { cast: false });
    rope.rotation.z = Math.PI / 2;
    rope.position.y = 1.72;
    grp.add(rope);
    const cloths = [];
    const count = Math.max(2, Math.floor(length / 0.7));
    for (let i = 0; i < count; i++) {
      const cw = 0.42 + (i % 2) * 0.12;
      const ch = 0.55 + (i % 3) * 0.12;
      const cloth = this.mesh(new THREE.PlaneGeometry(cw, ch), this.mat(colors[i % colors.length], { roughness: 0.85, side: THREE.DoubleSide }));
      cloth.geometry.translate(0, -ch / 2, 0);
      cloth.position.set(-length / 2 + 0.35 + i * (length - 0.7) / Math.max(1, count - 1), 1.72, 0);
      grp.add(cloth);
      cloths.push(cloth);
    }
    grp.userData.cloths = cloths;
    return grp;
  }

  bench(length = 1.4) {
    const grp = new THREE.Group();
    const wood = this.mat(0x8b5a2b, { roughness: 0.85 });
    const seat = this.mesh(new THREE.BoxGeometry(length, 0.06, 0.32), wood);
    seat.position.y = 0.42;
    grp.add(seat);
    const legGeo = this.geo(new THREE.BoxGeometry(0.06, 0.42, 0.28));
    for (const lx of [-length / 2 + 0.1, length / 2 - 0.1]) {
      const l = new THREE.Mesh(legGeo, wood);
      l.position.set(lx, 0.21, 0);
      l.castShadow = this.shadows;
      grp.add(l);
    }
    return grp;
  }

  jerrycan(color = 0xf2c230) {
    const grp = new THREE.Group();
    const body = this.mesh(new THREE.BoxGeometry(0.26, 0.36, 0.16), this.mat(color, { roughness: 0.55 }));
    body.position.y = 0.18;
    const cap = this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 6), this.mat(0xdc241f), { cast: false });
    cap.position.set(0.08, 0.39, 0);
    grp.add(body, cap);
    return grp;
  }

  basin(color = 0x1d64d8) {
    const b = this.mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.16, 14, 1, true), this.mat(color, { roughness: 0.5, side: THREE.DoubleSide }));
    b.position.y = 0.08;
    const grp = new THREE.Group();
    grp.add(b);
    return grp;
  }

  // ---------------------------------------------------------------------------
  // Personnages articulés
  // ---------------------------------------------------------------------------
  /**
   * Crée un enfant (ou adulte via scale/adult) stylisé-réaliste et expressif.
   * Retourne { group, rig } ; le rig contient des pivots pour l'animation.
   */
  person({
    skin = SKIN_TONES[1],
    shirt = 0x009543,
    bottom = 0x1e293b,
    hair = 'short',
    dress = false,
    adult = false,
    headwrap = null,
    wax = false,
  } = {}) {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);

    const skinMat = this.mat(skin, { roughness: 0.62 });
    const shirtMat = wax
      ? this.mat(0xffffff, { roughness: 0.72, map: this.waxTexture(shirt) })
      : this.mat(shirt, { roughness: 0.7 });
    const bottomMat = wax || dress
      ? this.mat(0xffffff, { roughness: 0.72, map: this.waxTexture(bottom) })
      : this.mat(bottom, { roughness: 0.72 });
    const hairMat = this.mat(0x15100c, { roughness: 0.95 });

    const legLen = adult ? 0.46 : 0.3;
    const torsoH = adult ? 0.46 : 0.32;
    const hipY = legLen + 0.04;

    // Jambes (pivot à la hanche)
    const makeLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.075, hipY, 0);
      const limb = this.mesh(new THREE.CylinderGeometry(0.042, 0.036, legLen, 8), skinMat);
      limb.position.y = -legLen / 2;
      const foot = this.mesh(new THREE.BoxGeometry(0.075, 0.045, 0.13), this.mat(0x3b2416, { roughness: 0.8 }));
      foot.position.set(0, -legLen + 0.01, 0.025);
      pivot.add(limb, foot);
      body.add(pivot);
      return pivot;
    };
    const lLeg = makeLeg(-1);
    const rLeg = makeLeg(1);

    // Bas : short ou jupe / robe wax
    if (dress) {
      const skirt = this.mesh(new THREE.CylinderGeometry(0.13, 0.24, 0.34, 12), bottomMat);
      skirt.position.y = hipY + 0.02;
      body.add(skirt);
    } else {
      const shorts = this.mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 10), bottomMat);
      shorts.position.y = hipY + 0.02;
      body.add(shorts);
    }

    // Torse
    const torso = this.mesh(new THREE.CylinderGeometry(0.125, 0.14, torsoH, 10), shirtMat);
    torso.position.y = hipY + 0.08 + torsoH / 2;
    body.add(torso);
    const shoulderY = hipY + 0.06 + torsoH;

    // Bras (pivot à l'épaule)
    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.17, shoulderY, 0);
      const sleeve = this.mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.1, 8), shirtMat);
      sleeve.position.y = -0.05;
      const arm = this.mesh(new THREE.CylinderGeometry(0.034, 0.03, adult ? 0.36 : 0.24, 8), skinMat);
      arm.position.y = adult ? -0.2 : -0.14;
      const hand = this.mesh(new THREE.SphereGeometry(0.038, 6, 6), skinMat, { cast: false });
      hand.position.y = adult ? -0.39 : -0.27;
      pivot.add(sleeve, arm, hand);
      pivot.rotation.z = side * 0.18;
      body.add(pivot);
      return pivot;
    };
    const lArm = makeArm(-1);
    const rArm = makeArm(1);

    // Tête expressive : yeux, sourire, oreilles, cheveux
    const head = new THREE.Group();
    head.position.y = shoulderY + 0.17;
    const skull = this.mesh(new THREE.SphereGeometry(0.15, 14, 12), skinMat);
    head.add(skull);
    const eyeWhite = this.mat(0xffffff, { roughness: 0.3 });
    const pupil = this.mat(0x120a06, { roughness: 0.3 });
    for (const ex of [-0.05, 0.05]) {
      const ew = this.mesh(new THREE.SphereGeometry(0.03, 8, 8), eyeWhite, { cast: false });
      ew.position.set(ex, 0.025, 0.128);
      ew.scale.set(1, 1.15, 0.6);
      const ep = this.mesh(new THREE.SphereGeometry(0.017, 6, 6), pupil, { cast: false });
      ep.position.set(ex, 0.025, 0.147);
      head.add(ew, ep);
    }
    const smile = this.mesh(new THREE.TorusGeometry(0.045, 0.011, 6, 12, Math.PI), this.mat(0x7a1f1a, { roughness: 0.5 }), { cast: false });
    smile.position.set(0, -0.04, 0.132);
    smile.rotation.set(0.25, 0, Math.PI);
    head.add(smile);
    const browGeo = this.geo(new THREE.BoxGeometry(0.042, 0.01, 0.012));
    for (const bx of [-0.05, 0.05]) {
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(bx, 0.068, 0.134);
      head.add(brow);
    }
    for (const ox of [-0.148, 0.148]) {
      const ear = this.mesh(new THREE.SphereGeometry(0.03, 6, 6), skinMat, { cast: false });
      ear.position.set(ox, 0, 0);
      head.add(ear);
    }

    if (headwrap) {
      const wrap = this.mesh(new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), this.mat(headwrap, { roughness: 0.8 }));
      wrap.position.set(0, 0.05, -0.01);
      wrap.scale.set(1, 1.25, 1);
      const knot = this.mesh(new THREE.SphereGeometry(0.06, 8, 8), this.mat(headwrap, { roughness: 0.8 }), { cast: false });
      knot.position.set(0.04, 0.2, 0.02);
      head.add(wrap, knot);
    } else if (hair === 'afro') {
      const afro = this.mesh(new THREE.IcosahedronGeometry(0.19, 1), hairMat);
      afro.position.set(0, 0.07, -0.03);
      afro.scale.set(1, 0.85, 1);
      head.add(afro);
    } else if (hair === 'puffs') {
      const cap = this.mesh(new THREE.SphereGeometry(0.155, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
      cap.position.set(0, 0.012, -0.01);
      head.add(cap);
      for (const px of [-0.12, 0.12]) {
        const puff = this.mesh(new THREE.IcosahedronGeometry(0.075, 1), hairMat);
        puff.position.set(px, 0.13, -0.02);
        head.add(puff);
      }
    } else if (hair === 'braids') {
      const cap = this.mesh(new THREE.SphereGeometry(0.157, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      cap.position.set(0, 0.01, -0.01);
      head.add(cap);
      const braidGeo = this.geo(new THREE.CylinderGeometry(0.014, 0.012, 0.22, 4));
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(braidGeo, hairMat);
        const a = Math.PI * 0.6 + (i / 5) * Math.PI * 0.8;
        b.position.set(Math.cos(a) * 0.13, -0.08, Math.sin(a) * 0.13 - 0.02);
        head.add(b);
      }
    } else {
      const cap = this.mesh(new THREE.SphereGeometry(0.153, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat);
      cap.position.set(0, 0.012, -0.008);
      head.add(cap);
    }
    body.add(head);

    if (adult) group.scale.setScalar(1.12);

    return {
      group,
      rig: { body, head, lArm, rArm, lLeg, rLeg, baseHeadY: head.position.y },
    };
  }
}

/**
 * Anime un personnage. Les animations sont purement décoratives : dans une
 * partie, seul le moteur de règles décide de la validité d'un mouvement.
 * mode : 'idle' | 'clap' | 'cheer' | 'wave' | 'hop' | 'twoFeet' | 'sit' | 'walk'
 */
export function animatePerson(rig, mode, t, phase = 0) {
  const { body, head, lArm, rArm, lLeg, rLeg } = rig;
  const tt = t + phase;
  body.position.y = 0;
  body.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  lLeg.rotation.set(0, 0, 0);
  rLeg.rotation.set(0, 0, 0);
  lArm.rotation.set(0, 0, -0.18);
  rArm.rotation.set(0, 0, 0.18);

  switch (mode) {
    case 'clap': {
      const c = Math.sin(tt * 13);
      lArm.rotation.set(-1.25, 0, -0.35 + c * 0.28);
      rArm.rotation.set(-1.25, 0, 0.35 - c * 0.28);
      body.position.y = Math.abs(Math.sin(tt * 6.5)) * 0.03;
      head.rotation.x = -0.12;
      head.rotation.z = Math.sin(tt * 3) * 0.08;
      break;
    }
    case 'cheer': {
      const j = Math.abs(Math.sin(tt * 7));
      body.position.y = j * 0.22;
      lArm.rotation.set(0, 0, -2.55 + Math.sin(tt * 14) * 0.2);
      rArm.rotation.set(0, 0, 2.55 - Math.sin(tt * 14) * 0.2);
      lLeg.rotation.x = -j * 0.35;
      rLeg.rotation.x = -j * 0.35;
      head.rotation.x = -0.2;
      break;
    }
    case 'wave': {
      rArm.rotation.set(0, 0, 2.4 + Math.sin(tt * 9) * 0.35);
      body.rotation.z = Math.sin(tt * 2) * 0.03;
      head.rotation.z = Math.sin(tt * 2) * 0.1;
      break;
    }
    case 'hop': {
      // Saut à cloche-pied : jambe libre repliée vers l'arrière
      const j = Math.abs(Math.sin(tt * 5.2));
      body.position.y = j * 0.26;
      rLeg.rotation.x = 1.1;
      lLeg.rotation.x = -j * 0.15;
      lArm.rotation.set(-0.3, 0, -0.9);
      rArm.rotation.set(0.3, 0, 0.9);
      break;
    }
    case 'twoFeet': {
      const j = Math.abs(Math.sin(tt * 5.2));
      body.position.y = j * 0.22;
      lLeg.rotation.z = -0.22;
      rLeg.rotation.z = 0.22;
      lArm.rotation.set(-0.2, 0, -1.0);
      rArm.rotation.set(-0.2, 0, 1.0);
      break;
    }
    case 'sit': {
      body.position.y = -0.08;
      lLeg.rotation.x = -1.45;
      rLeg.rotation.x = -1.45;
      lArm.rotation.set(-0.6, 0, -0.1);
      rArm.rotation.set(-0.6, 0, 0.1);
      head.rotation.y = Math.sin(tt * 0.7) * 0.3;
      break;
    }
    case 'walk': {
      const s = Math.sin(tt * 6);
      lLeg.rotation.x = s * 0.5;
      rLeg.rotation.x = -s * 0.5;
      lArm.rotation.x = -s * 0.45;
      rArm.rotation.x = s * 0.45;
      body.position.y = Math.abs(s) * 0.03;
      break;
    }
    case 'wobble': {
      const w = Math.sin(tt * 10);
      body.rotation.z = w * 0.14;
      lArm.rotation.set(0, 0, -1.2 + w * 0.45);
      rArm.rotation.set(0, 0, 1.2 + w * 0.45);
      break;
    }
    case 'disappointed': {
      lArm.rotation.set(-0.4, 0, -2.15);
      rArm.rotation.set(-0.4, 0, 2.15);
      head.rotation.x = 0.25 + Math.sin(tt * 4) * 0.06;
      break;
    }
    case 'idle':
    default: {
      body.position.y = Math.sin(tt * 2.2) * 0.012;
      lArm.rotation.z = -0.18 - Math.sin(tt * 1.6) * 0.05;
      rArm.rotation.z = 0.18 + Math.sin(tt * 1.6) * 0.05;
      head.rotation.y = Math.sin(tt * 0.8) * 0.25;
      break;
    }
  }
}

/** Libère récursivement les ressources GPU d'une scène. */
export function disposeKit(kit) {
  if (!kit) return;
  kit.geometries.forEach((g) => g.dispose());
  kit.materials.forEach((m) => m.dispose());
  kit.textures.forEach((t) => t.dispose());
  kit.geometries.length = 0;
  kit.materials.clear();
  kit.textures.length = 0;
}
