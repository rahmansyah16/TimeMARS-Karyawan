/* Draw the chosen stamp (built-in, saved free-layout design, or older row design) onto a canvas. */
import { S } from '../state/settings.js';
import { customById } from '../state/library.js';
import { TEMPLATES } from './builtin-templates.js';
import { renderCanvasTpl } from './design-render.js';
import { renderSpec } from './legacy-rows.js';
import { drawExtras } from './extras.js';

/* d = stampData(...) or previewData(); u is 1% of the shorter side times the user's size setting */
export function renderStamp(ctx, W, H, d, tplId, scale) {
  const u = Math.min(W, H) / 100 * (scale || S.scale);
  drawTemplate(ctx, W, H, d, tplId, u);
  /* extra text anywhere on the photo (stamp/extras.js); not on the small template thumbnails */
  if (!d.preview) drawExtras(ctx, W, H, d, Math.min(W, H) / 100);
}

function drawTemplate(ctx, W, H, d, tplId, u) {
  const ct = customById(tplId);
  if (ct) return ct.spec.kind === 'canvas' ? renderCanvasTpl(ctx, W, H, d, ct.spec, u, ct.id) : renderSpec(ctx, W, H, d, ct.spec, u, ct.id);
  const tpl = TEMPLATES.find((t) => t.id === tplId) || TEMPLATES[0];
  const m = (tpl.margin ?? 3.5) * u;   // distance from the photo edge
  ctx.save();
  const blk = tpl.fn(ctx, W, H, d, u);
  if (blk.full) blk.draw(0, d.pos[0] === 't' ? 0 : H - blk.h);
  else {
    const right = d.pos[1] === 'r';
    const x = right ? W - m - blk.w : m;
    const y = d.pos[0] === 't' ? m : H - m - blk.h;
    blk.draw(x, y, right && tpl.align ? 'right' : 'left');
  }
  ctx.restore();
}

/* sample street scene behind previews when there is no live camera */
export function drawBackdrop(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2f4357'); g.addColorStop(0.48, '#6d7f88'); g.addColorStop(0.64, '#9a957f'); g.addColorStop(1, '#3a3a32');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W * 0.72, H * 0.3, 0, W * 0.72, H * 0.3, Math.max(W, H) * 0.5);
  r.addColorStop(0, 'rgba(255,214,150,.55)'); r.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  const base = H * 0.66;
  ctx.fillStyle = 'rgba(30,36,42,.88)';
  const blocks = [[0, 0.16, 0.12], [0.14, 0.12, 0.2], [0.25, 0.1, 0.14], [0.34, 0.16, 0.26], [0.5, 0.09, 0.17], [0.58, 0.14, 0.22], [0.71, 0.1, 0.13], [0.8, 0.2, 0.19]];
  for (const [bx, bw, bh] of blocks) ctx.fillRect(bx * W, base - bh * H, bw * W + 1, bh * H + 1);
  ctx.fillStyle = '#2b2c26'; ctx.fillRect(0, base, W, H - base);
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  ctx.beginPath(); ctx.moveTo(W * 0.46, base); ctx.lineTo(W * 0.54, base); ctx.lineTo(W * 0.9, H); ctx.lineTo(W * 0.1, H); ctx.closePath(); ctx.fill();
}
