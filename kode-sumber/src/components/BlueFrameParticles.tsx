import React from 'react';

interface BlueFrameParticlesProps {
  density?: 'card' | 'header' | 'tall';
}

interface ParticleSpec {
  id: number;
  left: string;
  size: number;
  kind: 'dot' | 'star';
  delay: string;
  colorClass: string;
}

const TALL_PARTICLES: ParticleSpec[] = [
  { id: 1, left: '6%', size: 5, kind: 'dot', delay: '0s', colorClass: 'text-blue-200/85' },
  { id: 2, left: '52%', size: 11, kind: 'star', delay: '-0.85s', colorClass: 'text-white/80' },
  { id: 3, left: '20%', size: 4, kind: 'dot', delay: '-1.7s', colorClass: 'text-emerald-200/85' },
  { id: 4, left: '78%', size: 10, kind: 'star', delay: '-2.55s', colorClass: 'text-sky-200/85' },
  { id: 5, left: '36%', size: 5, kind: 'dot', delay: '-3.4s', colorClass: 'text-white/75' },
  { id: 6, left: '91%', size: 11, kind: 'star', delay: '-4.25s', colorClass: 'text-blue-100/85' },
  { id: 7, left: '13%', size: 4, kind: 'dot', delay: '-5.1s', colorClass: 'text-emerald-200/80' },
  { id: 8, left: '63%', size: 10, kind: 'star', delay: '-5.95s', colorClass: 'text-white/85' },
  { id: 9, left: '85%', size: 5, kind: 'dot', delay: '-6.8s', colorClass: 'text-sky-200/85' },
  { id: 10, left: '28%', size: 10, kind: 'star', delay: '-7.65s', colorClass: 'text-blue-100/80' },
  { id: 11, left: '70%', size: 4, kind: 'dot', delay: '-8.5s', colorClass: 'text-blue-200/85' },
  { id: 12, left: '44%', size: 9, kind: 'star', delay: '-9.35s', colorClass: 'text-white/75' },
  { id: 13, left: '58%', size: 5, kind: 'dot', delay: '-10.2s', colorClass: 'text-emerald-200/80' },
  { id: 14, left: '16%', size: 9, kind: 'star', delay: '-11.05s', colorClass: 'text-sky-200/80' },
];

const CARD_PARTICLES: ParticleSpec[] = [
  { id: 1, left: '7%', size: 5, kind: 'dot', delay: '0s', colorClass: 'text-blue-200/80' },
  { id: 2, left: '53%', size: 10, kind: 'star', delay: '-0.62s', colorClass: 'text-white/75' },
  { id: 3, left: '22%', size: 4, kind: 'dot', delay: '-1.25s', colorClass: 'text-emerald-200/80' },
  { id: 4, left: '76%', size: 10, kind: 'star', delay: '-1.87s', colorClass: 'text-sky-200/80' },
  { id: 5, left: '38%', size: 5, kind: 'dot', delay: '-2.5s', colorClass: 'text-white/70' },
  { id: 6, left: '90%', size: 11, kind: 'star', delay: '-3.12s', colorClass: 'text-blue-100/80' },
  { id: 7, left: '14%', size: 4, kind: 'dot', delay: '-3.75s', colorClass: 'text-emerald-200/75' },
  { id: 8, left: '61%', size: 9, kind: 'star', delay: '-4.37s', colorClass: 'text-white/80' },
  { id: 9, left: '84%', size: 5, kind: 'dot', delay: '-5s', colorClass: 'text-sky-200/80' },
  { id: 10, left: '30%', size: 10, kind: 'star', delay: '-5.62s', colorClass: 'text-blue-100/75' },
  { id: 11, left: '68%', size: 4, kind: 'dot', delay: '-6.25s', colorClass: 'text-blue-200/85' },
  { id: 12, left: '45%', size: 9, kind: 'star', delay: '-6.87s', colorClass: 'text-white/70' },
];

const HEADER_PARTICLES: ParticleSpec[] = [
  { id: 1, left: '10%', size: 4, kind: 'dot', delay: '0s', colorClass: 'text-blue-200/75' },
  { id: 2, left: '58%', size: 9, kind: 'star', delay: '-0.43s', colorClass: 'text-white/70' },
  { id: 3, left: '26%', size: 4, kind: 'dot', delay: '-0.86s', colorClass: 'text-sky-200/75' },
  { id: 4, left: '75%', size: 9, kind: 'star', delay: '-1.3s', colorClass: 'text-white/70' },
  { id: 5, left: '42%', size: 4, kind: 'dot', delay: '-1.73s', colorClass: 'text-emerald-200/75' },
  { id: 6, left: '91%', size: 8, kind: 'star', delay: '-2.16s', colorClass: 'text-blue-100/70' },
];

export const BlueFrameParticles: React.FC<BlueFrameParticlesProps> = ({ density = 'card' }) => {
  const particles =
    density === 'header'
      ? HEADER_PARTICLES
      : density === 'tall'
        ? TALL_PARTICLES
        : CARD_PARTICLES;

  const duration =
    density === 'header' ? '2.6s' : density === 'tall' ? '11.9s' : '7.5s';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className={`kredika-blue-particle absolute inset-y-0 ${p.colorClass}`}
          style={{
            left: p.left,
            width: `${p.size}px`,
            animationDuration: duration,
            animationDelay: p.delay,
          }}
        >
          <span
            className="block"
            style={{ width: `${p.size}px`, height: `${p.size}px` }}
          >
            {p.kind === 'star' ? (
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full">
                <path d="M12 1.5L14.6 9.4L22.5 12L14.6 14.6L12 22.5L9.4 14.6L1.5 12L9.4 9.4L12 1.5Z" />
              </svg>
            ) : (
              <span className="block w-full h-full rounded-full bg-current shadow-[0_0_8px_rgba(255,255,255,0.55)]" />
            )}
          </span>
        </span>
      ))}
    </div>
  );
};
