import { sfx } from '../audio/sound';
import { speak, stopSpeaking } from '../audio/voice';
import { classPoints, starsFor, type ClassResult } from '../core/points';
import type { Tier } from '../core/tiers';
import { t, tList, type Key } from '../i18n';
import { burstConfetti } from '../ui/confetti';
import type { ActivityDef, QuizQuestion } from './types';

export interface QuizOutcome {
  points: number;
  stars: number;
  capped?: boolean;
}

export interface QuizOptions {
  def: ActivityDef;
  tier: Tier;
  isReplay: boolean;
  questions: QuizQuestion[];
  /** Saves the result (server or device) and says how many points it earned. */
  finish: (result: ClassResult) => Promise<QuizOutcome>;
  onClose: (result: ClassResult, outcome: QuizOutcome) => void;
  onWrong?: (q: QuizQuestion) => void;
  onCorrect?: () => void;
}

export interface QuizHandle {
  /** Friends in the room also add fuel (Rocket Fuel). */
  addShared(amount: number): void;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** A class game: a full-screen overlay with one question at a time, hints, read-aloud and a results card. */
export function runQuiz(root: HTMLElement, opts: QuizOptions): QuizHandle {
  const { def } = opts;
  const el = document.createElement('div');
  el.className = `overlay quiz ${def.theme}`;
  root.appendChild(el);
  let index = 0;
  let firstTry = 0;
  let missed = false;
  let shared = 0;
  const total = opts.questions.length;
  const autoRead = opts.tier === 'little';
  const name = t(`act.${def.id}` as Key);

  const progress = () => {
    if (def.progress === 'fuel') {
      const pct = Math.min(100, ((index + shared * 0.25) / total) * 100);
      return `<div class="fuel"><span>${t('rf.fuel')}</span><div class="fuel-bar"><i style="width:${pct}%"></i></div></div>`;
    }
    if (def.progress === 'bridge') {
      return `<div class="bridge">${opts.questions.map((_, i) => `<i class="${i < index ? 'built' : ''}"></i>`).join('')}</div>`;
    }
    return `<div class="pips">${opts.questions.map((_, i) => `<span class="pip ${i < index ? 'done' : i === index ? 'now' : ''}"></span>`).join('')}</div>`;
  };

  const render = () => {
    const q = opts.questions[index];
    missed = false;
    const hasArt = q.choiceArt && q.choices.every((c) => q.choiceArt![c]);
    el.innerHTML = `
      <div class="quiz-card pop-in">
        <div class="quiz-top">
          <div class="quiz-sign">${def.icon} ${name}</div>
          ${progress()}
        </div>
        <div class="quiz-count">${t('question', { n: index + 1, total })}</div>
        <p class="quiz-prompt">${escapeHtml(q.prompt)}</p>
        <div class="quiz-art">${q.art}</div>
        <div class="choices ${q.choices.length > 3 ? 'four' : ''} ${hasArt ? 'with-art' : ''} ${q.choices.some((c) => c.length > 14) ? 'long' : ''}">
          ${q.choices.map((c, i) => `<button class="choice" data-i="${i}">${hasArt ? `<span class="choice-art">${q.choiceArt![c]}</span>` : ''}<span class="choice-text">${escapeHtml(c)}</span></button>`).join('')}
        </div>
        <div class="quiz-tools">
          <button class="tool read">🔊 ${t('readAloud')}</button>
          <button class="tool hint">💡 ${t('hint')}</button>
        </div>
        <div class="feedback" aria-live="polite"></div>
      </div>`;
    const feedback = el.querySelector('.feedback') as HTMLElement;
    el.querySelector('.read')!.addEventListener('click', () => { sfx.click(); speak(`${q.prompt} ${q.choices.join(', ')}`); });
    el.querySelector('.hint')!.addEventListener('click', () => {
      sfx.click();
      feedback.textContent = q.hint;
      feedback.className = 'feedback hinting';
      speak(q.hint);
    });
    el.querySelectorAll<HTMLButtonElement>('.choice').forEach((b) =>
      b.addEventListener('click', () => {
        const choice = q.choices[Number(b.dataset.i)];
        if (choice === q.answer) {
          if (!missed) firstTry++;
          b.classList.add('right');
          el.querySelectorAll<HTMLButtonElement>('.choice').forEach((o) => (o.disabled = true));
          const great = tList('great');
          const praise = great[Math.floor(Math.random() * great.length)];
          feedback.textContent = praise;
          feedback.className = 'feedback good';
          sfx.correct();
          speak(praise);
          burstConfetti(b, 24);
          opts.onCorrect?.();
          setTimeout(() => {
            index++;
            if (index < total) render();
            else void finish();
          }, 1100);
        } else {
          missed = true;
          b.classList.add('wrong');
          b.disabled = true;
          feedback.textContent = `${t('tryAgain')} ${q.hint}`;
          feedback.className = 'feedback hinting';
          sfx.wrong();
          speak(`${t('tryAgain')} ${q.hint}`);
          opts.onWrong?.(q);
        }
      }),
    );
    if (autoRead) setTimeout(() => speak(q.prompt), 250);
  };

  const finish = async () => {
    stopSpeaking();
    const result: ClassResult = { total, firstTry };
    el.innerHTML = `<div class="quiz-card results pop-in"><h2>${t('classDone')}</h2><div class="small">${t('loading')}</div></div>`;
    let outcome: QuizOutcome;
    try {
      outcome = await opts.finish(result);
    } catch {
      // Offline: show what the result is worth; the game will not award it twice.
      outcome = { points: classPoints(result, opts.isReplay), stars: starsFor(result) };
    }
    el.innerHTML = `
      <div class="quiz-card results pop-in">
        <h2>${def.id === 'rocket-fuel' ? t('rf.launch') : t('classDone')}</h2>
        <div class="big-stars">${[1, 2, 3].map((s) => `<span class="big-star ${s <= outcome.stars ? 'on' : ''}" style="animation-delay:${s * 0.25}s">★</span>`).join('')}</div>
        <div class="earned">${t('pointsEarned', { points: outcome.points })}</div>
        ${opts.isReplay ? `<div class="small">${t('replayNote')}</div>` : ''}
        ${outcome.capped ? `<div class="small">${t('dailyCap')}</div>` : ''}
        <button class="primary go">${t('continueBtn')}</button>
      </div>`;
    sfx.fanfare();
    speak(`${t('classDone')} ${t('pointsEarned', { points: outcome.points })}`);
    burstConfetti(el.querySelector('.big-stars') as HTMLElement, 80);
    el.querySelector('.go')!.addEventListener('click', () => {
      sfx.click();
      el.remove();
      opts.onClose(result, outcome);
    });
  };

  render();
  return {
    addShared(amount: number) {
      shared += amount;
      const bar = el.querySelector('.fuel-bar i') as HTMLElement | null;
      if (bar) bar.style.width = `${Math.min(100, ((index + shared * 0.25) / total) * 100)}%`;
    },
  };
}
