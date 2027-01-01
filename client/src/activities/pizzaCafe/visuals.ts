import { t } from '../../i18n';
import type { Visual } from './logic';

/** Flat, bright SVG drawings for the café counter (no emoji, so they look the same on every device). */
const ITEM_SVG = {
  apple: (x: number, y: number) =>
    `<g transform="translate(${x},${y})"><circle r="15" fill="#e53935"/><circle cx="-5" cy="-5" r="4" fill="#ff8a80"/><rect x="-1.5" y="-22" width="3" height="8" rx="1.5" fill="#6d4c41"/><ellipse cx="7" cy="-18" rx="7" ry="4" fill="#43a047" transform="rotate(-25 7 -18)"/></g>`,
  cupcake: (x: number, y: number) =>
    `<g transform="translate(${x},${y})"><path d="M-13 0 L13 0 L9 16 L-9 16 Z" fill="#ffb74d"/><circle cx="-7" cy="-3" r="8" fill="#f48fb1"/><circle cx="7" cy="-3" r="8" fill="#f48fb1"/><circle cy="-10" r="9" fill="#f8bbd0"/><circle cy="-21" r="4" fill="#e53935"/></g>`,
  cookie: (x: number, y: number) =>
    `<g transform="translate(${x},${y})"><circle r="15" fill="#d7a46a"/><circle cx="-5" cy="-4" r="3" fill="#5d4037"/><circle cx="6" cy="-2" r="3" fill="#5d4037"/><circle cx="0" cy="7" r="3" fill="#5d4037"/></g>`,
};

function grid(n: number, cols: number, w: number, cell = 40, top = 30): [number, number][] {
  const rows = Math.ceil(n / cols);
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const inRow = r === rows - 1 ? n - r * cols : cols;
    const c = i % cols;
    out.push([w / 2 + (c - (inRow - 1) / 2) * cell, top + r * cell]);
  }
  return out;
}

function tray(cx: number, w: number, h: number, label?: string): string {
  return `<rect x="${cx - w / 2}" y="6" width="${w}" height="${h}" rx="16" fill="#fff8e1" stroke="#ffcc80" stroke-width="4"/>` +
    (label ? `<text x="${cx}" y="${h + 30}" text-anchor="middle" font-size="18" font-weight="800" fill="#6d4c41">${label}</text>` : '');
}

function coin(x: number, y: number, value: number): string {
  return `<g transform="translate(${x},${y})"><circle r="18" fill="#ffd54f" stroke="#f9a825" stroke-width="3"/><text y="6" text-anchor="middle" font-size="16" font-weight="900" fill="#8d6e00">${value}</text></g>`;
}

function pizza(cx: number, cy: number, r: number, slices: number, eaten: number): string {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="#eeeeee"/><circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#e0e0e0"/>`;
  for (let i = 0; i < slices; i++) {
    const a0 = (i / slices) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / slices) * Math.PI * 2 - Math.PI / 2;
    const gone = i < eaten;
    const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    s += `<path d="M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1} Z" fill="${gone ? 'none' : '#ffca28'}" stroke="${gone ? '#bdbdbd' : '#e65100'}" stroke-width="${gone ? 2 : 3}" ${gone ? 'stroke-dasharray="5 5"' : ''}/>`;
    if (!gone) {
      const am = (a0 + a1) / 2;
      for (const k of [0.45, 0.75]) s += `<circle cx="${cx + Math.cos(am + (k - 0.6) * 0.5) * r * k}" cy="${cy + Math.sin(am + (k - 0.6) * 0.5) * r * k}" r="${r * 0.07}" fill="#d32f2f"/>`;
    }
  }
  return s;
}

export function drawVisual(v: Visual): string {
  const W = 420;
  let body = '';
  let H = 200;
  switch (v.kind) {
    case 'items': {
      const cols = v.count <= 4 ? v.count : Math.ceil(v.count / 2);
      const pts = grid(v.count, cols, W, 52, 50);
      H = 60 + Math.ceil(v.count / cols) * 52;
      body = tray(W / 2, cols * 52 + 40, H - 20) + pts.map(([x, y]) => ITEM_SVG[v.item](x, y + 4)).join('');
      H += 10;
      break;
    }
    case 'compare': {
      const side = (n: number, cx: number) => grid(n, 3, 0, 44, 50).map(([x, y]) => ITEM_SVG[v.item](cx + x, y)).join('');
      H = 60 + Math.ceil(Math.max(v.left, v.right) / 3) * 44;
      body = tray(105, 170, H - 30, 'Left tray') + tray(315, 170, H - 30, 'Right tray') + side(v.left, 105) + side(v.right, 315);
      H += 30;
      break;
    }
    case 'coins': {
      const coins: number[] = [];
      let left = v.paid;
      for (const c of [10, 5, 1]) while (left >= c) { coins.push(c); left -= c; }
      body = `<text x="20" y="40" font-size="20" font-weight="800" fill="#6d4c41">${t('pz.price', { price: v.price })}</text>` +
        `<g transform="translate(330,48)">${pizza(0, 0, 34, 8, 0)}</g>` +
        `<text x="20" y="100" font-size="20" font-weight="800" fill="#6d4c41">${t('pz.paid', { paid: v.paid })}</text>` +
        coins.map((c, i) => coin(40 + i * 42, 135, c)).join('');
      H = 170;
      break;
    }
    case 'plates': {
      const plate = (cx: number, n: number, label: string) => {
        let s = `<ellipse cx="${cx}" cy="80" rx="80" ry="55" fill="#ffffff" stroke="#cfd8dc" stroke-width="4"/>`;
        grid(n, Math.min(4, n), 0, 30, 0).forEach(([x, y], i) => {
          const yy = 60 + y + (n > 4 ? 0 : 18);
          s += `<path d="M${cx + x - 11} ${yy + 12} L${cx + x} ${yy - 14} L${cx + x + 11} ${yy + 12} Z" fill="#ffca28" stroke="#e65100" stroke-width="2"/><circle cx="${cx + x}" cy="${yy + 4}" r="3" fill="#d32f2f"/>`;
          void i;
        });
        return s + `<text x="${cx}" y="160" text-anchor="middle" font-size="18" font-weight="800" fill="#6d4c41">${label}</text>`;
      };
      body = plate(110, v.a, 'Table one') + plate(310, v.b, 'Table two');
      H = 175;
      break;
    }
    case 'pizza':
      body = pizza(W / 2, 105, 90, v.slices, v.eaten);
      H = 215;
      break;
    case 'boxes': {
      const n = Math.min(v.boxes, 9);
      const cols = Math.min(5, n);
      grid(n, cols, W, 78, 46).forEach(([x, y]) => {
        body += `<rect x="${x - 34}" y="${y - 30}" width="68" height="60" rx="8" fill="#ffe0b2" stroke="#ff8a65" stroke-width="3"/><text x="${x}" y="${y + 8}" text-anchor="middle" font-size="22" font-weight="900" fill="#bf360c">${v.perBox}</text>`;
      });
      body += ITEM_SVG.cupcake(30, 30);
      H = 60 + Math.ceil(n / cols) * 78;
      break;
    }
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="cafe-visual" role="img" aria-label="picture for the question">${body}</svg>`;
}
