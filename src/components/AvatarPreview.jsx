import { useEffect, useRef } from 'react';
import { AvatarRenderer } from '../renderers/AvatarRenderer.js';

/**
 * AvatarPreview — Aperçu animé en direct de l'avatar du joueur dans Mon Profil.
 */
export function AvatarPreview({ hairStyle, jerseyColor, outfit = 'school', barefoot = true, supportFoot, pseudo }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const renderer = new AvatarRenderer();

    const mockBoard = {
      view: { cos: 1, sin: 0, scale: 96 },
      boardToScreen: () => ({ x: 64, y: 88 }),
    };

    let rafId = 0;
    let prev = performance.now();
    let t = 0;

    const loop = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      t += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== 128 * dpr) {
        canvas.width = 128 * dpr;
        canvas.height = 112 * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, 128, 112);

      // Subtle warm spotlight
      const grad = ctx.createRadialGradient(64, 62, 10, 64, 62, 54);
      grad.addColorStop(0, 'rgba(244, 193, 69, 0.18)');
      grad.addColorStop(1, 'rgba(244, 193, 69, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 112);

      const mockAvatar = {
        x: 0,
        y: 0,
        dirBx: 1,
        dirBy: 0,
        onOneFoot: false,
        idlePhase: t * 3.2,
        hopping: false,
        hopT: 0,
        landSquashT: 0,
        kickT: 0,
        throwT: 0,
        celebrateT: 0,
      };

      const mockPlayer = {
        name: pseudo || 'Joueur',
        color: jerseyColor,
        hairStyle,
        jerseyColor,
        outfit,
        barefoot,
        supportFoot,
      };

      renderer.draw(ctx, mockBoard, mockAvatar, mockPlayer, { active: false, power: 0, angleBoard: 0 }, 'THROW', dt);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [hairStyle, jerseyColor, outfit, barefoot, supportFoot, pseudo]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-input)',
        border: '1px solid var(--border-soft)',
        borderRadius: '14px',
        padding: '8px 12px',
        marginBottom: '12px',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: '128px', height: '112px', display: 'block' }}
        aria-label="Aperçu de l'avatar"
      />
      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold)', marginTop: '2px' }}>
        {pseudo?.trim() || 'Joueur'} • Pied {supportFoot === 'left' ? 'gauche' : 'droit'}
      </div>
    </div>
  );
}
