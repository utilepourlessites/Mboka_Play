import { useMemo } from 'react';
import { BoardGeometry } from '../engine/BoardGeometry.js';

/**
 * BoardThumbnail — Vignette SVG du VÉRITABLE terrain d'un jeu, dessinée à partir de
 * la même géométrie que le moteur (BoardGeometry). Aucune image générique.
 */
export function BoardThumbnail({ boardType = 'B', sand = false, highlightDoubles = false, size = 64 }) {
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
