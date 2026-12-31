import * as THREE from 'three';
import dialogue from '../../content/dialogue.en.json';
import { makeLesson } from './activities/pizzaCafe/logic';
import { runPizzaCafe } from './activities/pizzaCafe/ui';
import { initAudio, setMuted, sfx, startMusic } from './audio/sound';
import { setVoiceEnabled, speak, stopSpeaking } from './audio/voice';
import { ALL_STARS_BONUS, balance, earn, STAR_FIND_POINTS, starsFor } from './core/points';
import { makeRng } from './core/rng';
import { clearSave, loadSave, writeSave, type AvatarLook, type SaveData } from './core/save';
import { t } from './i18n';
import { Avatar } from './player/avatar';
import { FollowCamera } from './player/followCamera';
import { Input, mountJoystick } from './player/input';
import { burstConfetti } from './ui/confetti';
import { Bubble, Hud, NameTag } from './ui/hud';
import { showStart } from './ui/start';
import { buildCampus } from './world/campus';
import { resolveCircle } from './world/colliders';
import { Guide, makeGoldenStar, Puffs } from './world/effects';
import { PALETTE } from './world/materials';
import './ui/style.css';

type Stage = 'title' | 'arrive' | 'talking' | 'class' | 'recess' | 'free';

const app = document.getElementById('app')!;
const layer = document.getElementById('ui')!;
const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------- Renderer and scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.sky);
scene.fog = new THREE.Fog(PALETTE.sky, 45, 110);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 300);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8bc34a, 1.4));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const sc = sun.shadow.camera;
sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80;
sun.shadow.bias = -0.0008;
scene.add(sun, sun.target);

const campus = buildCampus();
scene.add(campus.root);

// ---------- Save data ----------
let save: SaveData | null = loadSave();
const persist = () => save && writeSave(save);

// ---------- Characters ----------
const defaultLook: AvatarLook = { skin: '#f1c27d', hair: '#3e2723', shirt: '#42a5f5', pants: '#283593' };
const player = new Avatar(save?.look ?? defaultLook, { backpack: true });
scene.add(player.group);
const pos = campus.spawn.clone();
let vy = 0;
let height = 0;
let speedNow = 0;
let facing = Math.PI;
player.group.position.copy(pos);

const teacher = new Avatar({ skin: '#e0ac69', hair: '#5d4037', shirt: '#ec407a', pants: '#6a1b9a' }, { bun: true, glasses: true, scale: 1.12 });
teacher.group.position.copy(campus.teacherSpot);
scene.add(teacher.group);
const teacherName = dialogue.teacher.name;

const bubble = new Bubble(layer, teacherName);
const playerTag = new NameTag(layer, '', 'me');
const teacherTag = new NameTag(layer, teacherName, 'npc');

// ---------- Stars, guide, effects ----------
const stars = campus.starSpots.map((s) => {
  const g = makeGoldenStar();
  g.position.copy(s.pos);
  g.visible = false;
  scene.add(g);
  return { ...s, obj: g };
});
const guide = new Guide(scene);
const puffs = new Puffs(scene);

// ---------- Camera and input ----------
const follow = new FollowCamera(camera, campus.occluders);
follow.yaw = 0;
let tapTarget: THREE.Vector3 | null = null;
let walkToTeacher = false;
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

const input = new Input(
  renderer.domElement,
  (x, y) => {
    if (stage === 'title' || stage === 'class') return;
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hitTeacher = raycaster.intersectObject(teacher.group, true)[0];
    if (hitTeacher) {
      tapTarget = campus.teacherSpot.clone().add(new THREE.Vector3(0, 0, 2.2));
      walkToTeacher = true;
      return;
    }
    const hit = raycaster.intersectObjects(campus.walkable, false)[0];
    if (hit) {
      tapTarget = hit.point.clone().setY(0);
      walkToTeacher = false;
      puffs.emit(tapTarget.clone().setY(0.2), 6, 0x00e676, 1.2, 1);
      sfx.click();
    }
  },
  (dx, dy) => follow.rotate(dx, dy),
  (d) => follow.zoom(d),
);
if (isTouch) mountJoystick(layer, input);

// ---------- Game flow ----------
let stage: Stage = 'title';
let lines: string[] = [];
let lineIndex = 0;
let afterTalk: (() => void) | null = null;
let libraryToastShown = false;
let hud: Hud | null = null;

function points(): number {
  return save ? balance(save.ledger) : 0;
}

function award(amount: number, reason: string): void {
  if (!save) return;
  earn(save.ledger, amount, reason);
  persist();
  hud?.setPoints(points());
}

