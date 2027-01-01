import { sfx } from '../audio/sound';
import { HOUSE_COLORS, type House } from '../data/types';
import { t, type Key } from '../i18n';
import { openPanel } from './panels';

export interface PostcardData {
  nickname: string;
  house: House;
  points: number;
  bestStars: Record<string, number>;
  classes: string[];
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** A shareable report card: the avatar's picture, stars per class and points. No real names or photos. */
export function drawPostcard(avatar: HTMLCanvasElement, d: PostcardData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#7986cb');
  grad.addColorStop(1, '#ffb74d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#fffdf7';
  roundRect(ctx, 60, 60, 960, 1230, 48);
  ctx.fill();

  const font = (w: number, s: number) => `${w} ${s}px "Baloo 2", "Trebuchet MS", system-ui, sans-serif`;
  ctx.fillStyle = '#5c6bc0';
  ctx.font = font(900, 84);
  ctx.textAlign = 'center';
  ctx.fillText('Genius Kids', 540, 170);
  ctx.fillStyle = '#ff7043';
  ctx.font = font(800, 44);
  ctx.fillText(t('pc.title'), 540, 230);

  // Avatar picture, cropped to a square from the middle of the screen capture.
  const side = Math.min(avatar.width, avatar.height) * 0.8;
  ctx.save();
  roundRect(ctx, 290, 270, 500, 500, 40);
  ctx.clip();
  ctx.drawImage(avatar, (avatar.width - side) / 2, (avatar.height - side) / 2, side, side, 290, 270, 500, 500);
  ctx.restore();
  ctx.lineWidth = 10;
  ctx.strokeStyle = HOUSE_COLORS[d.house];
  roundRect(ctx, 290, 270, 500, 500, 40);
  ctx.stroke();

  ctx.fillStyle = '#3b2f63';
  ctx.font = font(900, 60);
  ctx.fillText(d.nickname, 540, 850);
  ctx.fillStyle = HOUSE_COLORS[d.house];
  ctx.font = font(800, 40);
  ctx.fillText(t('hc.yours', { house: t(`house.${d.house}` as Key) }), 540, 905);

  ctx.textAlign = 'left';
  d.classes.forEach((id, i) => {
    const y = 980 + Math.floor(i / 2) * 70;
    const x = i % 2 ? 580 : 140;
    ctx.fillStyle = '#3b2f63';
    ctx.font = font(800, 34);
    ctx.fillText(t(`act.${id}` as Key), x, y);
    const s = d.bestStars[id] ?? 0;
    ctx.fillStyle = '#ffb300';
    ctx.fillText('★'.repeat(s) + '☆'.repeat(3 - s), x + 280, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8d6e00';
  ctx.font = font(900, 48);
  ctx.fillText(`★ ${d.points} ${t('pc.points')}`, 540, 1240);
  return c;
}

/** Shows a picture with Share (on phones) and Save buttons. */
export function showPicture(root: HTMLElement, canvas: HTMLCanvasElement, title: string, filename: string): void {
  const url = canvas.toDataURL('image/png');
  const canShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
  const { el } = openPanel(root, title, `<img class="share-img" src="${url}" alt=""><div class="row">${canShare ? `<button class="primary share">📤 ${t('pc.share')}</button>` : ''}<a class="secondary save" download="${filename}" href="${url}">💾 ${t('pc.saveImg')}</a></div>`, undefined, 'wide');
  el.querySelector('.share')?.addEventListener('click', () => {
    sfx.click();
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) void navigator.share({ files: [file], title: 'Genius Kids' }).catch(() => {});
    });
  });
}

/** Adds a frame and logo to a photo of the 3D view. */
export function framePhoto(shot: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const pad = Math.round(shot.width * 0.03);
  c.width = shot.width + pad * 2;
  c.height = shot.height + pad * 2 + pad * 2;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(shot, pad, pad);
  ctx.fillStyle = '#5c6bc0';
  ctx.font = `900 ${pad * 1.2}px "Baloo 2", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`Genius Kids · ${new Date().toLocaleDateString()}`, c.width / 2, c.height - pad * 0.9);
  return c;
}
