'use client';

const COLORS = ['#f97316', '#fbbf24', '#22c55e', '#38bdf8', '#f43f5e', '#ffffff'];

const PIECES = Array.from({ length: 42 }, (_, i) => ({
  id: i,
  left: `${(i * 2.4 + (i % 5) * 1.7) % 100}%`,
  color: COLORS[i % COLORS.length],
  size: 6 + (i % 4) * 3,
  delay: `${(i % 7) * 0.08}s`,
  dur: `${1.8 + (i % 5) * 0.28}s`,
  round: i % 3 === 0,
}));

export function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-[90]" aria-hidden="true">
      {PIECES.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: p.round ? `${p.size}px` : `${p.size * 0.55}px`,
            borderRadius: p.round ? '9999px' : '2px',
            backgroundColor: p.color,
            ['--delay' as string]: p.delay,
            ['--dur' as string]: p.dur,
          }}
        />
      ))}
    </div>
  );
}