function setStage(s: Stage): void {
  stage = s;
  updateObjective();
}

function updateObjective(): void {
  if (!hud || !save) return;
  if (stage === 'arrive') hud.setObjective(`🔔 ${t('objGoToClass')}`);
  if (stage === 'recess') hud.setObjective(`⭐ ${t('objRecess', { found: save.starsFound.length, total: stars.length })}`);
  if (stage === 'free') hud.setObjective(`🎉 ${t('objFree')}`);
}

function currentGoal(): THREE.Vector3 | null {
  if (!save) return null;
  if (stage === 'arrive') return pos.distanceTo(campus.teacherSpot) < 3.4 ? null : campus.teacherSpot.clone().add(new THREE.Vector3(0, 0, 2.2));
  if (stage === 'recess' && save.tier === 'little') {
    const left = stars.filter((s) => !save!.starsFound.includes(s.id));
    left.sort((a, b) => a.pos.distanceTo(pos) - b.pos.distanceTo(pos));
    return left[0]?.pos ?? null;
  }
  return null;
}

function talk(newLines: string[], then: (() => void) | null): void {
  lines = newLines;
  lineIndex = 0;
  afterTalk = then;
  stage = 'talking';
  tapTarget = null;
  hud?.showTalk(false);
  showLine();
}

function showLine(): void {
  const line = lines[lineIndex];
  bubble.set(line);
  sfx.talk();
  speak(line, { pitch: 1.25 });
  teacher.wave();
}

function nextLine(): void {
  if (stage !== 'talking') return;
  sfx.click();
  lineIndex++;
  if (lineIndex < lines.length) return showLine();
  bubble.set(null);
  stopSpeaking();
  const then = afterTalk;
  afterTalk = null;
  then?.();
}
bubble.el.querySelector('.bubble-next')!.addEventListener('click', nextLine);

function startClass(isReplay: boolean): void {
  if (!save) return;
  setStage('class');
  hud?.el.classList.add('dim');
  const lesson = makeLesson(save.tier, makeRng(Date.now()));
  runPizzaCafe(layer, {
    tier: save.tier,
    questions: lesson,
    isReplay,
    onDone: (result, earned) => {
      if (!save) return;
      hud?.el.classList.remove('dim');
      save.classStars['pizza-cafe'] = Math.max(save.classStars['pizza-cafe'] ?? 0, starsFor(result));
      award(earned, isReplay ? 'pizza-cafe-replay' : 'pizza-cafe');
      player.squash();
      if (isReplay) {
        setStage(save.starsFound.length >= stars.length ? 'free' : 'recess');
      } else {
        talk(dialogue.teacher.after, () => beginRecess());
      }
    },
  });
}

function beginRecess(): void {
  if (!save) return;
  sfx.bell();
  campusBellRing = 1.5;
  for (const s of stars) s.obj.visible = !save.starsFound.includes(s.id);
  setStage(save.starsFound.length >= stars.length ? 'free' : 'recess');
}

function interactTeacher(): void {
  if (!save) return;
  if (stage === 'arrive') {
    talk(dialogue.teacher.greeting, () => startClass(false));
  } else if (stage === 'recess' || stage === 'free') {
    const idle = dialogue.teacher.idle[Math.floor(Math.random() * dialogue.teacher.idle.length)];
    talk([idle, 'Want to run the Pizza Café again?'], () => startClass(true));
  }
}

function collectStar(s: (typeof stars)[number]): void {
  if (!save || save.starsFound.includes(s.id)) return;
  save.starsFound.push(s.id);
  s.obj.visible = false;
  puffs.emit(s.pos, 24, PALETTE.gold, 3, 3);
  sfx.star();
  player.squash();
  award(STAR_FIND_POINTS, `star-${s.id}`);
  hud?.toast(t('starFound', { points: STAR_FIND_POINTS }));
  if (save.starsFound.length >= stars.length) {
    award(ALL_STARS_BONUS, 'all-stars');
    setTimeout(() => {
      sfx.fanfare();
      hud?.toast(t('allStars', { points: ALL_STARS_BONUS }));
      speak(t('allStars', { points: ALL_STARS_BONUS }));
      burstConfetti(hud!.el.querySelector('.points') as HTMLElement, 60);
    }, 900);
    setStage('free');
  } else {
    updateObjective();
    if (save.tier === 'little') speak(`${save.starsFound.length} stars!`);
  }
}

