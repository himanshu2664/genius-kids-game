import { getApi, mightHaveSession, type AdultInfo, type Api } from './data/api';
import { GuestBackend } from './data/guest';
import { OnlineBackend } from './data/online';
import { HOUSES } from './data/types';
import { setupInstall } from './core/install';
import { clearSave, loadDevice, loadSave, newSave, writeSave, type SaveData } from './core/save';
import { Engine } from './game/engine';
import { Game } from './game/game';
import { setLang } from './i18n';
import { showDashboard } from './ui/dashboards';
import { Hud } from './ui/hud';
import { redeemPendingCode, showClassLogin, showGrownUps, showGuestProfile, showTitle } from './ui/start';
import './ui/style.css';

const app = document.getElementById('app')!;
const layer = document.getElementById('ui')!;
const isTouch = matchMedia('(pointer: coarse)').matches;

setupInstall();
const device = loadDevice();
await setLang(device.lang);
document.documentElement.lang = device.lang;

const engine = new Engine(app, layer, isTouch);
const hud = new Hud(layer, isTouch);
hud.el.classList.add('hidden');
const game = new Game(engine, hud);
game.titleScene();
engine.start();
(window as unknown as { __game: object }).__game = game.testHook();

async function playGuest(save: SaveData): Promise<void> {
  const backend = new GuestBackend(save);
  await game.start({
    backend,
    state: await backend.state(),
    device,
    transport: null,
    onSwitch: () => location.reload(),
    onStartOver: () => { clearSave(); location.reload(); },
  });
}

async function playOnline(api: Api, childId: string, classDevice: boolean): Promise<void> {
  const backend = new OnlineBackend(api, childId);
  await game.start({
    backend,
    state: await backend.state(),
    device,
    transport: () => api.transport(),
    onSwitch: async () => {
      if (classDevice) await api.rpc('end_child_session').catch(() => {});
      location.reload();
    },
    onStartOver: null,
  });
}

async function classLogin(api: Api): Promise<void> {
  const r = await showClassLogin(layer, api);
  if (r === 'back') return title();
  await playOnline(api, r, true);
}

async function grownUps(api: Api, adult: AdultInfo): Promise<void> {
  const r = await showDashboard(layer, api, adult);
  if (r === 'signout') return title();
  if ('play' in r) return playOnline(api, r.play, false);
  localStorage.setItem('gk-class-code', r.classLogin);
  return classLogin(api);
}

async function title(): Promise<void> {
  const save = loadSave();
  const choice = await showTitle(layer, save?.nickname ?? null);
  if (choice === 'guest') {
    const r = await showGuestProfile(layer, save, (look) => engine.setLook(look, {}));
    if (r === 'back') return title();
    if (r === 'continue') return playGuest(save!);
    const fresh = newSave(r.nickname, r.tier, r.look, HOUSES[Math.floor(Math.random() * HOUSES.length)]);
    writeSave(fresh);
    return playGuest(fresh);
  }
  const api = await getApi();
  if (choice === 'class') return classLogin(api);
  const user = await api.user();
  let adult = user && !user.anonymous ? await api.adult() : null;
  if (!adult) {
    const r = await showGrownUps(layer, api);
    if (r === 'back') return title();
    adult = r;
  }
  return grownUps(api, adult);
}

/** A signed-in grown-up goes straight back to their dashboard. */
async function boot(): Promise<void> {
  const save = loadSave();
  if (save) engine.setLook(save.look, save.outfit);
  if (mightHaveSession()) {
    try {
      const api = await getApi();
      const user = await api.user();
      if (user && !user.anonymous) {
        const adult = (await api.adult()) ?? (await redeemPendingCode(api));
        if (adult) return grownUps(api, adult);
      }
    } catch {
      /* offline: show the title screen */
    }
  }
  return title();
}

void boot();
