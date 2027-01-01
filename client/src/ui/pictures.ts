/**
 * Simple flat drawings (no emoji, so they look the same on every phone).
 * Each is drawn in a 100×100 box centred on 0,0.
 */
const P: Record<string, string> = {
  cat: '<circle cy="8" r="30" fill="#ffb74d"/><path d="M-28-6-22-40-6-20ZM28-6 22-40 6-20Z" fill="#ffb74d"/><circle cx="-11" cy="4" r="5" fill="#333"/><circle cx="11" cy="4" r="5" fill="#333"/><path d="M-6 16Q0 22 6 16" stroke="#333" stroke-width="3" fill="none"/><path d="M-34 14H-16M-34 22H-16M34 14H16M34 22H16" stroke="#8d6e63" stroke-width="2"/>',
  dog: '<circle cy="6" r="30" fill="#d7a46a"/><ellipse cx="-28" cy="-2" rx="10" ry="20" fill="#8d6e63"/><ellipse cx="28" cy="-2" rx="10" ry="20" fill="#8d6e63"/><circle cx="-10" cy="0" r="5" fill="#333"/><circle cx="10" cy="0" r="5" fill="#333"/><ellipse cy="16" rx="8" ry="6" fill="#333"/><path d="M0 22v6" stroke="#333" stroke-width="3"/>',
  sun: '<g stroke="#ffb300" stroke-width="7" stroke-linecap="round"><path d="M0-44v-4M0 44v4M-44 0h-4M44 0h4M-31-31l-3-3M31 31l3 3M-31 31l-3 3M31-31l3-3"/></g><circle r="28" fill="#ffca28"/><circle cx="-9" cy="-4" r="4" fill="#5d4037"/><circle cx="9" cy="-4" r="4" fill="#5d4037"/><path d="M-10 8Q0 17 10 8" stroke="#5d4037" stroke-width="3" fill="none"/>',
  moon: '<path d="M10-38A38 38 0 1 0 10 38 30 30 0 1 1 10-38Z" fill="#fff176" stroke="#fbc02d" stroke-width="3"/><circle cx="-14" cy="-4" r="4" fill="#5d4037"/>',
  star: '<path d="M0-42 12-13 43-12 19 8 27 39 0 21-27 39-19 8-43-12-12-13Z" fill="#ffd54f" stroke="#f9a825" stroke-width="4" stroke-linejoin="round"/>',
  tree: '<rect x="-7" y="8" width="14" height="36" rx="3" fill="#8d5a3b"/><circle cy="-10" r="30" fill="#43a047"/><circle cx="-16" cy="4" r="16" fill="#66bb6a"/><circle cx="16" cy="2" r="16" fill="#66bb6a"/>',
  fish: '<path d="M-34 0Q-6-30 22 0Q-6 30-34 0Z" fill="#4fc3f7"/><path d="M20 0 42-18V18Z" fill="#29b6f6"/><circle cx="-18" cy="-4" r="4" fill="#333"/>',
  car: '<rect x="-42" y="-6" width="84" height="26" rx="8" fill="#ef5350"/><path d="M-26-6-16-26H16L26-6Z" fill="#e57373"/><rect x="-12" y="-22" width="24" height="14" rx="3" fill="#b3e5fc"/><circle cx="-24" cy="22" r="10" fill="#37474f"/><circle cx="24" cy="22" r="10" fill="#37474f"/>',
  apple: '<circle cy="6" r="32" fill="#e53935"/><circle cx="-11" cy="-6" r="7" fill="#ff8a80"/><rect x="-3" y="-38" width="6" height="14" rx="3" fill="#6d4c41"/><ellipse cx="14" cy="-30" rx="13" ry="7" fill="#43a047" transform="rotate(-25 14 -30)"/>',
  feather: '<path d="M-30 34C-20-10 10-38 34-40 30-10 6 20-30 34Z" fill="#b3e5fc" stroke="#4fc3f7" stroke-width="3"/><path d="M-34 38 20-26" stroke="#0288d1" stroke-width="3"/>',
  rock: '<path d="M-38 24-30-10-8-28 20-24 38 0 30 26Z" fill="#90a4ae" stroke="#607d8b" stroke-width="3"/><path d="M-10-8 4 4" stroke="#78909c" stroke-width="3"/>',
  leaf: '<path d="M-34 30C-34-10 0-36 36-36 36 6 6 30-34 30Z" fill="#66bb6a"/><path d="M-34 30 20-20" stroke="#2e7d32" stroke-width="3"/>',
  coin: '<circle r="34" fill="#ffd54f" stroke="#f9a825" stroke-width="6"/><text y="12" text-anchor="middle" font-size="34" font-weight="900" fill="#c49000">1</text>',
  duck: '<ellipse cy="14" rx="36" ry="22" fill="#ffeb3b"/><circle cx="-12" cy="-16" r="18" fill="#ffeb3b"/><path d="M-30-14H-46L-30-6Z" fill="#ff9800"/><circle cx="-16" cy="-20" r="3.5" fill="#333"/>',
  key: '<circle cx="-22" r="16" fill="none" stroke="#ffb300" stroke-width="9"/><path d="M-6 0H40M28 0V14M38 0V10" stroke="#ffb300" stroke-width="9" stroke-linecap="round"/>',
  chair: '<rect x="-24" y="-40" width="8" height="80" rx="3" fill="#8d5a3b"/><rect x="-24" y="0" width="48" height="10" rx="3" fill="#a1683a"/><rect x="16" y="6" width="8" height="34" rx="3" fill="#8d5a3b"/><rect x="-24" y="-40" width="40" height="10" rx="3" fill="#a1683a"/>',
  ball: '<circle r="34" fill="#42a5f5"/><path d="M-34 0H34M0-34C-16-12-16 12 0 34M0-34C16-12 16 12 0 34" stroke="#fff" stroke-width="5" fill="none"/>',
  flower: '<rect x="-3" y="4" width="6" height="40" fill="#43a047"/><g fill="#f48fb1"><circle cy="-24" r="13"/><circle cx="-18" cy="-10" r="13"/><circle cx="18" cy="-10" r="13"/><circle cx="-11" cy="8" r="13"/><circle cx="11" cy="8" r="13"/></g><circle cy="-6" r="10" fill="#ffca28"/>',
  cup: '<path d="M-26-26H22L16 30H-20Z" fill="#4dd0e1"/><path d="M22-14C40-14 40 14 18 14" stroke="#4dd0e1" stroke-width="7" fill="none"/>',
  hat: '<ellipse cy="22" rx="42" ry="10" fill="#5e35b1"/><path d="M-26 22C-26-30 26-30 26 22Z" fill="#7e57c2"/><rect x="-26" y="6" width="52" height="8" fill="#ffca28"/>',
  sock: '<path d="M-12-40H14V10L36 22C44 28 40 42 28 40L-6 30C-14 28-12 20-12 14Z" fill="#ef5350"/><rect x="-12" y="-40" width="26" height="12" fill="#fff"/>',
  spoon: '<ellipse cx="0" cy="-22" rx="16" ry="20" fill="#b0bec5"/><rect x="-4" y="-4" width="8" height="46" rx="4" fill="#90a4ae"/>',
  whale: '<path d="M-40 4C-40-22 20-26 30 0L44-14V16L30 6C22 26-40 30-40 4Z" fill="#5c6bc0"/><circle cx="-24" cy="-2" r="4" fill="#fff"/><path d="M-20-24Q-24-36-16-42M-20-24Q-14-36-8-38" stroke="#4fc3f7" stroke-width="3" fill="none"/>',
  crab: '<ellipse cy="8" rx="30" ry="18" fill="#ef5350"/><circle cx="-32" cy="-16" r="10" fill="#e53935"/><circle cx="32" cy="-16" r="10" fill="#e53935"/><path d="M-20 24l-10 12M20 24l10 12M-10 26l-4 14M10 26l4 14" stroke="#c62828" stroke-width="4"/><circle cx="-8" cy="-4" r="4" fill="#333"/><circle cx="8" cy="-4" r="4" fill="#333"/>',
  shrimp: '<path d="M-24 20C-34-10 0-34 26-20 10-14-6 0-10 20Z" fill="#ff8a65"/><path d="M-24 20-34 34-14 28Z" fill="#ff7043"/><circle cx="18" cy="-20" r="3" fill="#333"/>',
  octopus: '<circle cy="-10" r="26" fill="#ba68c8"/><g stroke="#ab47bc" stroke-width="7" stroke-linecap="round" fill="none"><path d="M-20 10q-6 16-16 20M-8 14q0 18-8 26M8 14q0 18 8 26M20 10q6 16 16 20"/></g><circle cx="-9" cy="-12" r="4" fill="#333"/><circle cx="9" cy="-12" r="4" fill="#333"/>',
  cow: '<ellipse cy="4" rx="36" ry="26" fill="#fff" stroke="#333" stroke-width="3"/><circle cx="-14" cy="-4" r="8" fill="#333"/><circle cx="16" cy="10" r="7" fill="#333"/><ellipse cx="0" cy="20" rx="14" ry="8" fill="#f8bbd0"/><path d="M-26-20-36-32M26-20 36-32" stroke="#8d6e63" stroke-width="5"/>',
  bird: '<ellipse cy="6" rx="28" ry="22" fill="#ffca28"/><path d="M-6 4 20-12 18 18Z" fill="#ffb300"/><path d="M26 0 40 6 26 10Z" fill="#ff7043"/><circle cx="14" cy="-4" r="4" fill="#333"/>',
  dolphin: '<path d="M-42 8C-30-24 20-26 36-2L46-4 38 8C20 26-24 26-42 8Z" fill="#4fc3f7"/><path d="M-4-18 6-34 12-16Z" fill="#29b6f6"/><circle cx="24" cy="-2" r="3.5" fill="#333"/>',
  shark: '<path d="M-44 6C-30-18 24-20 40 4 24 22-30 22-44 6Z" fill="#90a4ae"/><path d="M-8-14 4-38 14-14Z" fill="#78909c"/><path d="M-44 6-56-12-50 6-56 24Z" fill="#78909c"/><circle cx="26" cy="0" r="3" fill="#333"/>',
  turtle: '<ellipse cy="4" rx="32" ry="22" fill="#66bb6a" stroke="#2e7d32" stroke-width="4"/><circle cx="38" cy="0" r="10" fill="#a5d6a7"/><path d="M-20 24-26 34M20 24 26 34" stroke="#a5d6a7" stroke-width="8" stroke-linecap="round"/>',
  beaker: '<path d="M-14-40H14V-8L34 34H-34L-14-8Z" fill="#e1f5fe" stroke="#0288d1" stroke-width="4"/><path d="M-26 18H26L34 34H-34Z" fill="#7e57c2"/><circle cx="-6" cy="8" r="4" fill="#b39ddb"/><circle cx="8" cy="0" r="3" fill="#b39ddb"/>',
  reef: '<path d="M-44 40C-40 0-24 10-20-10-10 10 0-20 6 0 16-24 24 6 44 40Z" fill="#ff8a65"/><circle cx="-24" cy="-26" r="6" fill="#4fc3f7" opacity=".6"/><circle cx="20" cy="-34" r="4" fill="#4fc3f7" opacity=".6"/>',
  rocket: '<path d="M0-44C18-30 18 10 12 24H-12C-18 10-18-30 0-44Z" fill="#eceff1" stroke="#90a4ae" stroke-width="3"/><circle cy="-14" r="8" fill="#4fc3f7"/><path d="M-12 8-26 28-12 24ZM12 8 26 28 12 24Z" fill="#ef5350"/><path d="M-8 26 0 44 8 26Z" fill="#ffb300"/>',
};

export const PICTURE_IDS = Object.keys(P);

/** An SVG drawing by name, sized in CSS pixels. */
export function picture(id: string, size = 64): string {
  const body = P[id] ?? P.star;
  return `<svg class="pic-svg" data-pic="${id}" viewBox="-50 -50 100 100" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

/** The nine pictures used for picture passwords on school devices. */
export const PASSWORD_PICS = ['cat', 'dog', 'sun', 'moon', 'star', 'tree', 'fish', 'car', 'apple'] as const;
