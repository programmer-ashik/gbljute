const NAMED: Record<string, string> = {
  natural: '#c4a574',
  jute: '#c4a574',
  brown: '#6b4f3a',
  white: '#f4f1ea',
  ivory: '#f4f1ea',
  cream: '#f3eadc',
  crudo: '#f3eadc',
  'natural cream': '#f3eadc',
  black: '#1a1a1a',
  green: '#6d7c61',
  olive: '#6d7c61',
  sage: '#8b9a7d',
  blue: '#4a5d73',
  navy: '#2c3a4f',
  red: '#8c3d3d',
  beige: '#e8dfd0',
  sand: '#e8dfd0',
  grey: '#8a857c',
  gray: '#8a857c',
};

export function colorToHex(name: string): string {
  const key = name.trim().toLowerCase();
  if (NAMED[key]) return NAMED[key];
  if (key.startsWith('#') && (key.length === 4 || key.length === 7)) return name.trim();

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  return `hsl(${Math.abs(hash) % 360} 28% 46%)`;
}

export function isLightSwatch(hex: string): boolean {
  if (hex.startsWith('hsl')) return false;
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map((char) => char + char)
          .join('')
      : value;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return false;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 186;
}
