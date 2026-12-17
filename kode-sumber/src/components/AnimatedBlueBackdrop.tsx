import React from 'react';
import { BlueFrameParticles } from './BlueFrameParticles';

interface AnimatedBlueBackdropProps {
  density?: 'card' | 'header' | 'tall';
}

export const AnimatedBlueBackdrop: React.FC<AnimatedBlueBackdropProps> = ({
  density = 'header',
}) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 overflow-hidden select-none"
  >
    <div className="kredika-nav-pattern absolute -inset-12 opacity-30" />
    <div className="kredika-nav-sheen absolute inset-0 opacity-75" />
    <BlueFrameParticles density={density} />
  </div>
);
