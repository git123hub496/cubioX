import React, { useEffect } from 'react';
import { CubioXIcon } from './CubioXLogo';

interface CubioXBootSplashProps {
  onComplete: () => void;
}

export const CubioXBootSplash: React.FC<CubioXBootSplashProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1250);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onComplete}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#111113] text-[#F4F4F6] select-none cursor-pointer"
      aria-label="CubioX Boot Screen"
    >
      <div className="cx-logo-pop flex flex-col items-center gap-5">
        <div className="relative">
          <div className="absolute inset-0 rounded-[28px] bg-[#FF6B00]/25 blur-2xl scale-125 pointer-events-none" />
          <CubioXIcon size={104} className="relative z-10" />
        </div>
        <div className="text-4xl font-display font-bold tracking-tight">
          Cubio<span className="text-[#FF6B00]">X</span>
        </div>
        <div className="w-40 h-1 rounded-full bg-white/10 overflow-hidden mt-1">
          <div className="h-full w-full bg-[#FF6B00] cx-boot-progress rounded-full" />
        </div>
      </div>
    </div>
  );
};
