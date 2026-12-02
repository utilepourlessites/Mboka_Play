import { useEffect, useRef } from 'react';
import { AvatarRenderer } from '../renderers/AvatarRenderer.js';

/**
 * MiniGameStage — Scène unifiée 2D (AvatarRenderer) & 3D (Three.js + CourtyardKit)
 * pour Awalé, Nzango, Billes/Mboté et Élastique/Corde.
 * Chaque jeu dispose de ses véritables personnages 2D et 3D dans la cour congolaise.
 */
export function MiniGameStage({
  gameId,
  mode = '3d',
  profile = {},
  sceneState = {},
  height = 178,
  onFallback2D,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef(sceneState);
  stateRef.current = sceneState;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;

    let cancelled = false;
    let rafId = 0;

    // -------------------------------------------------------------------------
    // MODE 2D PERFORMANCE (Canvas + AvatarRenderer)
    // -------------------------------------------------------------------------
    if (mode === '2d') {
      const ctx = canvas.getContext('2d');
      const av1 = new AvatarRenderer();
      const av2 = new AvatarRenderer();
      let prev = performance.now();
      let t = 0;

      const resize2D = () => {
        const rect = wrap.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(120, Math.round(rect.width * dpr));
        canvas.height = Math.max(100, Math.round(rect.height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize2D();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize2D) : null;
      if (ro) ro.observe(wrap);

      const p1 = {
        name: profile.pseudo || 'Joueur',
        color: profile.jerseyColor || '#009543',
        hairStyle: profile.hairStyle || 'afro',
        outfit: profile.outfit || 'school',
        barefoot: profile.barefoot !== undefined ? profile.barefoot : true,
        supportFoot: profile.supportFoot || 'right',
      };
      const p2 = {
        name: 'Adversaire',
        color: '#dc241f',
        hairStyle: 'puffs',
        outfit: 'wax',
        barefoot: true,
        supportFoot: 'left',
      };

      const draw2D = (now) => {
        if (cancelled) return;
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        t += dt;

        if (!document.hidden) {
          const rect = wrap.getBoundingClientRect();
          const W = rect.width || 360;
          const H = rect.height || height;
          ctx.clearRect(0, 0, W, H);

          // Ciel & terre rouge
          const sky = ctx.createLinearGradient(0, 0, 0, H * 0.42);
          sky.addColorStop(0, '#74c0fc');
          sky.addColorStop(1, '#f0c89a');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, W, H * 0.42);
          ctx.fillStyle = '#c0622f';
          ctx.fillRect(0, H * 0.42, W, H * 0.58);

          const st = stateRef.current || {};
          const mockBoard = { view: { cos: 1, sin: 0, scale: 68 }, boardToScreen: (bx, by) => ({ x: bx, y: by }) };

          if (gameId === 'awale') {
            // Plateau 2x6 au centre entre 2 personnages
            const bw = Math.min(168, W * 0.44);
            const bh = 54;
            const bx = (W - bw) / 2;
            const by = H * 0.54;
            ctx.fillStyle = '#8b4d1e';
            ctx.strokeStyle = '#fbde4a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, 10);
            ctx.fill();
            ctx.stroke();
            for (let r = 0; r < 2; r++) {
              for (let c = 0; c < 6; c++) {
                ctx.beginPath();
                ctx.arc(bx + (bw / 6) * (c + 0.5), by + (bh / 2) * (r + 0.5), 6.5, 0, Math.PI * 2);
                ctx.fillStyle = '#4a2810';
                ctx.fill();
              }
            }
            av1.draw(ctx, mockBoard, { x: W * 0.17, y: H * 0.78, dirBx: 1, dirBy: 0, onOneFoot: false, idlePhase: t * 3, celebrateT: st.celebrate ? 0.6 : 0 }, p1, { active: false, power: 0, angleBoard: 0 }, 'THROW', dt);
            av2.draw(ctx, mockBoard, { x: W * 0.83, y: H * 0.78, dirBx: -1, dirBy: 0, onOneFoot: false, idlePhase: t * 3 + 1.5, celebrateT: 0 }, p2, { active: false, power: 0, angleBoard: 0 }, 'THROW', dt);
          } else if (gameId === 'nzango') {
            ctx.strokeStyle = '#fbde4a';
            ctx.setLineDash([6, 5]);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(W / 2, H * 0.46);
            ctx.lineTo(W / 2, H * 0.94);
            ctx.stroke();
            ctx.setLineDash([]);
            const hopT = (t * 1.4) % 1;
            av1.draw(ctx, mockBoard, { x: W * 0.34, y: H * 0.76, dirBx: 1, dirBy: 0, onOneFoot: true, hopping: true, hopT, idlePhase: t * 4, celebrateT: st.celebrate ? 0.6 : 0 }, p1, { active: false, power: 0, angleBoard: 0 }, 'HOP', dt);
            av2.draw(ctx, mockBoard, { x: W * 0.66, y: H * 0.76, dirBx: -1, dirBy: 0, onOneFoot: true, hopping: true, hopT: (hopT + 0.5) % 1, idlePhase: t * 4 + 1, celebrateT: 0 }, p2, { active: false, power: 0, angleBoard: 0 }, 'HOP', dt);
          } else if (gameId === 'mbote') {
            const cx = W * 0.58;
            const cy = H * 0.72;
            const r = Math.min(W, H) * 0.22;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,248,232,0.14)';
            ctx.fill();
            ctx.strokeStyle = '#fff6e6';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ['#fbde4a', '#009543', '#dc241f', '#1d64d8'].forEach((col, i) => {
              const a = (i / 4) * Math.PI * 2 + t * 0.2;
              ctx.beginPath();
              ctx.arc(cx + Math.cos(a) * r * 0.38, cy + Math.sin(a) * r * 0.38, 5, 0, Math.PI * 2);
              ctx.fillStyle = col;
              ctx.fill();
            });
            av1.draw(ctx, mockBoard, { x: W * 0.24, y: H * 0.78, dirBx: 1, dirBy: 0, onOneFoot: false, idlePhase: t * 3, celebrateT: st.celebrate ? 0.6 : 0 }, p1, { active: false, power: 0, angleBoard: 0 }, 'THROW', dt);
          } else {
            // Élastique / Corde : 2 enfants tiennent la corde, le joueur saute au centre
            const swing = Math.sin(t * 4.2) * 26;
            ctx.strokeStyle = '#fbde4a';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(W * 0.22, H * 0.66);
            ctx.quadraticCurveTo(W * 0.5, H * 0.66 + swing, W * 0.78, H * 0.66);
            ctx.stroke();
            const hopT = (t * 1.4) % 1;
            av2.draw(ctx, mockBoard, { x: W * 0.16, y: H * 0.78, dirBx: 1, dirBy: 0, onOneFoot: false, idlePhase: t * 3 }, p2, { active: false, power: 0, angleBoard: 0 }, 'THROW', dt);
            av1.draw(ctx, mockBoard, { x: W * 0.5, y: H * 0.78, dirBx: 1, dirBy: 0, onOneFoot: st.expected !== '2 pieds', hopping: true, hopT, idlePhase: t * 4, celebrateT: st.celebrate ? 0.6 : 0 }, p1, { active: false, power: 0, angleBoard: 0 }, 'HOP', dt);
            av2.draw(ctx, mockBoard, { x: W * 0.84, y: H * 0.78, dirBx: -1, dirBy: 0, onOneFoot: false, idlePhase: t * 3 + 1 }, p2, { active: false, power: 0, angleBoard: 0 }, 'THROW', dt);
          }
        }
        rafId = requestAnimationFrame(draw2D);
      };
      rafId = requestAnimationFrame(draw2D);
      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        if (ro) ro.disconnect();
      };
    }

    // -------------------------------------------------------------------------
    // MODE 3D (Three.js + CourtyardKit chargé à la demande)
    // -------------------------------------------------------------------------
    let renderer = null;
    let kit = null;
    let ro = null;

    Promise.all([import('three'), import('../renderers/CourtyardKit.js')])
      .then(([THREE, kitMod]) => {
        if (cancelled) return;
        const { CourtyardKit, animatePerson, disposeKit, SKIN_TONES } = kitMod;
        try {
          renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
        } catch (_) {
          onFallback2D?.();
          return;
        }
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;

        kit = new CourtyardKit('medium');
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x8fd3ff);
        scene.fog = new THREE.Fog(0xf0c89a, 12, 28);
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);

        scene.add(new THREE.HemisphereLight(0xfff3dc, 0x9a5a2e, 0.95));
        const sun = new THREE.DirectionalLight(0xffe2b0, 1.45);
        sun.position.set(-4, 8, 6);
        sun.castShadow = true;
        scene.add(sun);

        const ground = kit.mesh(
          new THREE.CircleGeometry(18, 32),
          kit.mat(0xffffff, { roughness: 0.94, map: kit.groundTexture('#c0622f') }),
          { cast: false, receive: true }
        );
        ground.rotation.x = -Math.PI / 2;
        scene.add(ground);

        // Décor de fond : 2 maisons + 2 palmiers
        const h1 = kit.house({ w: 2.8, h: 1.9, d: 2.1, wall: 0xd98a55, roof: 0x8a8f94, shutter: 0x0f766e, veranda: true });
        h1.position.set(-3.2, 0, -5.2);
        h1.rotation.y = 0.35;
        const h2 = kit.house({ w: 2.8, h: 1.9, d: 2.1, wall: 0xe8c79b, roof: 0x7c5a3c, shutter: 0xdc241f, veranda: true });
        h2.position.set(3.4, 0, -5.0);
        h2.rotation.y = -0.35;
        const palm1 = kit.palm(3.2, 0.12);
        palm1.position.set(-4.6, 0, -2.5);
        const palm2 = kit.palm(3.4, -0.1);
        palm2.position.set(4.6, 0, -2.4);
        scene.add(h1, h2, palm1, palm2);

        const jerseyHex = new THREE.Color(profile.jerseyColor || '#009543').getHex();
        const p1 = kit.person({
          skin: SKIN_TONES[1],
          shirt: jerseyHex,
          bottom: 0x1e293b,
          hair: profile.hairStyle || 'afro',
          dress: profile.outfit === 'wax',
          wax: profile.outfit === 'wax',
        });
        const p2 = kit.person({
          skin: SKIN_TONES[2],
          shirt: 0xdc241f,
          bottom: 0xfbde4a,
          hair: 'puffs',
          dress: true,
          wax: true,
        });
        scene.add(p1.group, p2.group);

        let ropeMesh = null;
        let awalePitSeeds = null;
        if (gameId === 'awale') {
          const bench = kit.bench(1.9);
          bench.position.set(0, 0, 0);
          const board = kit.mesh(new THREE.BoxGeometry(1.42, 0.1, 0.5), kit.mat(0x753c18, { roughness: 0.7 }));
          board.position.set(0, 0.48, 0);
          const pitMat = kit.mat(0x3d1f0d, { roughness: 0.9 });
          // Greniers latéraux (gauche et droite)
          for (const gx of [-0.61, 0.61]) {
            const store = kit.mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.025, 12), pitMat, { cast: false });
            store.scale.set(0.85, 1, 1.8);
            store.position.set(gx, 0.53, 0);
            scene.add(store);
          }
          const seedMat = kit.mat(0xe6d5bc, { roughness: 0.45 });
          const seedGeo = kit.geo(new THREE.SphereGeometry(0.02, 6, 6));
          awalePitSeeds = Array.from({ length: 12 }, () => []);
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < 6; c++) {
              const px = -0.42 + c * 0.168;
              const pz = r === 0 ? -0.12 : 0.12;
              const pit = kit.mesh(new THREE.CylinderGeometry(0.064, 0.055, 0.02, 10), pitMat, { cast: false });
              pit.position.set(px, 0.53, pz);
              scene.add(pit);
              const idx = r === 0 ? 11 - c : c;
              for (let s = 0; s < 8; s++) {
                const seed = new THREE.Mesh(seedGeo, seedMat);
                const a = (s / 8) * Math.PI * 2;
                seed.position.set(px + Math.cos(a) * 0.026, 0.545 + Math.floor(s / 5) * 0.02, pz + Math.sin(a) * 0.026);
                scene.add(seed);
                awalePitSeeds[idx].push(seed);
              }
            }
          }
          scene.add(bench, board);
          p1.group.position.set(0, 0, 0.8);
          p1.group.lookAt(0, 0, 0);
          p2.group.position.set(0, 0, -0.8);
          p2.group.lookAt(0, 0, 0);
        } else if (gameId === 'nzango') {
          const line = kit.mesh(new THREE.BoxGeometry(0.05, 0.012, 2.2), kit.mat(0xfbde4a), { cast: false });
          line.position.set(0, 0.008, 0);
          scene.add(line);
          p1.group.position.set(-0.72, 0, 0.15);
          p1.group.lookAt(0.72, 0, 0.15);
          p2.group.position.set(0.72, 0, 0.15);
          p2.group.lookAt(-0.72, 0, 0.15);
        } else if (gameId === 'mbote') {
          const ring = kit.mesh(new THREE.RingGeometry(0.76, 0.82, 28), kit.mat(0xfff6e6, { side: THREE.DoubleSide }), { cast: false });
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(0.35, 0.01, 0);
          scene.add(ring);
          [0xfbde4a, 0x009543, 0xdc241f, 0x1d64d8].forEach((col, i) => {
            const m = kit.mesh(new THREE.SphereGeometry(0.075, 10, 10), kit.mat(col, { roughness: 0.3 }));
            const a = (i / 4) * Math.PI * 2;
            m.position.set(0.35 + Math.cos(a) * 0.25, 0.075, Math.sin(a) * 0.25);
            scene.add(m);
          });
          p1.group.position.set(-0.9, 0, 0.2);
          p1.group.lookAt(0.35, 0, 0);
          p2.group.position.set(1.5, 0, -0.4);
          p2.group.lookAt(0.35, 0, 0);
        } else {
          // Élastique / Corde
          const p3 = kit.person({ skin: SKIN_TONES[0], shirt: 0x1d64d8, bottom: 0x1e293b, hair: 'short' });
          scene.add(p3.group);
          p2.group.position.set(-1.35, 0, 0);
          p2.group.lookAt(0, 0, 0);
          p3.group.position.set(1.35, 0, 0);
          p3.group.lookAt(0, 0, 0);
          p1.group.position.set(0, 0, 0);
          p1.group.lookAt(0, 0, 1);
          ropeMesh = kit.mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.6, 6), kit.mat(0xfbde4a), { cast: false });
          ropeMesh.rotation.z = Math.PI / 2;
          ropeMesh.position.set(0, 0.35, 0);
          scene.add(ropeMesh);
        }

        const sizeCam = () => {
          const rect = wrap.getBoundingClientRect();
          if (rect.width < 10 || rect.height < 10) return;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          renderer.setSize(rect.width, rect.height, false);
          camera.aspect = rect.width / rect.height;
          camera.updateProjectionMatrix();
        };
        sizeCam();
        ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sizeCam) : null;
        if (ro) ro.observe(wrap);

        let prev = performance.now();
        let t = 0;
        const loop3D = (now) => {
          if (cancelled) return;
          const dt = Math.min(0.05, (now - prev) / 1000);
          prev = now;
          t += dt;

          if (!document.hidden) {
            const st = stateRef.current || {};
            const sway = Math.sin(t * 0.35) * 0.22;
            camera.position.set(Math.sin(sway) * 3.8, 2.1, Math.cos(sway) * 3.8);
            camera.lookAt(0, 0.55, 0);

            if (gameId === 'awale') {
              animatePerson(p1.rig, st.celebrate ? 'cheer' : st.activePlayer === 0 ? 'clap' : 'idle', t, 0);
              animatePerson(p2.rig, st.activePlayer === 1 ? 'clap' : 'idle', t, 1.4);
              if (awalePitSeeds) {
                const pits = st.pits || [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
                for (let idx = 0; idx < 12; idx++) {
                  const visCount = Math.min(8, pits[idx] ?? 0);
                  const arr = awalePitSeeds[idx];
                  for (let s = 0; s < arr.length; s++) arr[s].visible = s < visCount;
                }
              }
            } else if (gameId === 'nzango') {
              animatePerson(p1.rig, st.celebrate ? 'cheer' : 'hop', t, 0);
              animatePerson(p2.rig, 'hop', t, 1.2);
            } else if (gameId === 'mbote') {
              animatePerson(p1.rig, st.celebrate ? 'cheer' : 'idle', t, 0);
              animatePerson(p2.rig, st.celebrate ? 'clap' : 'wave', t, 1.1);
            } else {
              animatePerson(p1.rig, st.celebrate ? 'cheer' : st.expected === '2 pieds' ? 'twoFeet' : 'hop', t, 0);
              animatePerson(p2.rig, 'clap', t, 0.4);
              if (ropeMesh) ropeMesh.position.y = 0.25 + Math.abs(Math.sin(t * 4.2)) * 0.45;
            }
            renderer.render(scene, camera);
          }
          rafId = requestAnimationFrame(loop3D);
        };
        rafId = requestAnimationFrame(loop3D);
      })
      .catch(() => {
        if (!cancelled) onFallback2D?.();
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (kit) {
        import('../renderers/CourtyardKit.js').then(({ disposeKit }) => disposeKit(kit)).catch(() => {});
      }
      if (renderer) {
        renderer.dispose();
        if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
      }
    };
  }, [gameId, mode, profile.jerseyColor, profile.hairStyle, profile.outfit, profile.barefoot, profile.supportFoot, profile.pseudo, height, onFallback2D]);

  return (
    <div
      ref={wrapRef}
      style={{
        width: '100%',
        height: `${height}px`,
        borderRadius: '14px',
        overflow: 'hidden',
        border: '2px solid #c47b42',
        background: '#b9582a',
        position: 'relative',
      }}
    >
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} aria-label={`Scène ${mode.toUpperCase()} avec personnages pour ${gameId}`} />
      <span
        style={{
          position: 'absolute',
          top: 7,
          left: 7,
          background: 'rgba(20, 14, 10, 0.75)',
          color: '#fbde4a',
          fontSize: '0.68rem',
          fontWeight: 800,
          padding: '2px 8px',
          borderRadius: '999px',
        }}
      >
        {mode === '3d' ? '🧊 Personnages 3D' : '🎨 Personnages 2D'}
      </span>
    </div>
  );
}
