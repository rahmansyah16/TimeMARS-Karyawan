/* Line icons drawn on stamps (24×24 grid, stroked). */

export const ICON_NAMES = ['pin', 'clock', 'calendar', 'user', 'note', 'building', 'globe', 'camera', 'check', 'sun'];

const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export const ICON_PATHS = {
  pin: ['M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z', circ(12, 9.5, 2.5)],
  clock: [circ(12, 12, 9), 'M12 7v5l3 2'],
  calendar: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4'],
  user: [circ(12, 8, 4), 'M4 21c0-4 3.6-7 8-7s8 3 8 7'],
  note: ['M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7'],
  building: ['M4 21V5l8-2v18M12 8h8v13M2 21h20M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2'],
  globe: [circ(12, 12, 9), 'M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18'],
  camera: ['M4 8h3l2-3h6l2 3h3v11H4z', circ(12, 13, 3.5)],
  check: [circ(12, 12, 9), 'M8 12.5l3 3 5-6'],
  sun: [circ(12, 12, 4), 'M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4']
};

const cache = {};
export function drawIcon(ctx, name, x, y, s, color, lw) {
  const paths = ICON_PATHS[name];
  if (!paths) return;
  if (!cache[name]) cache[name] = paths.map((p) => new Path2D(p));
  ctx.save();
  ctx.translate(x, y); ctx.scale(s / 24, s / 24);
  ctx.strokeStyle = color; ctx.lineWidth = lw || 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  cache[name].forEach((p) => ctx.stroke(p));
  ctx.restore();
}

/* the same icon as inline SVG for buttons */
export const iconSvg = (name) => '<svg class="i" viewBox="0 0 24 24"><path d="' + ICON_PATHS[name].join('') + '"/></svg>';