// ---------- Title screen ----------
async function boot(): Promise<void> {
  // A slow orbit of the campus behind the title screen.
  stage = 'title';
  const choice = await showStart(layer, save, (look) => player.setLook(look));
  initAudio();
  if (choice === 'continue' && save) {
    player.setLook(save.look);
  } else if (choice !== 'continue') {
    save = { version: 1, nickname: choice.nickname, tier: choice.tier, look: choice.look, ledger: [], classStars: {}, starsFound: [], muted: false, voice: true };
    persist();
  }
  if (!save) return;
  setMuted(save.muted);
  setVoiceEnabled(save.voice);
  startMusic();
  playerTag.el.textContent = save.nickname;

  hud = new Hud(
    layer,
    save.nickname,
    {
      onTalk: () => (stage === 'talking' ? nextLine() : interactTeacher()),
      onSound: () => { save!.muted = !save!.muted; setMuted(save!.muted); persist(); return save!.muted; },
      onVoice: () => { save!.voice = !save!.voice; setVoiceEnabled(save!.voice); persist(); return save!.voice; },
      onReset: () => { if (confirm('Start over as a new student? Your points will be cleared.')) { clearSave(); location.reload(); } },
    },
    isTouch,
  );
  hud.setSoundIcon(save.muted, save.voice);
  hud.setPoints(points(), true);

  pos.copy(campus.spawn);
  follow.yaw = 0;
  facing = Math.PI;
  follow.snap(pos);

  if (save.classStars['pizza-cafe']) {
    beginRecess();
  } else {
    setStage('arrive');
    sfx.bell();
    campusBellRing = 2;
    if (save.tier === 'little') speak('The school bell! Follow the green arrow to class.');
  }
}

// ---------- Main loop ----------
const clock = new THREE.Clock();
let stepTimer = 0;
let campusBellRing = 0;
let titleAngle = 0;
const tmp = new THREE.Vector3();

function project(obj: THREE.Vector3, yOffset: number): { x: number; y: number; visible: boolean } {
  tmp.copy(obj).setY(obj.y + yOffset).project(camera);
  return {
    x: (tmp.x * 0.5 + 0.5) * window.innerWidth,
    y: (-tmp.y * 0.5 + 0.5) * window.innerHeight,
    visible: tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1,
  };
}

