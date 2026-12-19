import React, { useState } from 'react';
import { COSORI_CONFIG } from '../scale/cosoriConfig';

interface ScaleSettingsToggleProps {
  isSupported: boolean;
  enabled: boolean;
  onChange: (next: boolean) => void;
  darkMode?: boolean;
}

export const ScaleSettingsToggle: React.FC<ScaleSettingsToggleProps> = ({
  isSupported,
  enabled,
  onChange,
  darkMode = true,
}) => {
  const [clickPinned, setClickPinned] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Wird nur bei kompatiblen Browsern angezeigt
  if (!isSupported) return null;

  const infoVisible = clickPinned || hovered;

  return (
    <div className="relative my-1 w-full flex flex-col items-center">
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => onChange(!enabled)}
          className={`relative h-6 w-10 rounded-full transition-colors cursor-pointer shrink-0 ${
            enabled ? 'bg-teal-600' : darkMode ? 'bg-slate-600' : 'bg-gray-400'
          }`}
        >
          <span
            className={`block h-4 w-4 rounded-full bg-white transition-transform mx-1 ${
              enabled ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>

        <span
          onClick={() => onChange(!enabled)}
          className="font-bold text-sm select-none cursor-pointer"
        >
          Automatische Waage
        </span>

        <div
          className="relative inline-flex items-center"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <button
            type="button"
            aria-label="Hinweise zur automatischen Waage"
            aria-expanded={infoVisible}
            onClick={() => setClickPinned((prev) => !prev)}
            className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold transition-colors cursor-pointer ${
              darkMode
                ? 'border-slate-500 bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'border-gray-500 bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            ?
          </button>
        </div>
      </div>

      {infoVisible && (
        <div
          role="note"
          className={`mx-auto mt-2 max-w-sm rounded-xl border p-3 text-left text-xs leading-relaxed shadow-lg ${
            darkMode
              ? 'border-slate-700 bg-slate-950/95 text-slate-200'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          Funktioniert ausschließlich mit dem Modell <strong>{COSORI_CONFIG.modelLabel}</strong>{' '}
          und in kompatiblen Browsern (<strong>Chrome oder Opera</strong> auf Android, Windows oder
          Mac; kein iOS/Safari/Firefox). Einmal-Verbindung: Falls die Waage nicht erscheint, zuerst
          andere Apps wie <strong>nRF Connect</strong> trennen. Manuelle Eingabe bleibt jederzeit
          möglich.
        </div>
      )}
    </div>
  );
};

export default ScaleSettingsToggle;
