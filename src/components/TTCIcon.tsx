import React, { useState } from 'react';
import { TTC_ICON_ARTWORK } from '../lib/demoPeers';

interface TTCIconProps {
  size?: number;
  variant?: 'vector' | 'artwork';
  className?: string;
}

export const TTCIcon: React.FC<TTCIconProps> = ({
  size = 38,
  variant = 'vector',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (variant === 'artwork' && !imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`relative overflow-hidden rounded-[22%] border border-[#00E5CC]/25 bg-[#0B0E13] shrink-0 ${className}`}
      >
        <img
          src={TTC_ICON_ARTWORK}
          alt="Icona ufficiale Tap To Chat TTC"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      aria-label="Icona TTC Tap To Chat"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id="ttc-icon-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#161B24" />
          <stop offset="100%" stopColor="#080A0D" />
        </linearGradient>
        <linearGradient id="ttc-icon-aqua" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6BFFEF" />
          <stop offset="55%" stopColor="#00E5CC" />
          <stop offset="100%" stopColor="#00A695" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#ttc-icon-bg)" />
      <rect
        x="10"
        y="10"
        width="492"
        height="492"
        rx="108"
        fill="none"
        stroke="#00E5CC"
        strokeOpacity="0.22"
        strokeWidth="6"
      />
      {/* Left T */}
      <path d="M96 208 H194 V240 H162 V348 H128 V240 H96 Z" fill="url(#ttc-icon-aqua)" />
      {/* Central Tall T */}
      <path d="M174 160 H314 V194 H262 V384 H226 V194 H174 Z" fill="url(#ttc-icon-aqua)" />
      {/* Geometric C */}
      <path
        d="M388 242 C384 218 364 206 334 206 H292 V348 H334 C366 348 386 334 390 308 H354 C351 317 344 320 332 320 H324 V234 H332 C344 234 351 237 354 242 Z"
        fill="url(#ttc-icon-aqua)"
      />
      {/* Tap / Bluetooth Signal Arcs */}
      <path
        d="M326 174 A32 32 0 0 1 358 206"
        fill="none"
        stroke="url(#ttc-icon-aqua)"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M326 144 A62 62 0 0 1 388 206"
        fill="none"
        stroke="url(#ttc-icon-aqua)"
        strokeWidth="12"
        strokeLinecap="round"
        opacity="0.88"
      />
      <path
        d="M326 114 A92 92 0 0 1 418 206"
        fill="none"
        stroke="url(#ttc-icon-aqua)"
        strokeWidth="12"
        strokeLinecap="round"
        opacity="0.62"
      />
    </svg>
  );
};
