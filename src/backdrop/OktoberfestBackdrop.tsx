import React from 'react';

interface Props {
  visible: boolean;
  isDarkMode?: boolean;
}

const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

const OKTOBERFEST_GROUND_URL =
  viteEnv?.VITE_OKTOBERFEST_GROUND_URL?.trim() || `${DEFAULT_BLOB_BASE}/img/Wiesen_ground.png`;

// Symmetrische Lichterkette (oben, nah an der Navbar):
// M-10,10 Q360,44 720,16 Q1080,44 1450,10
function evalQuad(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  t: number
): [number, number] {
  const mt = 1 - t;
  return [
    mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
    mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
  ];
}

const LIGHT_LEFT: [[number, number], [number, number], [number, number]] = [
  [-10, 10],
  [360, 44],
  [720, 16],
];
const LIGHT_RIGHT: [[number, number], [number, number], [number, number]] = [
  [720, 16],
  [1080, 44],
  [1450, 10],
];

const PENNANT_LEFT: [[number, number], [number, number], [number, number]] = [
  [-10, 42],
  [360, 102],
  [720, 50],
];
const PENNANT_RIGHT: [[number, number], [number, number], [number, number]] = [
  [720, 50],
  [1080, 102],
  [1450, 42],
];

const BULBS: Array<{ cx: number; cy: number }> = [
  ...[0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((t) => {
    const [cx, cy] = evalQuad(LIGHT_LEFT[0], LIGHT_LEFT[1], LIGHT_LEFT[2], t);
    return { cx: Number(cx.toFixed(1)), cy: Number(cy.toFixed(1)) };
  }),
  ...[0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((t) => {
    const [cx, cy] = evalQuad(LIGHT_RIGHT[0], LIGHT_RIGHT[1], LIGHT_RIGHT[2], t);
    return { cx: Number(cx.toFixed(1)), cy: Number(cy.toFixed(1)) };
  }),
];

function buildPennants(
  curve: [[number, number], [number, number], [number, number]],
  count: number
): string[] {
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    const t0 = 0.05 + (i / count) * 0.88;
    const t1 = t0 + 0.064;
    const tm = (t0 + t1) * 0.5;
    const [x0, y0] = evalQuad(curve[0], curve[1], curve[2], t0);
    const [x1, y1] = evalQuad(curve[0], curve[1], curve[2], t1);
    const [xm, ym] = evalQuad(curve[0], curve[1], curve[2], tm);
    result.push(
      `${x0.toFixed(1)},${y0.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)} ${xm.toFixed(1)},${(ym + 40).toFixed(1)}`
    );
  }
  return result;
}

const PENNANTS_LEFT = buildPennants(PENNANT_LEFT, 9);
const PENNANTS_RIGHT = buildPennants(PENNANT_RIGHT, 9);

export const OktoberfestBackdrop: React.FC<Props> = ({
  visible,
  isDarkMode = true,
}) => {
  if (!visible) return null;

  const ropeColor = isDarkMode ? '#475569' : '#64748b';
  const cableColor = isDarkMode ? '#334155' : '#475569';
  const pennantOpacity = isDarkMode ? 0.72 : 0.62;
  const glowOpacityScale = isDarkMode ? 1 : 0.78;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[2] select-none overflow-hidden"
    >
      {/* A) Lichterkette oben & tiefer versetzte Blau-Weiß-Wimpelgirlande (~32–45 px Abstand) */}
      <svg
        viewBox="0 0 1440 165"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="pointer-events-none fixed left-0 top-[var(--header-height,56px)] h-[160px] w-full md:top-[64px] md:h-[170px]"
      >
        <defs>
          {/* Blau-Weißes Rautenmuster (#1e3a5f / #cbd5e1 / #e2e8f0) */}
          <pattern
            id="bavarianDiamond"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="16" height="16" fill="#1e3a5f" opacity="0.88" />
            <rect width="8" height="8" fill="#cbd5e1" opacity="0.72" />
            <rect x="8" y="8" width="8" height="8" fill="#e2e8f0" opacity="0.78" />
          </pattern>
          <radialGradient id="bulbGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity={0.96 * glowOpacityScale} />
            <stop offset="45%" stopColor="#f59e0b" stopOpacity={0.48 * glowOpacityScale} />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Seil der Wimpelgirlande (getrennt unter der Lichterkette) */}
        <path
          d="M-10,42 Q360,102 720,50 Q1080,102 1450,42"
          stroke={ropeColor}
          strokeWidth="1.8"
          opacity="0.58"
        />

        {/* Blau-Weiß-Wimpel mit weicher Kante */}
        <g opacity={pennantOpacity}>
          {PENNANTS_LEFT.map((pts) => (
            <polygon
              key={`l-${pts}`}
              points={pts}
              fill="url(#bavarianDiamond)"
              stroke="#94a3b8"
              strokeWidth="0.6"
              strokeOpacity="0.35"
              strokeLinejoin="round"
            />
          ))}
          {PENNANTS_RIGHT.map((pts) => (
            <polygon
              key={`r-${pts}`}
              points={pts}
              fill="url(#bavarianDiamond)"
              stroke="#94a3b8"
              strokeWidth="0.6"
              strokeOpacity="0.35"
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Lichterkette Kabel (oberer Bogen, warm) */}
        <path
          d="M-10,10 Q360,44 720,16 Q1080,44 1450,10"
          stroke={cableColor}
          strokeWidth="2.1"
          opacity="0.86"
        />

        {/* Warme Glühbirnen exakt entlang des oberen Bogens */}
        <g>
          {BULBS.map((b, idx) => (
            <g key={`bulb-${idx}`}>
              <circle cx={b.cx} cy={b.cy} r="18" fill="url(#bulbGlow)" />
              <circle
                cx={b.cx}
                cy={b.cy}
                r="4.2"
                fill="#fef08a"
                opacity={isDarkMode ? 0.96 : 0.86}
              />
            </g>
          ))}
        </g>
      </svg>

      {/* B) Vorgerenderte Wiesn-Bodensilhouette aus Blob Storage (volle Breite, weicher Übergang oben) */}
      <img
        src={OKTOBERFEST_GROUND_URL}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className={`oktoberfest-ground-mask pointer-events-none fixed bottom-0 left-0 z-[2] h-auto max-h-[45vh] w-full min-w-full select-none object-contain object-bottom md:object-cover ${
          isDarkMode ? 'opacity-100' : 'opacity-90'
        }`}
      />
    </div>
  );
};
