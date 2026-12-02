/**
 * ConfettiBurst — Confettis festifs aux couleurs du Congo (#009543, #fbde4a, #dc241f)
 * affichés lors d'une victoire. Respecte prefers-reduced-motion.
 */
const COLORS = ['#009543', '#fbde4a', '#dc241f', '#ffffff'];

export function ConfettiBurst({ active = false }) {
  if (!active) return null;
  return (
    <div className="confetti-layer" aria-hidden="true">
      {Array.from({ length: 24 }).map((_, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${(i * 4.2 + (i % 3) * 2) % 98}%`,
            background: COLORS[i % COLORS.length],
            animationDelay: `${(i % 6) * 0.12}s`,
            animationDuration: `${1.8 + (i % 4) * 0.35}s`,
          }}
        />
      ))}
    </div>
  );
}
