import { useMemo } from 'react';
import { BoardGeometry } from '../engine/BoardGeometry.js';

/**
 * BoardThumbnail — Vignette SVG du VÉRITABLE terrain d'un jeu, dessinée à partir de
 * la même géométrie que le moteur (BoardGeometry). Aucune image générique.
 */
export function BoardThumbnail({ boardType = 'B', sand = false, highlightDoubles = false, size = 64 }) {
  if (boardType === 'NZANGO') {
    return (
      <svg className="board-thumb" viewBox="0 0 100 64" width={size} height={size} aria-hidden="true" style={{ background: '#b9582a' }}>
        <line x1="50" y1="8" x2="50" y2="56" stroke="#fbde4a" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="28" cy="32" r="11" fill="#009543" stroke="#fff6e6" strokeWidth="2" />
        <circle cx="72" cy="32" r="11" fill="#dc241f" stroke="#fff6e6" strokeWidth="2" />
        <text x="28" y="36" textAnchor="middle" fontSize="11" fill="#fff">🦶</text>
        <text x="72" y="36" textAnchor="middle" fontSize="11" fill="#fff">🦶</text>
      </svg>
    );
  }
  if (boardType === 'MBOTE') {
    return (
      <svg className="board-thumb" viewBox="0 0 100 64" width={size} height={size} aria-hidden="true" style={{ background: '#b9582a' }}>
        <circle cx="50" cy="32" r="22" fill="rgba(255,248,232,0.12)" stroke="#fff6e6" strokeWidth="2.5" />
        <circle cx="50" cy="32" r="4.5" fill="#fbde4a" stroke="#241711" strokeWidth="1" />
        <circle cx="40" cy="24" r="4.5" fill="#009543" stroke="#241711" strokeWidth="1" />
        <circle cx="60" cy="24" r="4.5" fill="#dc241f" stroke="#241711" strokeWidth="1" />
        <circle cx="42" cy="41" r="4.5" fill="#1d64d8" stroke="#241711" strokeWidth="1" />
        <circle cx="58" cy="41" r="4.5" fill="#e67628" stroke="#241711" strokeWidth="1" />
      </svg>
    );
  }
  if (boardType === 'CORDE') {
    return (
      <svg className="board-thumb" viewBox="0 0 100 64" width={size} height={size} aria-hidden="true" style={{ background: '#137a63' }}>
        <path d="M 10 24 Q 50 48 90 24" fill="none" stroke="#fbde4a" strokeWidth="3" />
        <path d="M 10 40 Q 50 18 90 40" fill="none" stroke="#fff6e6" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="50" cy="32" r="8" fill="#dc241f" stroke="#fbde4a" strokeWidth="2" />
      </svg>
    );
  }
  if (boardType === 'AWALE') {
    return (
      <svg
        className="board-thumb"
        viewBox="0 0 100 64"
        width={size}
        height={size}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        style={{ background: '#7c4420' }}
      >
        <rect x="4" y="8" width="92" height="48" rx="10" fill="#9a5628" stroke="#fbde4a" strokeWidth="2.5" />
        {[0, 1].map((row) =>
          [0, 1, 2, 3, 4, 5].map((col) => {
            const cx = 14 + col * 14.4;
            const cy = 22 + row * 20;
            return (
              <g key={`${row}_${col}`}>
                <circle cx={cx} cy={cy} r="5.5" fill="#4a2810" stroke="#c47b42" strokeWidth="1" />
                <circle cx={cx - 1.5} cy={cy - 1.2} r="1.4" fill="#e6d5bc" />
                <circle cx={cx + 1.6} cy={cy - 1.2} r="1.4" fill="#d8b98a" />
                <circle cx={cx - 1.4} cy={cy + 1.5} r="1.4" fill="#f4e8d4" />
                <circle cx={cx + 1.5} cy={cy + 1.5} r="1.4" fill="#e6d5bc" />
              </g>
            );
          })
        )}
      </svg>
    );
  }

  const geo = useMemo(() => new BoardGeometry(boardType), [boardType]);
  const b = geo.bounds;
  const pad = 0.12;
  const vb = `${b.minX - pad} ${b.minY - pad} ${b.w + pad * 2} ${b.h + pad * 2}`;
  const stroke = sand ? '#5c401e' : '#fff6e6';
  const ground = sand ? '#d9bf8c' : '#b9582a';
  const doubles = new Set(boardType === 'B' && highlightDoubles ? [4, 5, 7, 8] : []);
  const ez = geo.exitZone;
  const sz = geo.startZone;

  return (
    <svg
      className="board-thumb"
      viewBox={vb}
      width={size}
      height={size}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      style={{ background: ground }}
    >
      <rect x={sz.x} y={sz.y} width={sz.w} height={sz.h} rx="0.08" fill="rgba(0,149,67,0.45)" />
      {ez.shape === 'semicircle' ? (
        <path
          d={`M ${ez.arcCx - ez.radius} ${ez.arcCy} A ${ez.radius} ${ez.radius} 0 0 1 ${ez.arcCx + ez.radius} ${ez.arcCy} Z`}
          fill="rgba(251,222,74,0.5)"
          stroke={stroke}
          strokeWidth="0.06"
        />
      ) : (
        <rect x={ez.x} y={ez.y} width={ez.w} height={ez.h} rx="0.08" fill="rgba(251,222,74,0.5)" />
      )}
      {geo.cells.map((c) => (
        <g key={c.id}>
          <rect
            x={c.x}
            y={c.y}
            width={c.w}
            height={c.h}
            fill={doubles.has(c.id) ? 'rgba(251,222,74,0.22)' : 'rgba(255,255,255,0.06)'}
            stroke={stroke}
            strokeWidth="0.06"
          />
          <text
            x={c.cx}
            y={c.cy + 0.16}
            textAnchor="middle"
            fontSize="0.5"
            fontWeight="900"
            fill={stroke}
            fontFamily="Fredoka, sans-serif"
          >
            {c.id}
          </text>
        </g>
      ))}
    </svg>
  );
}
