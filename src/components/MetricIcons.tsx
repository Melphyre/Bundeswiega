import React from 'react';

export const PlayerUserIcon: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle
      cx="12"
      cy="8"
      r="3.75"
      stroke="currentColor"
      strokeWidth="2.1"
    />
    <path
      d="M5.5 19.5C5.5 16.2 8.4 14 12 14C15.6 14 18.5 16.2 18.5 19.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

export const ShotGlassIcon: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Grüne Flüssigkeit im unteren Bereich */}
    <path
      d="M7.3 12.5H16.7L15.7 19.2C15.6 19.7 15.2 20 14.7 20H9.3C8.8 20 8.4 19.7 8.3 19.2L7.3 12.5Z"
      fill="#22c55e"
    />
    {/* Flüssigkeitsoberfläche */}
    <line
      x1="7.3"
      y1="12.5"
      x2="16.7"
      y2="12.5"
      stroke="#16a34a"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    {/* Feiner Glanzakzent am linken Glasrand */}
    <line
      x1="8.7"
      y1="7"
      x2="9.4"
      y2="11"
      stroke="currentColor"
      strokeOpacity="0.45"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    {/* Klarer Glas-Rand / Kontur */}
    <path
      d="M6 4.5H18L16.1 19.3C16 20.1 15.3 20.7 14.5 20.7H9.5C8.7 20.7 8 20.1 7.9 19.3L6 4.5Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

export const AverageDiameterIcon: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle
      cx="12"
      cy="12"
      r="6.5"
      stroke="currentColor"
      strokeWidth="2.2"
    />
    <line
      x1="6"
      y1="18"
      x2="18"
      y2="6"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const TotalSigmaIcon: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M18 6.5V5H6.5L13 12L6.5 19H18V17.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
