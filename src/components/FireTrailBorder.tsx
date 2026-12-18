import React from 'react';
import { UnifiedFrameOverlay } from './UnifiedFrameOverlay';

export interface FireTrailBorderProps {
  selectedColor?: string;
  children: React.ReactNode;
  borderStyle?: string;
  className?: string;
  vertical?: boolean;
}

export default function FireTrailBorder({
  selectedColor,
  children,
  borderStyle,
  className = '',
  vertical = false
}: FireTrailBorderProps) {
  const color = selectedColor || '#F97316';
  const isActive =
    (borderStyle === undefined ||
      borderStyle === 'fire' ||
      borderStyle === 'flame' ||
      borderStyle === 'flamme') &&
    color !== 'none';

  if (!isActive) {
    return (
      <div className={`relative bg-slate-950 rounded-xl ${vertical ? 'px-2 py-1.5' : 'px-6 py-3.5'} border border-slate-800 text-white font-bold ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <UnifiedFrameOverlay
      patternId="flame"
      colorHex={color}
      shape="rect"
      vertical={vertical}
      className={className}
      innerClassName={`bg-slate-950 ${vertical ? 'px-2 py-1.5' : 'px-6 py-3.5'} text-white font-bold`}
    >
      {children}
    </UnifiedFrameOverlay>
  );
}
