import React from 'react';
import {
  ModePodiumPlacement,
  PlayerPodiumSummary,
  PodiumModeKey,
  PodiumRank,
  PodiumRubric,
} from '../utils/standardPodium';

export type PodiumSizeVariant = 'compact' | 'md' | 'lg';

interface StandardPodiumBadgeProps {
  podium?: PlayerPodiumSummary;
  sizeVariant?: PodiumSizeVariant;
  className?: string;
}

const RUBRIC_LABELS: Record<PodiumRubric, string> = {
  schnapps: 'Schnäpse',
  avg: 'Durchschnitt',
  total: 'Total',
};

const RUBRIC_ORDER: PodiumRubric[] = ['schnapps', 'avg', 'total'];

const ShotGlassGreenIcon: React.FC<{ sizePx: number }> = ({ sizePx }) => (
  <svg
    width={sizePx}
    height={sizePx}
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Schnäpse"
    className="shrink-0 drop-shadow-[0_0.5px_0.5px_rgba(0,0,0,0.45)]"
  >
    {/* Glas-Körper */}
    <path
      d="M3.2 2H12.8L11.3 13.5C11.2 14.1 10.7 14.5 10.1 14.5H5.9C5.3 14.5 4.8 14.1 4.7 13.5L3.2 2Z"
      fill="rgba(255,255,255,0.88)"
      stroke="#0f172a"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Grüne Flüssigkeit */}
    <path
      d="M4.2 6.2H11.8L11.1 12.1C11.05 12.5 10.7 12.8 10.3 12.8H5.7C5.3 12.8 4.95 12.5 4.9 12.1L4.2 6.2Z"
      fill="#16a34a"
    />
    {/* Heller grüner Meniskus */}
    <ellipse cx="8" cy="6.2" rx="3.7" ry="0.85" fill="#4ade80" />
    {/* Glasboden-Glanz */}
    <path d="M5.6 13.7H10.4" stroke="#94a3b8" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

const AverageSlashIcon: React.FC<{ sizePx: number; color: string }> = ({ sizePx, color }) => (
  <svg
    width={sizePx}
    height={sizePx}
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Durchschnitt"
    className="shrink-0"
  >
    <circle cx="8" cy="8" r="4.8" stroke={color} strokeWidth="2.1" />
    <path d="M3.2 13L12.8 3" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
  </svg>
);

