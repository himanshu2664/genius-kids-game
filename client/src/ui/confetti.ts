const COLORS = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ff6e40'];

/** Bursts paper confetti from an element. Pure CSS animation; cleans itself up. */
export function burstConfetti(from: HTMLElement, count = 40): void {
  const r = from.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'confetti';
    const a = Math.random() * Math.PI * 2;
    const d = 80 + Math.random() * 220;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.background = COLORS[i % COLORS.length];
    p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    p.style.setProperty('--dy', `${Math.sin(a) * d - 120}px`);
    p.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
    p.style.animationDuration = `${0.9 + Math.random() * 0.7}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1800);
  }
}