function frame(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  if (stage === 'title') {
    titleAngle += dt * 0.12;
    camera.position.set(pos.x + Math.sin(titleAngle) * 5.5, 2.6, pos.z + Math.cos(titleAngle) * 5.5);
    camera.lookAt(pos.x, 1.3, pos.z);
    player.group.rotation.y = 0;
    player.update(dt, 0, 0);
    playerTag.place(0, 0, false);
    teacherTag.place(0, 0, false);
  } else {
    const canMove = stage !== 'talking' && stage !== 'class';
    const { jump, interact } = input.consume();
    follow.rotate(input.turnKeys() * dt * 2);

    // Desired direction from keys/joystick, or tap-to-walk.
    const ax = canMove ? input.axes() : new THREE.Vector2();
    const { forward, right } = follow.groundAxes();
    const wish = new THREE.Vector3().addScaledVector(right, ax.x).addScaledVector(forward, ax.y);
    if (wish.lengthSq() > 0.01) tapTarget = null;
    else if (tapTarget && canMove) {
      const to = tapTarget.clone().sub(pos).setY(0);
      if (to.length() < 0.35) tapTarget = null;
      else wish.copy(to.normalize());
    }
    const maxSpeed = save?.tier === 'little' ? 5.2 : 6.2;
    const targetSpeed = Math.min(1, wish.length());
    speedNow += (targetSpeed - speedNow) * Math.min(1, dt * 10);
    if (wish.lengthSq() > 0.0001) {
      wish.normalize();
      const want = Math.atan2(wish.x, wish.z);
      let diff = want - facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      facing += diff * Math.min(1, dt * 12);
    }
    const before = pos.clone();
    pos.x += Math.sin(facing) * speedNow * maxSpeed * dt;
    pos.z += Math.cos(facing) * speedNow * maxSpeed * dt;
    const fixed = resolveCircle(pos.x, pos.z, 0.45, campus.colliders);
    pos.x = fixed.x;
    pos.z = fixed.z;
    // Give up on a tap target we cannot reach.
    if (tapTarget && before.distanceTo(pos) < maxSpeed * dt * 0.1) tapTarget = null;

    // Jumping.
    if (jump && height <= 0.001 && canMove) { vy = 7.5; sfx.jump(); player.squash(); }
    vy -= 22 * dt;
    height = Math.max(0, height + vy * dt);
    if (height === 0 && vy < 0) {
      if (vy < -6) { sfx.land(); player.squash(); puffs.emit(pos.clone().setY(0.1), 8, 0xffffff, 2, 0.8); }
      vy = 0;
    }

    // Footsteps.
    stepTimer -= dt * speedNow;
    if (speedNow > 0.3 && height === 0 && stepTimer <= 0) {
      stepTimer = 0.32;
      sfx.step();
      if (Math.random() < 0.5) puffs.emit(pos.clone().setY(0.1), 1, 0xf5f5f5, 0.6, 0.6);
    }

    player.group.position.set(pos.x, height, pos.z);
    player.group.rotation.y = facing;
    player.update(dt, speedNow, height);
    follow.update(pos, dt);

    // Teacher faces the player when close.
    const toPlayer = pos.clone().sub(teacher.group.position).setY(0);
    const nearTeacher = toPlayer.length() < 3.4;
    teacher.group.rotation.y += (Math.atan2(toPlayer.x, toPlayer.z) * (nearTeacher ? 1 : 0) - teacher.group.rotation.y) * Math.min(1, dt * 4);
    hud?.showTalk(nearTeacher && (stage === 'arrive' || stage === 'recess' || stage === 'free'));
    if (interact) {
      if (stage === 'talking') nextLine();
      else if (nearTeacher) interactTeacher();
    }
    if (walkToTeacher && nearTeacher && canMove) { walkToTeacher = false; tapTarget = null; interactTeacher(); }
    if (stage === 'arrive' && save?.tier === 'little' && nearTeacher) interactTeacher();

    // Stars.
    for (const s of stars) {
      if (!s.obj.visible) continue;
      const star = s.obj.getObjectByName('star')!;
      star.rotation.y += dt * 2.5;
      star.position.y = Math.sin(time * 3 + s.pos.x) * 0.15;
      const d = Math.hypot(pos.x - s.pos.x, pos.z - s.pos.z);
      if (d < 1.4 && stage !== 'talking' && stage !== 'class') collectStar(s);
    }

    // Locked library door.
    if (!libraryToastShown && Math.hypot(pos.x + 8.5, pos.z + 5) < 2) {
      libraryToastShown = true;
      hud?.toast(`📚 ${t('lockedLibrary')}`);
    }

    guide.update(dt, pos, currentGoal());

    // Screen-space labels.
    const p = project(player.group.position, 2.6);
    playerTag.place(p.x, p.y, p.visible && stage !== 'class');
    const tp = project(teacher.group.position, 2.9);
    teacherTag.place(tp.x, tp.y, tp.visible && pos.distanceTo(teacher.group.position) < 22 && stage !== 'talking' && stage !== 'class');
    bubble.place(tp.x, tp.y, tp.visible);
  }

  // Sun follows the player so shadows stay sharp nearby.
  sun.position.set(pos.x + 12, 25, pos.z + 10);
  sun.target.position.set(pos.x, 0, pos.z);

  // Ambient life: flag, swings, clouds, bell, teacher idle.
  const cloth = campus.flag.children[1] as THREE.Mesh;
  const posAttr = (cloth.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i) + 0.8;
    posAttr.setZ(i, Math.sin(time * 4 + x * 3) * 0.12 * x);
  }
  posAttr.needsUpdate = true;
  campus.swings.forEach((s, i) => (s.rotation.x = Math.sin(time * 1.6 + i * 1.3) * 0.25));
  campus.root.children.forEach((c) => { if (c.name === 'cloud') c.position.x += Math.sin(time * 0.1) * 0.01 * (c.userData.drift as number); });
  if (campusBellRing > 0) {
    campusBellRing -= dt;
    campus.bell.rotation.z = Math.sin(time * 30) * 0.4 * Math.min(1, campusBellRing);
  } else campus.bell.rotation.z = 0;
  teacher.update(dt, 0, 0);

  puffs.update(dt);
  hud?.tick(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/** Portrait phones see less to the sides, so pull the camera back and widen the view. */
function fitView(): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  const portrait = camera.aspect < 1;
  camera.fov = portrait ? 62 : 50;
  follow.distance = portrait ? 17 : 13;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', fitView);
fitView();

// Expose a tiny hook for automated browser tests.
(window as unknown as { __game: object }).__game = {
  get stage() { return stage; },
  get pos() { return { x: pos.x, z: pos.z }; },
  get points() { return points(); },
  teleport(x: number, z: number) { pos.set(x, 0, z); },
};

frame();
void boot();
