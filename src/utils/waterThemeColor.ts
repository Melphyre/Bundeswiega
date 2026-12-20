export interface WaterPalette {
  rgb: [number, number, number];
  cssRgb: string;
  deepHex: string;
  midHex: string;
  glowRgba: string;
}

function parseColorToRgb(input: string): [number, number, number] {
  const value = input.trim();
  if (value.startsWith('#')) {
    const hex =
      value.length === 4
        ? value
            .slice(1)
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : value.slice(1, 7);
    const num = Number.parseInt(hex, 16);
    if (!Number.isNaN(num)) {
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }
  }
  const match = value.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (match) {
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  return [0, 119, 153];
}

function scaleRgb([r, g, b]: [number, number, number], factor: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n * factor)));
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

export function isColorlessValue(value?: string | null): boolean {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized === '' ||
    normalized === 'none' ||
    normalized === 'transparent' ||
    normalized === 'farblos' ||
    normalized === 'keine'
  );
}

export function resolveColorlessState(
  el: HTMLElement | null,
  propColor?: string | null
): { isColorless: boolean; rawColor: string } {
  // Explizites "none"/"transparent"/"farblos" (z. B. Namensschild-Option "Kein Hintergrund")
  // muss ein ggf. geerbtes --frame-color vom Außenrahmen übersteuern.
  if (propColor !== undefined && propColor !== null && propColor.trim() !== '') {
    if (isColorlessValue(propColor)) {
      return { isColorless: true, rawColor: '' };
    }
    return { isColorless: false, rawColor: propColor.trim() };
  }

  const styles = el ? getComputedStyle(el) : null;
  const cssColor =
    styles?.getPropertyValue('--frame-color').trim() ||
    styles?.getPropertyValue('--nametag-color').trim() ||
    styles?.getPropertyValue('--accent-color').trim() ||
    styles?.getPropertyValue('--selected-color').trim() ||
    '';

  if (isColorlessValue(cssColor)) {
    return { isColorless: true, rawColor: '' };
  }
  return { isColorless: false, rawColor: cssColor };
}

export function resolveWaterPalette(el: HTMLElement | null, fallbackColor?: string): WaterPalette {
  const styles = el ? getComputedStyle(el) : null;
  const raw =
    styles?.getPropertyValue('--frame-color').trim() ||
    styles?.getPropertyValue('--nametag-color').trim() ||
    styles?.getPropertyValue('--accent-color').trim() ||
    styles?.getPropertyValue('--selected-color').trim() ||
    fallbackColor ||
    '#007799';

  const rgb = parseColorToRgb(raw);
  return {
    rgb,
    cssRgb: `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`,
    deepHex: scaleRgb(rgb, 0.28),
    midHex: scaleRgb(rgb, 0.85),
    glowRgba: `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.55)`,
  };
}
