import React from 'react';
import { UnifiedFrameOverlay } from './UnifiedFrameOverlay';

export interface MatrixCodeBorderProps {
  selectedColor?: string;
  children: React.ReactNode;
  borderStyle?: string;
  className?: string;
  vertical?: boolean;
}

export default function MatrixCodeBorder({
  selectedColor,
  children,
  borderStyle,
  className = '',
  vertical = false,
}: MatrixCodeBorderProps) {
  const color = selectedColor || '#22C55E';
  const isActive =
    (borderStyle === undefined || borderStyle === 'matrix' || borderStyle === 'matrix-frame') &&
    color !== 'none';

  if (!isActive) {
    return <div className={`inline-block ${className}`}>{children}</div>;
  }

  return (
    <UnifiedFrameOverlay
      patternId="matrix-frame"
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