const SumSigmaIcon: React.FC<{ sizePx: number; color: string }> = ({ sizePx, color }) => (
  <svg
    width={sizePx}
    height={sizePx}
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Total"
    className="shrink-0"
  >
    <path
      d="M12.5 3H4L9.2 8L4 13H12.5"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function renderRubricIcon(rubric: PodiumRubric, sizePx: number, inkColor: string) {
  if (rubric === 'schnapps') {
    return <ShotGlassGreenIcon key={rubric} sizePx={sizePx} />;
  }
  if (rubric === 'avg') {
    return <AverageSlashIcon key={rubric} sizePx={sizePx} color={inkColor} />;
  }
  return <SumSigmaIcon key={rubric} sizePx={sizePx} color={inkColor} />;
}

interface SingleModePodiumProps {
  modeKey: PodiumModeKey;
  placement: ModePodiumPlacement;
  sizeVariant: PodiumSizeVariant;
}

const SingleModePodium: React.FC<SingleModePodiumProps> = ({ modeKey, placement, sizeVariant }) => {
  const modeLabel = modeKey === '500ml' ? '500 ml' : '0,33 L';

  const sizeStyles = {
    compact: {
      containerWidth: 'w-[50px]',
      stepHeights: { 1: 'min-h-[25px]', 2: 'min-h-[20px]', 3: 'min-h-[16px]' },
      rankText: 'text-[8px] leading-none',
      iconSize: 8,
      baseLabel: 'text-[7px] py-[1.5px]',
    },
    md: {
      containerWidth: 'w-[62px]',
      stepHeights: { 1: 'min-h-[30px]', 2: 'min-h-[24px]', 3: 'min-h-[19px]' },
      rankText: 'text-[9.5px] leading-none',
      iconSize: 9.5,
      baseLabel: 'text-[8px] py-[2px]',
    },
    lg: {
      containerWidth: 'w-[82px]',
      stepHeights: { 1: 'min-h-[38px]', 2: 'min-h-[31px]', 3: 'min-h-[25px]' },
      rankText: 'text-[11px] leading-none',
      iconSize: 12,
      baseLabel: 'text-[9.5px] py-[2px]',
    },
  }[sizeVariant];

  const stepOrder: PodiumRank[] = [2, 1, 3];

  const tooltipParts: string[] = [];
  ([1, 2, 3] as PodiumRank[]).forEach((r) => {
    const rubrics = placement.ranks[r];
    if (rubrics && rubrics.length > 0) {
      tooltipParts.push(
        `${r}. Platz (${rubrics.map((rb) => RUBRIC_LABELS[rb]).join(', ')})`
      );
    }
  });
  const titleText = `Standardspiel ${modeLabel} (3+ Spiele Ø): ${tooltipParts.join(' • ')}`;

  const getStepAppearance = (rank: PodiumRank, occupied: boolean) => {
    if (!occupied) {
      return {
        bg: 'bg-slate-600/35 border-slate-500/35',
        text: 'text-transparent',
        ink: '#0f172a',
      };
    }
    if (rank === 1) {
      return {
        bg: 'bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 border-amber-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
        text: 'text-amber-950',
        ink: '#451a03',
      };
    }
    if (rank === 2) {
      return {
        bg: 'bg-gradient-to-b from-slate-100 via-slate-300 to-slate-400 border-slate-500/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]',
        text: 'text-slate-900',
        ink: '#0f172a',
      };
    }
    return {
      bg: 'bg-gradient-to-b from-orange-300 via-amber-600 to-orange-800 border-orange-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]',
      text: 'text-amber-50',
      ink: '#fffbeb',
    };
  };

  return (
    <div
      className={`inline-flex flex-col items-stretch select-none shrink-0 ${sizeStyles.containerWidth}`}
      title={titleText}
    >
      {/* Drei Podest-Stufen (2 links, 1 Mitte, 3 rechts) */}
      <div className="grid grid-cols-3 items-end">
        {stepOrder.map((rank) => {
          const rawRubrics = placement.ranks[rank] || [];
          const rubrics = RUBRIC_ORDER.filter((rb) => rawRubrics.includes(rb));
          const isOccupied = rubrics.length > 0;
          const style = getStepAppearance(rank, isOccupied);

          const cornerClass =
            rank === 1
              ? 'rounded-t-[3px]'
              : rank === 2
              ? 'rounded-tl-[3px]'
              : 'rounded-tr-[3px]';

          return (
            <div
              key={rank}
              className={`flex flex-col items-center justify-start px-[1px] pt-[2px] pb-[2px] border border-b-0 ${cornerClass} ${sizeStyles.stepHeights[rank]} ${style.bg}`}
            >
              {isOccupied && (
                <>
                  <span className={`font-black ${sizeStyles.rankText} ${style.text}`}>
                    {rank}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-[1px] mt-[1.5px]">
                    {rubrics.map((rb) => renderRubricIcon(rb, sizeStyles.iconSize, style.ink))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Kategorie-Sockel direkt auf dem Treppchen */}
      <div
        className={`w-full rounded-b-[4px] bg-slate-900/90 text-slate-100 border border-slate-500/50 font-black tracking-tight leading-none text-center ${sizeStyles.baseLabel}`}
      >
        {modeLabel}
      </div>
    </div>
  );
};

export const StandardPodiumBadge: React.FC<StandardPodiumBadgeProps> = ({
  podium,
  sizeVariant = 'md',
  className = '',
}) => {
  if (!podium) return null;

  const has500 = ([1, 2, 3] as PodiumRank[]).some(
    (r) => (podium['500ml']?.ranks[r]?.length ?? 0) > 0
  );
  const has033 = ([1, 2, 3] as PodiumRank[]).some(
    (r) => (podium['0,33L']?.ranks[r]?.length ?? 0) > 0
  );

  if (!has500 && !has033) return null;

  return (
    <div
      className={`inline-flex items-end justify-center flex-wrap gap-1 mt-1 max-w-full ${className}`}
    >
      {has500 && podium['500ml'] && (
        <SingleModePodium
          modeKey="500ml"
          placement={podium['500ml']}
          sizeVariant={sizeVariant}
        />
      )}
      {has033 && podium['0,33L'] && (
        <SingleModePodium
          modeKey="0,33L"
          placement={podium['0,33L']}
          sizeVariant={sizeVariant}
        />
      )}
    </div>
  );
};

export default StandardPodiumBadge;
