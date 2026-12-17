import React, { useEffect, useRef, useState } from 'react';

export type SplashLogoStage = 'hidden' | 'badge-reveal' | 'ready';

interface SplashIntroProps {
  onPhaseChange?: (stage: SplashLogoStage) => void;
  onFinish: () => void;
}

export const SplashIntro: React.FC<SplashIntroProps> = ({ onPhaseChange, onFinish }) => {
  const [phase, setPhase] = useState<'enter' | 'fly' | 'settle' | 'done'>('enter');
  const [flyTransform, setFlyTransform] = useState<string>('translate3d(0px, 0px, 0) scale(1)');
  const arrowRef = useRef<HTMLDivElement | null>(null);

  const handleCompleteNow = () => {
    onPhaseChange?.('ready');
    setPhase('done');
    onFinish();
  };

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      onPhaseChange?.('ready');
      onFinish();
      return;
    }

    onPhaseChange?.('hidden');

    const flyTimer = window.setTimeout(() => {
      const targetBox = document.getElementById('kredika-navbar-logo');
      const targetSvg = targetBox?.querySelector('svg') ?? targetBox;
      const sourceEl = arrowRef.current;

      if (targetSvg && sourceEl) {
        const targetRect = targetSvg.getBoundingClientRect();
        const sourceRect = sourceEl.getBoundingClientRect();

        const targetCenterX = targetRect.left + targetRect.width / 2;
        const targetCenterY = targetRect.top + targetRect.height / 2;
        const sourceCenterX = sourceRect.left + sourceRect.width / 2;
        const sourceCenterY = sourceRect.top + sourceRect.height / 2;

        const dx = targetCenterX - sourceCenterX;
        const dy = targetCenterY - sourceCenterY;
        const targetScale = sourceRect.width > 0 ? targetRect.width / sourceRect.width : 0.25;

        setFlyTransform(`translate3d(${dx}px, ${dy}px, 0) scale(${targetScale})`);
      } else {
        setFlyTransform('translate3d(-38vw, -42vh, 0) scale(0.25)');
      }
      setPhase('fly');
    }, 1650);

    const revealBadgeTimer = window.setTimeout(() => {
      onPhaseChange?.('badge-reveal');
    }, 2180);

    const settleTimer = window.setTimeout(() => {
      onPhaseChange?.('ready');
      setPhase('settle');
    }, 2580);

    const finishTimer = window.setTimeout(() => {
      setPhase('done');
      onFinish();
    }, 2920);

    return () => {
      window.clearTimeout(flyTimer);
      window.clearTimeout(revealBadgeTimer);
      window.clearTimeout(settleTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinish, onPhaseChange]);

  if (phase === 'done') return null;

  const isFlying = phase === 'fly' || phase === 'settle';

  return (
    <div
      aria-hidden="true"
      onClick={handleCompleteNow}
      className={`fixed inset-0 z-[100] flex items-center justify-center cursor-pointer ${
        isFlying ? 'pointer-events-none' : ''
      }`}
    >
      {/* Fading backdrop layer so arrow remains 100% visible while zooming out to top-left */}
      <div
        className={`absolute inset-0 bg-[#F4F7FB] transition-opacity duration-500 ease-out ${
          isFlying ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Centered Standalone Graphic: Green Line + Blue Arrowhead */}
      <div className="relative z-10 flex items-center justify-center">
        <div
          ref={arrowRef}
          style={{
            transform: isFlying ? flyTransform : 'translate3d(0px, 0px, 0) scale(1)',
            transition: 'transform 1050ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease-out',
          }}
          className={`w-24 h-24 flex items-center justify-center ${
            phase === 'settle' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="w-24 h-24 flex items-center justify-center kredika-splash-sweep">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-24 h-24 drop-shadow-[0_10px_20px_rgba(30,64,175,0.16)]"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* 1. Green rising trend line drawn from bottom-left up to top-right */}
              <polyline
                points="2 17 8.5 10.5 13.5 15.5 22 7"
                pathLength={100}
                stroke="#00A06F"
                className="kredika-arrow-line"
              />
              {/* 2. Blue arrowhead wings extending out from tip right after line reaches top */}
              <path
                d="M 22 7 L 16 7"
                pathLength={100}
                stroke="#3B82F6"
                className="kredika-arrow-head"
              />
              <path
                d="M 22 7 L 22 13"
                pathLength={100}
                stroke="#3B82F6"
                className="kredika-arrow-head"
              />
            </svg>
          </div>
        </div>

        {/* Wordmark positioned below center */}
        <div
          className={`absolute top-full mt-3 whitespace-nowrap text-center transition-all duration-300 ${
            isFlying ? 'opacity-0 translate-y-1' : 'opacity-100 kredika-splash-label'
          }`}
        >
          <div className="text-2xl font-extrabold tracking-tight text-[#0E234E]">
            Kredika
          </div>
          <div className="text-xs font-semibold text-[#00A06F] mt-0.5">
            Solusi Keuangan UMKM
          </div>
        </div>
      </div>
    </div>
  );
};
