import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BoardManager } from '../engine/BoardManager.js';
import { CourtyardKit, animatePerson, disposeKit, SKIN_TONES, WAX_COLORS } from '../renderers/CourtyardKit.js';

/**
 * HomeCourtyard3D — Scène 3D vivante de l'accueil MBOKA PLAY.
 * Cour congolaise en terre rouge entourée de maisons à vérandas et toits en tôle,
 * palmiers, manguier, linge suspendu, et enfants qui jouent à la marelle,
 * applaudissent, sautent de joie et saluent ; adultes assis sur un banc.
 *
 * La marelle tracée au sol utilise la VRAIE géométrie du Terrain B (Marelle
 * Classique) et l'enfant qui joue respecte la règle illustrée : 1 pied sur les
 * cases simples, 2 pieds sur les cases doubles (4|5, 7|8), saut par-dessus la case
 * du caillou. C'est une illustration : aucune décision de jeu n'est prise ici.
 */
function detectQuality(pref) {
  if (pref === 'low' || pref === 'medium') return pref;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  if (cores <= 2 || mem <= 2) return 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  return 'high';
}

export function HomeCourtyard3D({ quality = 'high', paused = false, onUnavailable }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;

    const q = detectQuality(quality);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'low-power', alpha: false });
    } catch (_) {
      onUnavailable?.();
      return undefined;
    }
    renderer.shadowMap.enabled = q !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;

    const kit = new CourtyardKit(q);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8fd3ff);
    scene.fog = new THREE.Fog(0xf0c89a, 16, 34);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);

    // Lumière chaude de fin d'après-midi
    scene.add(new THREE.HemisphereLight(0xfff3dc, 0x9a5a2e, 0.95));
    const sun = new THREE.DirectionalLight(0xffe2b0, 1.6);
    sun.position.set(-6, 11, 7);
    sun.castShadow = q !== 'low';
    sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    // Sol de terre rouge texturé
    const ground = kit.mesh(
      new THREE.CircleGeometry(30, 48),
      kit.mat(0xffffff, { roughness: 0.95, map: kit.groundTexture('#c0622f') }),
      { cast: false, receive: true }
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // --- Marelle à la craie (géométrie réelle du Terrain B) ---
    const board = new BoardManager('B');
    const S = 0.5; // échelle plateau -> monde
    const OX = 0.2;
    const OZ = 0.6;
    const toWorld = (bx, by) => new THREE.Vector3(OX + (bx - board.bounds.cx) * S, 0, OZ + (by - board.bounds.cy) * S);
    const chalk = new THREE.MeshBasicMaterial({ color: 0xfff6e6 });
    kit.materials.set('__chalk', chalk);
    const hopGroup = new THREE.Group();
    scene.add(hopGroup);
    const bw = 0.03;
    const bar = (w, d, p) => {
      const m = new THREE.Mesh(kit.geo(new THREE.BoxGeometry(w, 0.01, d)), chalk);
      m.position.set(p.x, 0.006, p.z);
      hopGroup.add(m);
    };
    for (const c of board.cells) {
      const ctr = toWorld(c.cx, c.cy);
      const w = c.w * S;
      const h = c.h * S;
      bar(w, bw, { x: ctr.x, z: ctr.z - h / 2 });
      bar(w, bw, { x: ctr.x, z: ctr.z + h / 2 });
      bar(bw, h, { x: ctr.x - w / 2, z: ctr.z });
      bar(bw, h, { x: ctr.x + w / 2, z: ctr.z });
    }
    // Ciel (demi-cercle)
    const ez = board.exitZone;
    const arc = new THREE.Mesh(kit.geo(new THREE.RingGeometry(ez.radius * S - bw, ez.radius * S, 24, 1, 0, Math.PI)), chalk);
    arc.rotation.x = -Math.PI / 2;
    const arcC = toWorld(ez.arcCx, ez.arcCy);
    arc.position.set(arcC.x, 0.007, arcC.z);
    arc.rotation.z = 0;
    hopGroup.add(arc);
    // Numéros de cases
    const numTex = (txt) => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff6e6';
      ctx.font = '900 40px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, 32, 34);
      const t = new THREE.CanvasTexture(c);
      kit.textures.push(t);
      return t;
    };
    const labelGeo = kit.geo(new THREE.PlaneGeometry(0.22, 0.22));
    for (const c of board.cells) {
      const m = new THREE.MeshBasicMaterial({ map: numTex(String(c.id)), transparent: true });
      kit.materials.set(`__num${c.id}`, m);
      const p = new THREE.Mesh(labelGeo, m);
      p.rotation.x = -Math.PI / 2;
      const ctr = toWorld(c.cx, c.cy);
      p.position.set(ctr.x - 0.1, 0.008, ctr.z + 0.1);
      hopGroup.add(p);
    }

    // Caillou
    const stone = kit.mesh(new THREE.DodecahedronGeometry(0.06, 0), kit.mat(0xe2d6c4, { roughness: 0.8 }));
    stone.scale.set(1.2, 0.5, 1);
    scene.add(stone);

    // --- Maisons autour de la cour (jamais sur la marelle) ---
    const roofs = [0x8a8f94, 0x9aa1a6, 0x7c5a3c, 0x8a8f94, 0x6f767c];
    const walls = [0xd98a55, 0xe8c79b, 0xc8643a, 0xf0d7ae, 0xd4a373, 0xe39a66];
    const shutters = [0x0f766e, 0x1d64d8, 0x009543, 0xdc241f, 0x7c3aed, 0x0f766e];
    const houseSlots = [
      { x: -8.2, z: -4.6, rot: 0.75, w: 3.4 },
      { x: -4.0, z: -8.2, rot: 0.3, w: 3.6 },
      { x: 1.2, z: -9.2, rot: 0.02, w: 3.8 },
      { x: 6.2, z: -8.0, rot: -0.36, w: 3.4 },
      { x: 9.4, z: -3.6, rot: -0.95, w: 3.2 },
      { x: -10.4, z: 1.8, rot: 1.35, w: 3.0 },
      { x: 10.6, z: 2.6, rot: -1.4, w: 3.0 },
    ];
    houseSlots.forEach((s, i) => {
      const h = kit.house({
        w: s.w,
        h: 2.1 + (i % 3) * 0.15,
        d: 2.5,
        wall: walls[i % walls.length],
        roof: roofs[i % roofs.length],
        shutter: shutters[i % shutters.length],
        veranda: i !== 5 && i !== 6,
      });
      h.position.set(s.x, 0, s.z);
      h.rotation.y = s.rot;
      scene.add(h);
    });

    // --- Végétation & objets du quotidien ---
    const palms = [];
    [
      [-6.2, -6.6, 3.6, 0.15],
      [4.0, -6.9, 3.9, -0.12],
      [-9.0, -1.4, 3.4, 0.1],
      [8.4, -0.6, 3.7, -0.15],
      [-12, -7, 4.2, 0.08],
      [12, -6.5, 4.0, -0.1],
    ].forEach(([x, z, h, lean]) => {
      const p = kit.palm(h, lean);
      p.position.set(x, 0, z);
      p.rotation.y = x;
      scene.add(p);
      palms.push(p);
    });
    const mango = kit.mangoTree(1.25);
    mango.position.set(-1.6, 0, -6.4);
    scene.add(mango);

    const line = kit.clothesline(3.2);
    line.position.set(4.8, 0, -4.6);
    line.rotation.y = -0.3;
    scene.add(line);

    [
      [-2.6, -6.9],
      [2.9, -7.3],
      [-7.0, -2.8],
      [7.4, -2.0],
    ].forEach(([x, z], i) => {
      const pot = kit.pottedPlant(i % 2 ? 0xb4532a : 0x9c4631);
      pot.position.set(x, 0, z);
      scene.add(pot);
    });
    const can = kit.jerrycan();
    can.position.set(-5.4, 0, -4.2);
    can.rotation.y = 0.4;
    const can2 = kit.jerrycan(0x1d64d8);
    can2.position.set(-5.05, 0, -4.35);
    const basin = kit.basin(0x009543);
    basin.position.set(5.9, 0, -2.9);
    scene.add(can, can2, basin);

    const bench = kit.bench(1.8);
    bench.position.set(-4.6, 0, -2.6);
    bench.rotation.y = 0.65;
    scene.add(bench);

    // --- Personnages ---
    const actors = [];
    const addPerson = (opts, pos, mode, phase = 0, faceTarget = null) => {
      const p = kit.person(opts);
      p.group.position.copy(pos);
      if (faceTarget) p.group.lookAt(faceTarget.x, 0, faceTarget.z);
      scene.add(p.group);
      const a = { ...p, mode, phase };
      actors.push(a);
      return a;
    };
    const center = new THREE.Vector3(OX, 0, OZ);

    // Enfant joueur (suit la vraie marelle)
    const player = addPerson(
      { skin: SKIN_TONES[1], shirt: 0x009543, bottom: 0xfbde4a, hair: 'puffs', dress: true },
      toWorld(board.startZone.cx, board.startZone.cy),
      'idle'
    );

    // Enfants spectateurs autour de la marelle
    const kids = [
      { o: { skin: SKIN_TONES[0], shirt: 0xdc241f, bottom: 0x1e293b, hair: 'short' }, p: [-1.4, 0, 1.2], m: 'clap' },
      { o: { skin: SKIN_TONES[2], shirt: 0xfbde4a, bottom: 0x137a63, hair: 'braids', dress: true }, p: [-1.5, 0, -0.4], m: 'cheer' },
      { o: { skin: SKIN_TONES[3], shirt: 0x1d64d8, bottom: 0x3b2416, hair: 'afro' }, p: [1.8, 0, 1.6], m: 'clap' },
      { o: { skin: SKIN_TONES[4], shirt: 0xe67628, bottom: 0x7c3aed, hair: 'puffs', dress: true }, p: [1.9, 0, -0.2], m: 'wave' },
      { o: { skin: SKIN_TONES[1], shirt: 0x0f766e, bottom: 0x1e293b, hair: 'short' }, p: [-0.9, 0, -2.6], m: 'cheer' },
      { o: { skin: SKIN_TONES[2], shirt: 0xdb2777, bottom: 0xfbde4a, hair: 'braids', dress: true }, p: [1.4, 0, -2.4], m: 'clap' },
    ];
    kids.forEach((k, i) => addPerson(k.o, new THREE.Vector3(...k.p), k.m, i * 0.9, center));

    // Adultes : sur le banc et sous la véranda
    const seated = addPerson(
      { skin: SKIN_TONES[0], shirt: WAX_COLORS[4], bottom: WAX_COLORS[0], dress: true, adult: true, headwrap: 0xdc241f },
      new THREE.Vector3(-4.75, 0, -2.5),
      'sit',
      0.3
    );
    seated.group.rotation.y = 0.65;
    const seated2 = addPerson(
      { skin: SKIN_TONES[3], shirt: 0xf4e3c3, bottom: 0x1e293b, adult: true },
      new THREE.Vector3(-4.2, 0, -2.95),
      'sit',
      1.8
    );
    seated2.group.rotation.y = 0.65;
    addPerson(
      { skin: SKIN_TONES[2], shirt: WAX_COLORS[1], bottom: WAX_COLORS[3], dress: true, adult: true, headwrap: 0x009543 },
      new THREE.Vector3(3.6, 0, -5.6),
      'wave',
      2.4,
      center
    );
    addPerson(
      { skin: SKIN_TONES[4], shirt: 0x1d64d8, bottom: 0xf4e3c3, adult: true },
      new THREE.Vector3(-2.8, 0, -5.6),
      'clap',
      0.7,
      center
    );

    // --- Parcours illustratif de la Marelle Classique ---
    const steps = board.steps; // start, 1, 2, 3, (4|5), 6, (7|8), exit
    const stoneCycle = [1, 2, 3, 6];
    let loop = 0;
    const buildPath = () => {
      const stoneCell = stoneCycle[loop % stoneCycle.length];
      const sc = board.getZoneCenter(stoneCell);
      const sp = toWorld(sc.x, sc.y);
      stone.position.set(sp.x, 0.03, sp.z);
      return steps.filter((s) => !(s.kind === 'single' && s.cells[0] === stoneCell));
    };
    let path = buildPath();
    let seg = 0;
    let segT = 0;
    let phase = 'hop'; // hop -> celebrate -> walkBack
    let phaseT = 0;
    const walkBackFrom = new THREE.Vector3();
    const walkSide = toWorld(board.bounds.maxX + 0.9, board.bounds.cy);

    const updatePlayer = (dt, t) => {
      const g = player.group;
      if (phase === 'hop') {
        segT += dt * 1.25;
        if (segT >= 1) {
          segT = 0;
          seg++;
          if (seg >= path.length - 1) {
            phase = 'celebrate';
            phaseT = 0;
          }
        }
        if (phase === 'hop') {
          const a = path[seg];
          const b = path[seg + 1];
          const pa = toWorld(a.cx, a.cy);
          const pb = toWorld(b.cx, b.cy);
          const e = segT < 0.5 ? 2 * segT * segT : 1 - Math.pow(-2 * segT + 2, 2) / 2;
          g.position.lerpVectors(pa, pb, e);
          g.lookAt(pb.x, 0, pb.z);
          const isDouble = b.kind === 'double';
          animatePerson(player.rig, isDouble ? 'twoFeet' : 'hop', 0);
          player.rig.body.position.y = Math.sin(segT * Math.PI) * 0.24;
        }
      } else if (phase === 'celebrate') {
        phaseT += dt;
        animatePerson(player.rig, 'cheer', t);
        if (phaseT > 1.4) {
          phase = 'walkBack';
          phaseT = 0;
          walkBackFrom.copy(g.position);
        }
      } else if (phase === 'walkBack') {
        // Retour par le côté de la marelle, sans marcher sur les cases
        phaseT += dt / 3.6;
        const start = toWorld(board.startZone.cx, board.startZone.cy);
        const p = Math.min(1, phaseT);
        // Waypoints : Ciel -> côté -> long du côté -> Terre (jamais à travers les cases)
        const wp = [
          walkBackFrom,
          new THREE.Vector3(walkSide.x, 0, walkBackFrom.z),
          new THREE.Vector3(walkSide.x, 0, start.z),
          start,
        ];
        const segF = Math.min(2.999, p * 3);
        const si = Math.floor(segF);
        const pos = wp[si].clone().lerp(wp[si + 1], segF - si);
        const dir = pos.clone().sub(g.position);
        if (dir.lengthSq() > 1e-6) g.lookAt(g.position.x + dir.x, 0, g.position.z + dir.z);
        g.position.copy(pos);
        animatePerson(player.rig, 'walk', t);
        if (p >= 1) {
          loop++;
          path = buildPath();
          seg = 0;
          segT = 0;
          phase = 'hop';
        }
      }
    };

    // --- Caméra & redimensionnement ---
    const sizeAndCamera = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / rect.height;
      camera.fov = camera.aspect < 1 ? 52 : 40;
      camera.updateProjectionMatrix();
    };
    sizeAndCamera();

    const placeCamera = (t) => {
      const portrait = camera.aspect < 1;
      const dist = portrait ? 10.5 : 9.2;
      const sway = Math.sin(t * 0.12) * 0.35;
      camera.position.set(Math.sin(sway) * dist, portrait ? 6.4 : 4.6, Math.cos(sway) * dist);
      camera.lookAt(0, 0.6, -1.2);
    };

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Poussières dorées dans le soleil de fin d'après-midi
    const moteCount = q === 'low' ? 10 : 24;
    const moteGeo = kit.geo(new THREE.SphereGeometry(0.025, 5, 5));
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0.55 });
    kit.materials.set('__motes', moteMat);
    const motes = [];
    for (let i = 0; i < moteCount; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      const bx = ((i * 73) % 100) / 10 - 5;
      const by = 0.5 + ((i * 37) % 100) / 45;
      const bz = ((i * 53) % 100) / 10 - 5.5;
      m.position.set(bx, by, bz);
      scene.add(m);
      motes.push({ mesh: m, bx, by, bz, phase: i * 0.7 });
    }

    let visible = true;
    let rafId = 0;
    let prev = performance.now();
    let elapsed = 0;

    const renderFrame = (dt) => {
      elapsed += dt;
      const t = elapsed;
      updatePlayer(dt, t);
      for (const a of actors) {
        if (a === player) continue;
        animatePerson(a.rig, a.mode, t, a.phase);
      }
      for (const p of palms) {
        p.userData.crown.rotation.z = Math.sin(t * 0.9 + p.position.x) * 0.04;
      }
      line.userData.cloths.forEach((c, i) => {
        c.rotation.x = Math.sin(t * 1.6 + i) * 0.12;
      });
      for (const mt of motes) {
        mt.mesh.position.y = mt.by + Math.sin(t * 0.9 + mt.phase) * 0.18;
        mt.mesh.position.x = mt.bx + Math.cos(t * 0.55 + mt.phase) * 0.14;
      }
      placeCamera(t);
      renderer.render(scene, camera);
    };

    const loopFn = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (visible && !document.hidden && !pausedRef.current) {
        renderFrame(dt);
      }
      if (!document.hidden) {
        rafId = requestAnimationFrame(loopFn);
      } else {
        rafId = 0;
      }
    };

    const onVisibility = () => {
      if (!document.hidden && !reduceMotion && rafId === 0) {
        prev = performance.now();
        rafId = requestAnimationFrame(loopFn);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (reduceMotion) {
      renderFrame(0.016);
    } else {
      rafId = requestAnimationFrame(loopFn);
    }
    setReady(true);

    const onResize = () => {
      sizeAndCamera();
      if (reduceMotion) renderFrame(0);
    };
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      ro.observe(wrap);
    } else {
      window.addEventListener('resize', onResize);
    }
    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        prev = performance.now();
      });
      io.observe(wrap);
    }

    const onLost = (e) => {
      e.preventDefault();
      onUnavailable?.();
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLost);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', onResize);
      if (io) io.disconnect();
      disposeKit(kit);
      renderer.dispose();
      setReady(false);
    };
  }, [quality, onUnavailable]);

  return (
    <div ref={wrapRef} className={`hero-3d-stage ${ready ? 'is-ready' : ''}`}>
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
