import { sfx } from '../../audio/sound';
import { speak, stopSpeaking } from '../../audio/voice';
import type { ClassResult } from '../../core/points';
import { classPoints, starsFor } from '../../core/points';
import type { Tier } from '../../core/tiers';
import { t, tList } from '../../i18n';
import { burstConfetti } from '../../ui/confetti';
import type { Question } from './logic';
import { drawVisual } from './visuals';

export interface CafeOptions {
  tier: Tier;
  questions: Question[];
  isReplay: boolean;
  onDone: (result: ClassResult, points: number) => void;
}

/** The Pizza Café class: a full-screen overlay game played at the counter. */
export function runPizzaCafe(root: HTMLElement, opts: CafeOptions): void {
  const el = document.createElement('div');
  el.className = 'overlay cafe';
  root.appendChild(el);
  let index = 0;
  let firstTry = 0;
  let missed = false;
  const total = opts.questions.length;
  const autoRead = opts.tier === 'little';

  const render = () => {
    const q = opts.questions[index];
    missed = false;
    const pips = opts.questions.map((_, i) => `<span class="pip ${i < index ? 'done' : i === index ? 'now' : ''}"></span>`).join('');
    el.innerHTML = `
      <div class="cafe-card pop-in">
        <div class="cafe-top">
          <div class="cafe-sign">🍕 Pizza Café</div>
          <div class="pips">${pips}</div>
        </div>
        <div class="cafe-customer">${t('question', { n: index + 1, total })}</div>
        <p class="cafe-prompt">${q.prompt}</p>
        <div class="cafe-art">${drawVisual(q.visual)}</div>
        <div class="choices ${q.choices.length > 3 ? 'four' : ''}">
          ${q.choices.map((c) => `<button class="choice" data-c="${c}">${c}</button>`).join('')}
        </div>
        <div class="cafe-tools">
          <button class="tool read">🔊 ${t('readAloud')}</button>
          <button class="tool hint">💡 ${t('hint')}</button>
        </div>
        <div class="feedback" aria-live="polite"></div>
      </div>`;
    const feedback = el.querySelector('.feedback') as HTMLElement;
    el.querySelector('.read')!.addEventListener('click', () => { sfx.click(); speak(q.prompt); });
    el.querySelector('.hint')!.addEventListener('click', () => {
      sfx.click();
      feedback.textContent = q.hint;
      feedback.className = 'feedback hinting';
      speak(q.hint);
    });
    el.querySelectorAll<HTMLButtonElement>('.choice').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.c === q.answer) {
          if (!missed) firstTry++;
          b.classList.add('right');
          el.querySelectorAll<HTMLButtonElement>('.choice').forEach((o) => (o.disabled = true));
          const praise = tList('great')[Math.floor(Math.random() * tList('great').length)];
          feedback.textContent = praise;
          feedback.className = 'feedback good';
          sfx.correct();
          speak(praise);
          burstConfetti(b, 24);
          setTimeout(() => { index++; index < total ? render() : finish(); }, 1200);
        } else {
          missed = true;
          b.classList.add('wrong');
          b.disabled = true;
          feedback.textContent = `${t('tryAgain')} ${q.hint}`;
          feedback.className = 'feedback hinting';
          sfx.wrong();
          speak(`${t('tryAgain')} ${q.hint}`);
        }
      }),
    );
    if (autoRead) setTimeout(() => speak(q.prompt), 250);
  };

  const finish = () => {
    stopSpeaking();
    const result = { total, firstTry };
    const stars = starsFor(result);
    const points = classPoints(result, opts.isReplay);
    el.innerHTML = `
      <div class="cafe-card results pop-in">
        <h2>${t('classDone')}</h2>
        <div class="big-stars">${[1, 2, 3].map((s) => `<span class="big-star ${s <= stars ? 'on' : ''}" style="animation-delay:${s * 0.25}s">★</span>`).join('')}</div>
        <div class="earned">${t('pointsEarned', { points })}</div>
        ${opts.isReplay ? `<div class="small">${t('replayNote')}</div>` : ''}
        <button class="primary go">${t('toRecess')}</button>
      </div>`;
    sfx.fanfare();
    speak(`${t('classDone')} You earned ${points} points!`);
    burstConfetti(el.querySelector('.big-stars') as HTMLElement, 80);
    el.querySelector('.go')!.addEventListener('click', () => {
      sfx.click();
      el.remove();
      opts.onDone(result, points);
    });
  };

  render();
}
