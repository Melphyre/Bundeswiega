import React, { useState, useMemo, useRef, useEffect } from 'react';
import { PlayerAvatar } from './PlayerAvatar';
import { BRAND_COLOR } from '../constants';

export interface NameSuggestionItem {
  id: string;
  name: string;
  avatarUrl?: string | null;
  level?: number;
  isFriend?: boolean;
  isTestUser?: boolean;
  kind?: 'user' | 'team';
}

interface NameAutocompleteInputProps {
  value: string;
  onChange: (newValue: string) => void;
  onSelectSuggestion: (item: NameSuggestionItem) => void;
  suggestions: NameSuggestionItem[];
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  darkMode: boolean;
  hideWhenExactMatch?: boolean;
  ariaLabel?: string;
  maxResults?: number;
}

/**
 * Textfeld mit Prefix-Vorschlagsliste unterhalb des Eingabefelds.
 * Filtert registrierte Namen/Teams case-insensitiv per `startsWith` (z. B. "A" -> "Ab" ...).
 */
export const NameAutocompleteInput: React.FC<NameAutocompleteInputProps> = ({
  value,
  onChange,
  onSelectSuggestion,
  suggestions,
  placeholder,
  className = '',
  style,
  darkMode,
  hideWhenExactMatch = false,
  ariaLabel,
  maxResults = 8
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const trimmedQuery = value.trim();
  const normalizedQuery = trimmedQuery.toLowerCase();

  const filtered = useMemo(() => {
    if (!normalizedQuery) return [];

    const matches = suggestions.filter(item => {
      const candidate = (item.name || '').trim();
      if (!candidate) return false;
      return candidate.toLowerCase().startsWith(normalizedQuery);
    });

    // Nach Freunden zuerst, dann alphabetisch (deutsch, case-insensitiv)
    matches.sort((a, b) => {
      if (a.isFriend && !b.isFriend) return -1;
      if (!a.isFriend && b.isFriend) return 1;
      return a.name.localeCompare(b.name, 'de', { sensitivity: 'base' });
    });

    if (
      hideWhenExactMatch &&
      matches.length === 1 &&
      matches[0].name.trim().toLowerCase() === normalizedQuery
    ) {
      return [];
    }

    return matches.slice(0, maxResults);
  }, [suggestions, normalizedQuery, hideWhenExactMatch, maxResults]);

  const showDropdown = isOpen && normalizedQuery.length > 0 && filtered.length > 0;

  useEffect(() => {
    setHighlightedIndex(-1);
  }, [normalizedQuery, filtered.length]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const el = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  const handleSelect = (item: NameSuggestionItem) => {
    onSelectSuggestion(item);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) {
      if (e.key === 'ArrowDown' && normalizedQuery.length > 0 && filtered.length > 0) {
        setIsOpen(true);
        setHighlightedIndex(0);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev <= 0 ? filtered.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && highlightedIndex < filtered.length) {
      e.preventDefault();
      handleSelect(filtered[highlightedIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const renderHighlightedName = (name: string) => {
    const prefixLen = trimmedQuery.length;
    const prefix = name.slice(0, prefixLen);
    const rest = name.slice(prefixLen);
    return (
      <span className="truncate">
        <span className="font-black" style={{ color: BRAND_COLOR }}>
          {prefix}
        </span>
        <span className="font-semibold">{rest}</span>
      </span>
    );
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        type="text"
        value={value}
        onChange={e => {
          onChange(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={className}
        style={style}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label={ariaLabel || placeholder}
        aria-autocomplete="list"
        aria-expanded={showDropdown}
      />

      {showDropdown && (
        <ul
          ref={listRef}
          role="listbox"
          className={`absolute left-0 right-0 top-full mt-1.5 z-50 max-h-56 overflow-y-auto rounded-2xl border shadow-2xl p-1.5 space-y-1 ${
            darkMode
              ? 'bg-slate-900/98 border-slate-700 text-white backdrop-blur-md'
              : 'bg-white/98 border-gray-200 text-gray-900 backdrop-blur-md'
          }`}
        >
          {filtered.map((item, idx) => {
            const isActive = idx === highlightedIndex;
            const isTeam = item.kind === 'team';
            return (
              <li key={`${item.kind || 'user'}_${item.id}_${idx}`} role="option" aria-selected={isActive}>
                <button
                  type="button"
                  onMouseDown={e => {
                    // Verhindert Blur vor der Auswahl auf Desktop & Mobile
                    e.preventDefault();
                    handleSelect(item);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                    isActive
                      ? darkMode
                        ? 'bg-teal-500/25 text-white'
                        : 'bg-teal-500/15 text-gray-900'
                      : darkMode
                        ? 'hover:bg-white/10 text-gray-100'
                        : 'hover:bg-black/5 text-gray-800'
                  }`}
                >
                  {isTeam ? (
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 ${
                        darkMode ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-500/15 text-teal-700'
                      }`}
                    >
                      <i className="fas fa-users"></i>
                    </span>
                  ) : (
                    <PlayerAvatar
                      url={item.avatarUrl || undefined}
                      name={item.name}
                      showPodium={false}
                      className="w-7 h-7 rounded-lg shrink-0 border border-white/15"
                    />
                  )}

                  <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                    {renderHighlightedName(item.name)}
                    {item.isFriend && (
                      <span className="text-[10px] text-amber-400 shrink-0" title="Freund">
                        ★
                      </span>
                    )}
                    {item.isTestUser && (
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-400/40 text-[9px] font-black tracking-wider shrink-0">
                        [TEST]
                      </span>
                    )}
                  </div>

                  <span className="text-[10px] opacity-60 shrink-0 font-bold">
                    {isTeam ? 'Team' : item.level ? `Lv. ${item.level}` : 'Account'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default NameAutocompleteInput;
