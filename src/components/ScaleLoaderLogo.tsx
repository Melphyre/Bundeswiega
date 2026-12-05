import React, { useEffect, useRef, useState } from 'react';

interface ScaleLoaderLogoProps {
  src: string;
  alt: string;
  className?: string;
  showLabel?: boolean;
}

export const ScaleLoaderLogo: React.FC<ScaleLoaderLogoProps> = ({
  src,
  alt,
  className = '',
  showLabel = true,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [sweepActive, setSweepActive] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const triggeredRef = useRef(false);

  const triggerLoaded = () => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    setLoaded(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setSweepActive(true);
      });
    });
  };

  useEffect(() => {
    triggeredRef.current = false;
    setLoaded(false);
    setSweepActive(false);

    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      triggerLoaded();
    }
  }, [src]);

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-full ${className}`}
    >
      {/* Waage-Ladeanimation solange das Logo noch lädt */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex flex-col items-center justify-center rounded-full border-2 border-amber-300/45 bg-gradient-to-b from-teal-800/90 to-slate-900/90 transition-opacity duration-500 ${
          loaded ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <svg
          viewBox="0 0 120 120"
          className="h-3/5 w-3/5 text-amber-200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Standfuß & Säule */}
          <path
            d="M42 98H78M60 32V98M48 98L60 84L72 98"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Pendelnder Waagebalken + Schalen */}
          <g className="origin-[60px_42px] animate-[scaleTilt_1.8s_ease-in-out_infinite]">
            <line
              x1="28"
              y1="42"
              x2="92"
              y2="42"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="60" cy="42" r="4" fill="#fde047" />

            {/* Linke Waagschale */}
            <path
              d="M28 42L18 66H38L28 42Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeOpacity="0.65"
            />
            <path
              d="M15 66C15 73 21 77 28 77C35 77 41 73 41 66H15Z"
              fill="#2dd4bf"
              fillOpacity="0.35"
              stroke="currentColor"
              strokeWidth="2.5"
            />

            {/* Rechte Waagschale */}
            <path
              d="M92 42L82 66H102L92 42Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeOpacity="0.65"
            />
            <path
              d="M79 66C79 73 85 77 92 77C99 77 105 73 105 66H79Z"
              fill="#fbbf24"
              fillOpacity="0.35"
              stroke="currentColor"
              strokeWidth="2.5"
            />
          </g>
        </svg>
        {showLabel && (
          <span className="mt-1 text-[10px] font-semibold tracking-wider text-amber-200/80 uppercase">
            Wird gewogen…
          </span>
        )}
      </div>

      {/* Eigentliches Logo mit weicher Einblendung */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onLoad={triggerLoaded}
        onError={() => setLoaded(true)}
        className={`h-full w-full object-contain transition-all duration-500 ease-out ${
          loaded ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
        }`}
      />

      {/* Weicher Licht-Sweep beim Erscheinen des Logos */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-amber-100/45 to-transparent transition-transform duration-700 ease-out ${
          sweepActive ? 'translate-x-[360%]' : 'translate-x-0'
        }`}
      />

      <style>{`
        @keyframes scaleTilt {
          0%, 100% { transform: rotate(-9deg); }
          50% { transform: rotate(9deg); }
        }
      `}</style>
    </div>
  );
};

export default ScaleLoaderLogo;
