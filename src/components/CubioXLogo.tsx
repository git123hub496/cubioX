import React from 'react';

interface CubioXLogoProps {
  size?: number;
  className?: string;
}

export const CubioXIcon: React.FC<CubioXLogoProps> = ({ size = 36, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 128 128"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="CubioX"
  >
    <rect width="128" height="128" rx="28" fill="#18181C" />
    <rect
      x="3"
      y="3"
      width="122"
      height="122"
      rx="25"
      stroke="var(--cx-accent, #FF6B00)"
      strokeOpacity="0.45"
      strokeWidth="2.5"
    />
    {/* Top face */}
    <path d="M64 18L104 41L64 64L24 41L64 18Z" fill="var(--cx-accent-light, #FF8E3C)" />
    {/* Left face */}
    <path d="M24 41L64 64V110L24 87V41Z" fill="var(--cx-accent, #FF6B00)" />
    {/* Right face */}
    <path d="M104 41L64 64V110L104 87V41Z" fill="var(--cx-accent-dark, #CC5200)" />
    {/* Edge highlights */}
    <path
      d="M64 18L104 41V87L64 110L24 87V41L64 18Z"
      stroke="#FFFFFF"
      strokeOpacity="0.32"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M24 41L64 64L104 41M64 64V110"
      stroke="#111113"
      strokeOpacity="0.28"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Minimal geometric X emblem */}
    <path
      d="M44 48L84 80M84 48L44 80"
      stroke="#111113"
      strokeWidth="12"
      strokeLinecap="round"
    />
    <path
      d="M44 48L84 80M84 48L44 80"
      stroke="#FFFFFF"
      strokeWidth="5.5"
      strokeLinecap="round"
    />
  </svg>
);

export const CubioXWordmark: React.FC<{ iconSize?: number; textClassName?: string }> = ({
  iconSize = 32,
  textClassName = 'text-xl',
}) => (
  <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
    <CubioXIcon size={iconSize} className="shrink-0" />
    <span
      className={`font-display font-bold tracking-tight text-[#111113] dark:text-[#F4F4F6] ${textClassName}`}
    >
      Cubio<span className="text-[var(--cx-accent)]">X</span>
    </span>
  </span>
);
