import type { Frame, Group, Inst, PieceInfo, Score, SizeId } from './types';
import { SecondScreen } from './ui/second';
import { GROUP } from './types';
import { loadIndex, loadScore, marking, writtenLevel, writtenRate } from './score';
import { Orchestra, SEATS } from './audio/orchestra';
import { Camera } from './conduct/camera';
import type { CameraTrouble } from './conduct/camera';
import { AutoConductor } from './conduct/figure';
import { calls, Entries, Lines, SIDE, sounding, Temper, upper } from './company';
import type { Entry } from './company';
import { Follower } from './conduct/follower';
import { Gestures } from './conduct/gestures';
import { Keys, PointerBaton } from './conduct/pointer';
import { Stage } from './stage/stage';
import type { Quality } from './stage/stage';
import { Silent } from './silent';
import { Encore, Take } from './take';
import { deeds, FUN, lists, prizes, share, together } from './baton';
import type { Friend, Turn } from './baton';
import { arrived, decide, mayAsk, performed } from './count';
import { letter } from './note';
import { BOW, bars, canFilm, compose, hasPicture, FRAME, highlight, MUSIC, Reel, stageSize } from './clip';
import { cutting } from './edit';
import type { Cut, Layout } from './edit';
import { Self } from './self';
import type { Want } from './clip';
import { arrange, clockOf, LONGEST, match } from './open/arrange';
import type { Role } from './open/arrange';
import { readMusic } from './open/file';
import { Unreadable } from './open/tune';
import type { Tune } from './open/tune';
import type { PageView } from './page/view';
import { loadPlace, PLACES } from './places';
import type { PlaceId } from './places';
import { Practice } from './practice';
import { NAME } from './brand';
import { Eye } from './ui/eye';
import { keyName, toneOf, Ui } from './ui/ui';
import type { Way } from './ui/ui';

type Phase = 'house' | 'loading' | 'setup' | 'practice' | 'playing' | 'handover' | 'paused' | 'curtain' | 'encore' | 'clip';

arrived('the hall'); // before anything is loaded, so that somebody who gives up is counted too
const ask = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches;
const quality = ask.get('quality') as Quality | null;
const stage = new Stage(document.getElementById('stage') as HTMLCanvasElement, quality ?? undefined);
stage.locked = !!quality;
stage.onGone = () => ui?.say('The graphics card stopped drawing. Load the page again to bring the hall back.', 60);

let pieces: PieceInfo[] = [], piece: PieceInfo, score: Score, ui: Ui;
let band: Orchestra | null = null, follower: Follower | null = null, auto: AutoConductor | null = null, take = new Take(), encore: Encore | null = null;
let phase: Phase = 'house', way: Way = touch || stage.soft ? 'pointer' : 'camera', size: SizeId = 2, key = 0, muted = false;
let frame: Frame | null = null, listening = false, run = 0;
let armed = false, calmSince = 0, startedAt = 0, endedAt = 0, bows = 0, bowing = false, nextView = 0, viewNo = 0;
let hints: { when: (t: number) => boolean; text: string }[] = [], lastSay = 0;

// small things worth remembering, on this device only
const recall = (k: string): string => { try { return localStorage.getItem(`semiconductor.${k}`) ?? ''; } catch { return ''; } };
const keep = (k: string, v: string) => { try { if (v) localStorage.setItem(`semiconductor.${k}`, v); else localStorage.removeItem(`semiconductor.${k}`); } catch { /* private window */ } };
let name = recall('name'), place: PlaceId = (PLACES.some((p) => p.id === recall('place')) ? recall('place') : 'wooden') as PlaceId;
/** Who tonight's performance is for. */
let dear = recall('dear');
let practice: Practice | null = null, wantPractice = false, closed = false, wasT = 0;

/** Tidies a name: any script, no stray spaces, and never longer than a line can hold. */
function tidy(n: string): string {
  const t = n.normalize('NFC').replace(/[\p{Cc}\p{Cs}\p{Co}\u202A-\u202E\u2066-\u2069]/gu, '').replace(/\s+/g, ' ').trim();
  const cut = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(t)].map((x) => x.segment) : [...t];
  return cut.slice(0, 40).join('');
}
function setName(n: string): void {
  name = tidy(n); keep('name', name); keep('met', 'yes');
  ui.name(name); ui.show('house');
  if (waiting) { waiting = false; wantPractice = false; void begin(false); }
}
/** Someone is on their way to the podium, and is only asked for a name first. */
let waiting = false;
function takePodium(): void { if (!recall('met')) { waiting = true; ui.show('door'); if (!touch) ui.focusName(); return; } wantPractice = false; void begin(false); }

const clock = () => band?.now ?? 0;
const gestures = new Gestures(), camera = new Camera(clock, stage.soft), baton = new PointerBaton(document.getElementById('touch')!, clock), keys = new Keys(clock);
const eye = new Eye(camera, recall('camera') !== 'hidden', (open) => { keep('camera', open ? '' : 'hidden'); }, recall('eye'), (at) => keep('eye', at));
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

const insts = (): Inst[] => score.parts.map((p) => p.inst);
const players = () => insts().reduce((n, i) => n + SEATS[i][size], 0);

function seat(): void {
  stage.love = !!dear || !!piece.romantic;
  stage.setKey(toneOf(piece.tonic) + key, piece.mode === 'minor');
  stage.setOrchestra(insts(), size);
  ui.orchestra(size, players());
}

let picking = 0;
async function pick(id: string): Promise<void> {
  const mine = ++picking;
  piece = id === 'own' ? mineScore! : pieces.find((p) => p.id === id)!;
  key = 0;
  ui.pick(piece); ui.key(keyName(piece, key));
  const s = id === 'own' ? mineScore! : await loadScore(id);
  if (mine !== picking) return;
  score = s; silent = null;
  if (!stage.place) await stage.setPlace(place);
  await Promise.all([dim(0.12), stage.prepare(insts())]);
  if (mine !== picking) return;
  seat();
  void stage.warm().then(() => { if (mine === picking) lightUp(); });
}

async function setPlace(p: PlaceId): Promise<void> {
  if (p === place && stage.place === p) return;
  place = p; keep('place', p); ui.place(p);
  await Promise.all([dim(0.3), loadPlace(p)]);
  if (place !== p) return;
  await stage.setPlace(p);
  band?.setPlace(p);
  seat(); stage.go('house', 0);
  await stage.warm(); if (place === p) lightUp();
}

// the picture fades while the hall is rebuilt
let lightGoal = 1;
const dim = async (s: number) => { lightGoal = 0; await wait(s); };
const lightUp = () => { lightGoal = 1; };

// --- music from the person's own files ----------------------------------------

let mineScore: Score | null = null, draft: { tune: Tune; roles: Role[]; from: number; name: string } | null = null, opening = 0;
async function openFile(f: File): Promise<void> {
  if (phase !== 'house') return;
  const turn = ++opening; draft = null;
  ui.reading(f.name);
  try {
    const tune = await readMusic(f);
    if (turn !== opening) return;
    draft = { tune, roles: match(tune), from: 0, name: f.name };
    cast(true);
  } catch (e) {
    if (turn !== opening) return;
    if (!(e instanceof Unreadable)) console.warn(e);
    ui.unreadable(e instanceof Unreadable ? e.message : 'Something in this file is damaged. If you can, save it again and try once more.');
  }
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function cast(fresh: boolean): void {
  const { tune, roles, from } = draft!, k = clockOf(tune), some = roles.some((r) => r !== 'none');
  const s = some ? tryArrange() : null, long = k.total > LONGEST;
  const facts = !some ? 'Give at least one part to somebody.' : !s ? 'There is nothing in these parts that our players can play.' : [`${s.parts.length === 1 ? 'One section plays' : `${s.parts.length} sections play`}`, mmss(s.seconds), `${Math.round((s.length * 60) / s.seconds / s.pulse)} beats a minute`, keyName(s, 0)].join(' · ');
  ui.casting(tune.title, long && s ? `${facts}. The whole piece takes ${mmss(k.total)}, so choose where to begin.` : facts, tune.parts.map((p, i) => ({ name: p.name, notes: p.notes.length, role: roles[i] })), long ? { bars: k.bars.findIndex((_, i) => k.total - k.secs[i] < 60) || k.bars.length - 1, at: from, label: (b) => mmss(k.secs[b] ?? 0) } : null, fresh);
  ui.castable(!!s);
}
function tryArrange(): Score | null { try { const s = arrange(draft!.tune, draft!.roles, draft!.from); return s.parts.length ? s : null; } catch (e) { console.warn(e); return null; } }
function seatOwn(ok: boolean): void {
  opening++;
  const s = ok && draft ? tryArrange() : null; draft = null;
  ui.show('house');
  if (s) { mineScore = s; ui.ownPiece(s); void pick('own'); }
}

// --- the view ---------------------------------------------------------------

type Look = 'behind' | 'own' | 'score';
const LOOKS: Look[] = ['behind', 'own', 'score'], LABEL: Record<Look, string> = { behind: 'From behind', own: 'Your eyes', score: 'The score' };
// through your own eyes, unless you've chosen otherwise
let look: Look = LOOKS.includes(recall('eyes') as Look) ? (recall('eyes') as Look) : 'own';
/** Moves to the next view. The music carries on underneath. */
function nextLook(): void {
  if (phase !== 'playing' && phase !== 'setup' && phase !== 'practice') return;
  setLook(LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length]);
  keep('eyes', look);
  if (phase === 'playing') looked = lookedNow = true;
}
function setLook(l: Look): void {
  look = l;
  stage.see(l === 'behind' ? 'behind' : 'own'); stage.shelf = l === 'score' ? 0.77 : 0;
  ui.view(LABEL[LOOKS[(LOOKS.indexOf(l) + 1) % LOOKS.length]], l === 'score');
  if (l !== 'behind') void openPages();
}

/** The full score in its own window, for somebody with another screen. The hall then shows the players. */
const second = new SecondScreen((open) => ui.twoScreens(open), dropped);
function openSecond(): void {
  const was = second.open;
  if (!second.toggle()) return ui.say('Your browser kept the window closed. Allow pop-ups for this page, then press it again.', 7);
  if (!was && look === 'score') setLook('own');
}

// the written score is only fetched by those who look at it
let pages: PageView | null = null, pagesFor = '', fetching = false;
async function openPages(): Promise<void> {
  if (pages || fetching) return;
  fetching = true;
  try { const { PageView } = await import('./page/view'); pages = await PageView.open(ui.sheet); } catch (e) { console.warn(e); }
  fetching = false;
}
/** Keeps the open score, or the one on the stand, at the right bar. */
function turnPages(pos: number, rate: number): void {
  if (!pages || look === 'behind' || !score) return;
  const now = `${score.id}/${score.title}/${key}`;
  if (pagesFor !== now) { pagesFor = now; pages.set(score, key); }
  if (look === 'score') pages.follow(pos, rate);
  else { const d = pages.onStand(stage.desk.page, pos); if (d.drawn) stage.desk.refresh(d.turned); }
}

async function setSize(s: SizeId): Promise<void> {
  const next = clamp((s as number) === 9 ? size + 1 : (s as number) === -1 ? size - 1 : s, 0, 3) as SizeId;
  if (next === size) return;
  size = next;
  ui.orchestra(size, players());
  if (band && follower && phase === 'playing') band.tick(follower, 0.7); // the notes on their way are safe while the hall changes
  band?.setSize(size);
  seat();
}

function shiftKey(by: number): void {
  key = clamp(key + by, -6, 6);
  if (band) band.key = key;
  ui.key(keyName(piece, key));
  stage.setKey(toneOf(piece.tonic) + key, piece.mode === 'minor');
}

function setWay(w: Way): void { way = w; ui.way(w); }

// --- taking the podium ------------------------------------------------------

async function begin(listen: boolean): Promise<void> {
  if (!score || phase === 'loading') return;
  const going = enter(listen), mine = run;
  try { await going; } catch (e) { console.warn(e); if (mine === run) stranded('Something went wrong behind the curtain.', 'Try once more. If it happens again, load the page again.'); }
}
/** It can't go on. Never a shut curtain without a word and a way back. */
function stranded(head: string, sub: string): void { patient = false; ui.load(null); camera.close(); instead = null; phase = 'house'; ui.ready(head, sub, 'Back to the programme'); }

/** What the button on the closed curtain does, while there is one. */
let instead: (() => void) | null = null, patient = false;
const other = () => (touch ? 'Use touch instead' : 'Use the mouse instead');
/** Says what is being waited for, as soon as it takes longer than it should, and offers a way past it. */
function patience(mine: number, usual: () => void, part: () => number | null, noCamera: () => void): void {
  let was = '', since = performance.now(), had = -1, said = '';
  patient = true;
  const look = setInterval(() => {
    if (mine !== run || !patient) { clearInterval(look); return; }
    const k = part(), what = camera.step === 'asking' ? 'asking' : k !== null ? 'music' : camera.step;
    if (what !== was || (what === 'music' && k !== had)) { was = what; had = k ?? -1; since = performance.now(); }
    const s = (performance.now() - since) / 1000;
    const words: [string, string, string, string, () => void] | null =
      what === 'asking' && s > 1 ? ['asking', 'May the camera see you?', 'Your browser is asking, near the top of the window. The picture never leaves this device.', other(), noCamera]
      : what === 'music' && s > 7 ? ['music', 'The instruments are still on their way.', 'The connection is slow right now. They’ll come as soon as they can.', 'Back to the programme', home]
      : what === 'starting' && s > 3 ? ['starting', 'Your camera is waking up.', 'On some computers this takes half a minute. Close other programs that use it, like a video call.', other(), noCamera]
      : what === 'tracker' && s > 3 ? ['tracker', 'Nearly there.', 'The part that follows your hands is getting ready. The first time takes longest.', other(), noCamera] : null;
    if ((words?.[0] ?? '') === said) return;
    said = words?.[0] ?? '';
    if (words) { ui.ready(words[1], words[2], words[3]); instead = words[4]; } else { instead = null; usual(); }
  }, 250);
}

let toldDeaf = false;
async function enter(listen: boolean): Promise<void> {
  countLast();
  const mine = ++run;
  if (!onlyFriends) turns = [];
  onlyFriends = false; turn = 0;
  listening = listen; paused = false; part = 0;
  phase = 'loading';
  encore = null; follower = null; frame = null; take = new Take(); auto = null; armed = false; endedAt = 0; bows = 0;
  // sound may only begin inside the tap itself
  const first = !band;
  band ??= new Orchestra();
  const sound = band.wake();
  if (first) band.onNote = (n) => { stage.strike(n, n.at - band!.now); if (phase === 'playing') take.notes++; };
  calmSince = 0; self.forget(); // a yes counts for one performance
  practice = null; stage.lesson = null; ui.practice(null);
  const usual = () => ui.ready(piece.title, [turns.length ? `${turns[0].name} begins` : name && !listen ? `conducted by ${name}` : '', dear && !listen ? `for ${dear}` : ''].filter(Boolean).join(', ') || 'The players are taking their seats.');
  ui.show('ready'); ui.drawn(true); usual(); ui.load(0);
  let watching: Promise<CameraTrouble | 'chosen'> | null = null, arrived: number | null = 0, chose = () => {};
  if (!listen && way === 'camera') { camera.recentre(); watching = Promise.race([camera.open(), new Promise<'chosen'>((r) => { chose = () => r('chosen'); })]); }
  instead = null;
  patience(mine, usual, () => arrived, () => { chose(); byHand(); });
  // the curtain closes, and everything that has to be fetched arrives behind it
  const shut = drawShut(mine);
  const heard = await sound;
  if (mine !== run) return;
  try {
    await band.sampler.open();
    if (mine !== run) return;
    band.setMuted(muted); band.key = key; band.setPlace(place); band.setSize(size); band.setScore(score);
    await band.sampler.load(insts(), Orchestra.arts(score), (k) => { arrived = k; if (mine === run) ui.load(k); });
  } catch (e) {
    console.warn(e);
    if (mine === run) stranded('The instruments didn’t arrive.', 'Check your connection, then try again.');
    return;
  }
  if (mine !== run) return;
  arrived = null; ui.load(null);
  band.tuneUp();
  band.prepareApplause();
  if (watching) {
    const trouble = await watching;
    if (mine !== run) return;
    if (trouble !== 'none' && trouble !== 'chosen') { patient = false; usePointer(trouble); await wait(3.6); if (mine !== run) return; }
  }
  patient = false; instead = null;
  if (!heard && !toldDeaf) { toldDeaf = true; ui.ready('We can’t find your speakers.', 'You can still conduct, in silence. For sound, connect speakers or headphones and load the page again.'); await wait(4.5); if (mine !== run) return; }
  follower = new Follower(score);
  gestures.reset();
  gestures.latency = !listen && way === 'camera' ? 0.07 : 0;
  hints = coaching();
  await shut; if (mine !== run) return;
  await raise(mine, !listen && (way === 'camera' || schooling()) ? 'setup' : 'podium'); if (mine !== run) return;
  phase = 'setup';
  calmSince = 0; inFrame = 0; lastSeen = -9; wasNow = clock();
  navigator.wakeLock?.request('screen').catch(() => {});
  if (listen) auto = new AutoConductor(score, follower);
  else if (way === 'pointer') baton.open();
  else if (way === 'keys') keys.open();
  if (listen || way !== 'camera') setTimeout(() => { if (mine === run && phase === 'setup') toPodium(); }, 200);
}
const schooling = () => !listening && !turns.length && (wantPractice || !recall('practised'));

// --- the curtain ------------------------------------------------------------

let hurry: (() => void) | null = null, been = !!recall('practised');
async function drawShut(mine: number): Promise<void> {
  if (stage.calm) await dim(0.3); else { stage.curtainCloth.draw(false, 0.9); await wait(1.15); }
  if (mine !== run) return;
  stage.reset(); stage.go('house', 0);
}
/** It opens on the whole hall and everybody in it, and then you walk up to the podium. Shorter for people who have been here before, and anyone can hurry it along. */
async function raise(mine: number, to: 'setup' | 'podium'): Promise<void> {
  const early = new Promise<void>((r) => { hurry = r; }), rest = (s: number) => Promise.race([wait(s), early]), first = !been; been = true;
  let skipped = false; void early.then(() => { skipped = true; ui.ready('', ''); }); // the button goes at once: a second press would mean the mouse instead of the camera
  if (stage.calm) { stage.go(to, 0); stage.curtainCloth.draw(true, 0.01); ui.drawn(false); ui.ready('', ''); lightUp(); hurry = null; return; }
  await rest(first ? 1.1 : 0.4);
  stage.curtainCloth.draw(true, first ? 3 : 1.8); ui.ready('', '', first ? 'Skip' : ''); ui.drawn(false);
  await rest(first ? 3.6 : 0.7);
  if (mine === run && !skipped) { stage.go(to, first ? 7 : 3, first); await rest(first ? 7.1 : 3.1); }
  hurry = null;
  if (mine !== run || !skipped) return;
  if (stage.curtainCloth.open < 1) stage.curtainCloth.draw(true, 0.7);
  stage.go(to, 1.1); await wait(1.1);
}

/** On with the mouse or a finger. */
function byHand(): void { instead = null; way = 'pointer'; ui.way(way); self.forget(); camera.close(); ui.ready(piece.title, 'The players are taking their seats.'); }
function usePointer(trouble: CameraTrouble): void {
  byHand();
  const hand = touch ? 'your finger' : 'the mouse';
  const head: Partial<Record<CameraTrouble, string>> = { blocked: 'The camera is switched off for this page.', locked: 'This computer’s settings keep the camera off.', missing: 'There’s no camera here.', busy: 'Another program is using the camera.', dark: 'The camera is on, but it sends no picture.', unanswered: 'We’ll leave the camera off.' };
  ui.ready(head[trouble] ?? 'The camera couldn’t start.', `That’s fine. Conduct with ${hand} instead.`);
}

function toPodium(): void {
  stage.attentive = true; glowing = null;
  if (!paused && schooling()) return rehearse();
  self.start(camera.live);
  const mine = run; // a breath of silence, so that a hand still moving from before doesn't begin the piece
  setTimeout(() => { if (mine === run) armed = true; }, 900);
  calmSince = 1;
  if (stage.view !== 'podium') stage.go('podium', 3);
  band!.hush(0.9);
  const tip = listening ? '' : way === 'keys' ? 'Press space in time. The first press begins.' : way === 'pointer' ? (touch ? 'Slide up, then down. The first downbeat begins.' : 'Move up, then down. The first downbeat begins.') : 'Bring them down to begin.';
  if (turns.length) return ui.ready(`${turns[turn].name}, they’re watching you.`, tip);
  ui.ready(listening ? 'Listen.' : way === 'camera' ? 'They’re watching you.' : 'The hall is quiet.', tip);
}

// --- the practice -----------------------------------------------------------

function rehearse(): void {
  phase = 'practice'; armed = true; wantPractice = false; closed = false;
  practice = new Practice(score, way, touch);
  follower = new Follower(practice.score);
  band!.hush(0.8); band!.setScore(practice.score); band!.rewind();
  if (stage.view !== 'setup') stage.go('setup', 2.4);
  practice.begin(clock()); wasT = clock();
  ui.ready('A quick practice first.', ''); ui.practice(0);
}

function rehearsing(now: number, level: number, aim: number, pull: number): void {
  const p = practice!, dt = Math.min(0.1, now - wasT); wasT = now;
  const fresh = p.update(now, dt, { level, aim, pull, raised: false, resting: false, moving: way !== 'keys' && !!gestures.reading.moving }, follower!, closed);
  closed = false;
  if (fresh) {
    if (p.over) return practised();
    if (p.lesson === 'hold') { band!.silence(0.5); follower = new Follower(p.last); follower.mode = 'maestro'; band!.setScore(p.last); band!.rewind(); }
  }
  if (p.again(follower!)) { follower = new Follower(p.last); follower.mode = 'maestro'; band!.rewind(); }
  const w = p.words(now);
  glowing = p.glowing ? { insts: insts().filter((i) => GROUP[i] === p.glowing), k: 0.6 + 0.4 * Math.sin(now * 5) } : null;
  ui.ready(w.head, w.sub); ui.practice(p.step);
  stage.lesson = way === 'keys' || w.done || (way === 'camera' && eye.open && eye.guide) ? null : p.show(now);
}

/** Straight on into the performance. */
function practised(): void {
  keep('practised', 'yes');
  const mine = run;
  practice = null; stage.lesson = null; armed = false; phase = 'setup';
  ui.practice(null); ui.load(null);
  ui.ready(name ? `You’re all set, ${name}.` : 'You’re all set.', `Next: ${piece.title}.`);
  band!.silence(0.6);
  setTimeout(() => {
    if (mine !== run) return;
    band!.setScore(score); band!.rewind(); follower = new Follower(score); gestures.reset(); hints = coaching(); calmSince = 1;
    toPodium();
  }, 2600);
}

/** Camera only: into the frame, arms wide, hands up, silence. */
let lastSeen = -9, inFrame = 0, wasNow = 0;
function prepare(now: number): void {
  if (way !== 'camera' || listening || armed || calmSince === 1) return;
  const dt = Math.min(0.2, Math.max(0, now - wasNow)), other = touch ? 'Use touch instead' : 'Use the mouse instead';
  wasNow = now;
  if (camera.present) { lastSeen = now; inFrame += dt; }
  if (now - lastSeen > 1) { // a blink of the tracker is not a person leaving
    inFrame = 0;
    ui.ready('Step back until the camera sees you.', 'Head, shoulders and both hands. Good light helps.', other);
  } else if (!calmSince) {
    if (paused) ui.ready('There you are.', 'They kept your place.', other); else ui.ready('Stretch your arms out wide.', 'The figure of light is you.', other);
    // people who go straight to raised hands are ready too
    if (camera.spread || inFrame > (paused ? 1.2 : 8) || (inFrame > 2 && gestures.reading.raised)) { calmSince = now; stage.beat(1); stage.you.glow = 2.4; }
  } else {
    ui.ready('Now raise your hands.', 'The players will fall silent.');
    if (now - calmSince > 0.9 && (gestures.reading.raised || now - calmSince > 7)) toPodium();
  }
}

/** The first downbeat of the piece, or of the next friend's part. */
function firstBeat(at: number): void {
  startedAt = at;
  phase = 'playing'; askFilm();
  ui.show('play');
  const back = paused; paused = false; if (back) self.pause(false);
  looked = turn || back ? looked : false; if (!back) lookedNow = false;
  away = turn || back ? away + at - leftAt : 0;
  if (turns.length && !back) turns[turn].t0 = at - away;
  if (turn || back) { hints = []; lastSay = at; stage.attentive = true; return; }
  take.beats = [];
  if (!touch) void band!.sampler.loadMore(insts());
  lastSay = at; freshPlayers(); stage.attentive = true;
}

const onBeat = (t: number, strength: number, lost = false) => {
  if (!follower || !band || !armed || (phase !== 'setup' && phase !== 'playing' && phase !== 'practice') || follower.state === 'ended') return;
  const now = band.now;
  if (phase === 'practice') { practice!.heard(t); follower.beat(t, now); stage.beat(strength); return; }
  if (follower.state === 'waiting') firstBeat(now);
  follower.beat(t, now, lost);
  take.beats.push({ t: now - away, strength }); fell = true;
  const b = take.beats.slice(-5).map((x) => x.t), gaps = b.slice(1).map((x, i) => x - b[i]), mean = gaps.reduce((x, y) => x + y, 0) / (gaps.length || 1);
  steady = gaps.length < 4 ? 0.5 : 1 - Math.max(...gaps.map((g) => Math.abs(g - mean))) / mean;
  stage.beat(strength);
};
gestures.onBeat = onBeat;
gestures.onClose = () => { closed = true; if (follower?.waitingAt != null) follower.cutoff(clock()); };
keys.onBeat = (t) => onBeat(t, 0.7);
const hear = (f: Frame) => { frame = f; gestures.push(f); };
camera.onFrame = (f) => { hear(f); };
camera.onHead = nextLook;
baton.onFrame = (f) => { if (phase !== 'curtain' || f.left.seen || f.right.seen) hear(f); };

// --- during the music -------------------------------------------------------

function coaching(): typeof hints {
  if (listening) return [];
  const r = gestures.reading;
  if (way === 'keys') return [{ when: (t) => t > 9, text: 'Up and down arrows change how loud they play.' }, { when: (t) => t > 24, text: 'Left and right call on one side of the orchestra.' }];
  return [
    // a hint only helps when the music agrees with it
    { when: (t) => t > 9 && r.level < 0.45 && asked() > 0.5, text: 'Bigger gestures, bigger sound.' },
    { when: (t) => t > 14 && r.level > 0.62 && asked() < 0.45, text: 'Small movements make them whisper.' },
    { when: (t) => t > 20 && plays('low strings'), text: 'Lean to the cellos, on your right, to bring them out.' },
    { when: (t) => t > 26 && plays('high strings'), text: 'Lean to the violins, on your left, to bring them out.' },
    { when: (t) => t > 32 && way === 'camera' && gazeOn && !stage.calm && stage.you.first, text: 'Turn or tilt your head, and you’ll see the players on that side.' },
    { when: (t) => t > 40 && way === 'camera', text: 'Hands on your head changes the view. One of them is the score.' },
    { when: (t) => t > 40 && way !== 'camera' && !touch, text: 'Press V to change the view. One of them is the score.' },
    { when: (t) => t > 52 && !!follower && follower.rate > follower.written * 0.9, text: 'Slow down, and they’ll slow down with you.' },
  ];
}
/** How loud the page is around here, and whether a family has anything to play. */
const asked = () => (follower ? writtenLevel(score, follower.pos, score.pulse * 8) : 0.5);
const plays = (g: Group) => !!follower && sounding(score, [g], follower.pos, follower.pos + score.pulse * 6);
let reaching = 0, rested = 0;
/** Someone reaches for players who have nothing to play yet. Say so, or they'll think it's their fault. */
function resting(aim: number, pull: number, dt: number): string | null {
  const side: Group = aim < 0 ? 'high strings' : 'low strings';
  reaching = Math.abs(aim) > 0.45 && pull > 0.4 && score.parts.some((p) => GROUP[p.inst] === side) && !sounding(score, [side], follower!.pos - score.pulse, follower!.pos + score.pulse * 4) ? reaching + dt : 0;
  if (reaching < 1.2 || rested > 1) return null;
  reaching = 0; rested++;
  const next = score.parts.some((p) => GROUP[p.inst] === side && p.notes.some((n) => n.t > follower!.pos));
  return `The ${side === 'high strings' ? 'violins' : 'cellos'} are resting. ${next ? 'They’ll glow before they come in.' : 'They’re done for tonight.'}`;
}

// --- passing the baton --------------------------------------------------------

let friends: Friend[] = [], turns: Turn[] = [], turn = 0, hired: number[] = [], looked = false, lookedNow = false, onlyFriends = false;
/** Seconds spent handing over. They're taken out of what is kept, so that a clip never shows people changing places. */
let away = 0, leftAt = 0;
function gather(f: Friend[]): void {
  friends = f; hired = []; turn = 0;
  const cuts = share(score, f.length);
  turns = cuts.slice(1).map((to, i) => ({ ...f[i], from: cuts[i], to, t0: 0, t1: 0, fun: null, deeds: null }));
  wantPractice = false; onlyFriends = true; void begin(false);
}
/** Closes one friend's part and keeps what they did. */
function closeTurn(now: number): void {
  const t = turns[turn]; t.t1 = now - away;
  t.deeds = deeds(take.moments, take.beats, score, t, entries?.list ?? [], lookedNow);
}
/** The music comes to rest at a bar line, and waits for the next pair of hands. */
function handOver(now: number): void {
  closeTurn(now); leftAt = now;
  phase = 'handover'; armed = false; glowing = null; follower!.rest(); band!.silence(1.6); stage.attentive = true;
  baton.close(); ui.quiet();
  const from = turns[turn], to = turns[++turn];
  const mine = run;
  setTimeout(() => { if (mine === run && phase === 'handover') { ui.friends.handover(from.name, to.name, way === 'camera'); ui.show('pass'); } }, 900);
}
/** The next friend has said that they have it. */
function taken(): void {
  if (phase === 'handover') again();
}
/** Ready at the same place in the music, for the next first beat. */
function again(): void {
  band!.rewind(); band!.seek(follower!.pos);
  gestures.reset(); closed = false; frame = null; phase = 'setup'; calmSince = 0; inFrame = 0; lastSeen = -9; wasNow = clock();
  if (way === 'camera') camera.recentre(); else if (way === 'pointer') baton.open(); else keys.open();
  ui.show('ready'); ui.ready(turns.length ? turns[turn].name : 'Whenever you’re ready.', ''); ui.load(null);
  const mine = run; if (way !== 'camera') setTimeout(() => { if (mine === run && phase === 'setup') toPodium(); }, 500);
}

// --- stopping before the end ------------------------------------------------

/** They rest until somebody decides: a bow for what there is, going on with the next first beat, or leaving. */
let paused = false;
/** How much of the piece was played, when it ended early. 0 for a whole one. */
let part = 0;
function askStop(): void {
  if (!paused) { leftAt = clock(); follower!.rest(); band!.silence(0.9); self.pause(true); }
  paused = true; phase = 'paused'; armed = false; glowing = null; baton.close(); keys.close(); ui.quiet();
  const long = take.moments.length > 60 && take.end - take.moments[0].t > 10;
  ui.stopping(!turns.length, turns.length || !canFilm() ? 'no' : !long ? 'short' : self.filming ? 'me' : 'hall');
}
function goOn(): void { if (phase === 'paused') again(); }
function bowNow(): void {
  if (phase !== 'paused' || turns.length) return;
  paused = false; self.pause(false); take.trim(); part = clamp(follower!.pos / score.length, 0.01, 1);
  ending(clock()); counted = true; // only a whole performance is counted as one
  if (way === 'camera' && eye.open) ui.say('Step back into view. This is for you.', 4);
}
/** It's over, one way or the other. */
function ending(now: number): void {
  summed = take.summary((p) => writtenRate(score, p), cuesOn && entries ? entries.list : null); glowing = null; curtainStep = 0; counted = listening; felt = '';
  if (turns.length) closeTurn(now);
  finish(now);
}

const people = () => turns.map((t) => t.name);
function evening(): void {
  const won = prizes(turns.map((t) => t.deeds!));
  ui.friends.show(`${piece.title}, conducted by ${together(people())}`, turns.map((t, i) => ({ name: t.name, first: t.first, prize: won[i], tried: t.deeds!.tried })), lists(turns, hired), filmable() && canFilm());
  ui.show('board');
}
function hire(i: number): void { hired.push(i); if (hired.length >= turns.length) evening(); else ui.friends.hire(people(), hired.length); }
function rate(i: number): void {
  if (phase === 'handover') { turns[turn - 1].fun = i; return; }
  turns[turn].fun = i;
  const mine = run; setTimeout(() => { if (mine === run && ui.on === 'pass') ui.friends.hire(people(), hired.length); }, 450);
}
/** The same friends, starting with the one who waited longest. */
function anotherRound(): void { baton.close(); band?.silence(0.6); gather([...friends.slice(1), friends[0]]); }

// --- the note -----------------------------------------------------------------

function openNote(): void {
  const l = letter(take, score, cuesOn && entries ? entries.list : [], { name, dear, piece: piece.title, by: piece.id === 'own' ? '' : piece.composer === 'Scottish traditional' ? '' : piece.composer, hall: PLACES.find((p) => p.id === place)!.name.replace('The ', '').replace(/\b\w/g, (x) => x.toUpperCase()), players: players(), when: new Date(), looked, part });
  baton.close(); void ui.friends.letter(l, mayAsk); ui.show('note');
}
/** Goes out at most once for a performance, and only if they've said yes to being counted. */
let counted = true;
function countLast(): void {
  if (counted) return;
  counted = true;
  performed({ piece: piece.id === 'own' ? 'their own' : piece.id, place, players: players(), way, friends: turns.length, fun: felt });
}
let felt = '';
function closeNote(): void { ui.show('after'); if (way !== 'camera') baton.open(); }
async function tellFriend(): Promise<void> {
  const url = location.origin + location.pathname, text = 'I just conducted an orchestra by waving my arms. Your turn:';
  try {
    if (touch && navigator.share) { await navigator.share({ title: NAME, text, url }); return; }
    await navigator.clipboard.writeText(`${text} ${url}`); ui.friends.told('Copied. Paste it to somebody who should stand up there.');
  } catch (e) { if ((e as Error).name !== 'AbortError') ui.friends.told(`Send them this: ${url}`); }
}
/** From a phone to their own laptop. Gives back what the button should say now. */
async function toLaptop(): Promise<string> {
  const url = location.origin + location.pathname, again = 'Send this to your laptop';
  try {
    if (navigator.share) { await navigator.share({ title: `${NAME}: conduct with both arms`, url }); return again; }
    await navigator.clipboard.writeText(url); return 'Link copied. Open it on your laptop';
  } catch (e) { return (e as Error).name === 'AbortError' ? again : `Open ${location.host} on your laptop`; }
}

let entries: Entries | null = null, temper = new Temper(), lines = new Lines(() => true), glowing: { insts: Inst[]; k: number } | null = null, fell = false, steady = 1, cuesOn = recall('cues') !== 'off', named = 0;
/** Before every performance the players are fresh, and have forgotten everything. */
function freshPlayers(): void {
  entries = new Entries(score); temper = new Temper(); lines = new Lines((i) => score.parts.some((p) => p.inst === i)); glowing = null; steady = 1; named = 0; reaching = rested = 0;
}
let gazeOn = recall('gaze') !== 'off';
function toggleGaze(): void { gazeOn = !gazeOn; keep('gaze', gazeOn ? '' : 'off'); ui.gaze(gazeOn); }
function toggleCues(): void { cuesOn = !cuesOn; keep('cues', cuesOn ? '' : 'off'); ui.cues(cuesOn); }

/** Sections that are about to come in, and what they do when you bring them in. */
function company(now: number, level: number, aim: number, pull: number): void {
  const landed = fell; fell = false; glowing = null;
  if (!entries || !cuesOn || !follower) return;
  const c = entries.coming(follower.pos, follower.rate);
  if (c && !c.entry.done) {
    glowing = { insts: c.entry.insts, k: c.glow * (0.75 + 0.25 * Math.sin(now * 7)) };
    if (!listening && c.glow > 0.35 && !told.has(c.entry) && now - lastSay > (named < 3 ? 5 : 9)) { told.add(c.entry); named++; ui.say(invite(c.entry), 2.2); lastSay = now; }
  }
  if (listening) return;
  const hit = entries.answer(follower.pos, { level, aim, pull }, landed);
  if (!hit) return;
  stage.greet(hit.insts); band!.lift(hit.insts);
  if (entries.given === 1 || entries.given % 3 === 0) { const l = lines.pick('brought'); if (l) { ui.say(l, 2.2); lastSay = now; } }
}
const told = new WeakSet<Entry>();
/** The first few times it says where to reach. After that the name is enough. */
function invite(e: Entry): string {
  const who = upper(calls(e)), side = SIDE[e.groups[0]];
  if (named >= 3 || way === 'keys') return `${who}!`;
  return side < 0 ? `${who}, on your left.` : side > 0 ? `${who}, on your right.` : `${who}! Give them a clear beat.`;
}

/** One voice, never chatty: a hint, a cue or a joke, with room between them. */
function speak(now: number, dt: number, aim: number, pull: number): void {
  if (!follower || listening) return;
  const t = now - startedAt, left = (score.length - follower.pos) / Math.max(0.2, follower.rate), playing = follower.state === 'playing' && follower.waitingAt === null;
  const say = (text: string | null, secs?: number) => { if (text) { ui.say(text, secs); lastSay = now; } };
  if (follower.state === 'holding' && now - lastSay > 6 && follower.waitingAt === null) { stage.glance(1.6); return say(lines.pick('hold')); }
  const f = playing ? temper.update(dt, follower.rate / follower.written, steady, t) : null;
  if (f && left > 6) {
    if (f.kind === 'grumble') stage.glance(3); else stage.beam(f.kind === 'beam' ? 0.24 : 0.3);
    if (now - lastSay > 3) return say(lines.pick(`${f.kind}_${f.why}`), 4);
  }
  const hush = left > 10 && !glowing ? resting(aim, pull, dt) : null;
  if (hush && now - lastSay > 2.5) return say(hush, 4);
  if (left < 14 || now - lastSay < 9 || glowing) return;
  const h = hints.findIndex((x) => x.when(t));
  if (h >= 0) { const [x] = hints.splice(h, 1); say(x.text, 5); }
}

const MARKS: [number, string][] = [[0.13, 'pp'], [0.28, 'p'], [0.42, 'mp'], [0.57, 'mf'], [0.76, 'f'], [2, 'ff']];
let mark = 'mf';
function markOf(level: number): string { // settles before it changes, so it doesn't flicker
  const i = MARKS.findIndex(([k]) => level < k), was = MARKS.findIndex(([, m]) => m === mark);
  if (i !== was) { const edge = i > was ? MARKS[was][0] : MARKS[i][0]; if (Math.abs(level - edge) > 0.025) mark = MARKS[i][1]; }
  return mark;
}

function finish(now: number): void {
  phase = 'curtain'; endedAt = now; portrait = thanked = keyBow = 0;
  ui.show('none');
  baton.close(); keys.close();
  if (!listening && way !== 'camera') baton.open(); // so that you can bow
}

/** Silence first. Then the house comes down. */
let curtainStep = 0;
function applause(now: number): void {
  const t = now - endedAt, s = summed!, late = part > 0 && way === 'camera' && eye.open && !camera.marks && !portrait && t < 12; // on their way back from the button
  if (curtainStep === 0 && t > 1.1) { curtainStep = 1; band!.applaud(s.joy, 13); stage.curtain(listening ? 0.7 : s.joy); stage.go('curtain', 4.6); }
  if (curtainStep === 1 && t > 2.6) { curtainStep = 2; }
  // then a moment for you alone: as large as the screen, with your name, under the roses
  if (curtainStep === 2 && t > 4.6 && !listening && !turns.length && !portrait && !late) {
    portrait = bowFrom = now; upright = roared = false; cheering = lastUp = keyLift = 0; const mirror = way === 'camera' && eye.open && !!camera.marks;
    ui.bow.open({ stream: mirror ? camera.video.srcObject as MediaStream : null, name, as: `Conductor of ${piece.id === 'own' ? 'tonight’s orchestra' : piece.title}`, hint: mirror ? 'They’re on their feet. Take a bow, or raise your arms to make them louder.' : way === 'keys' ? 'They’re on their feet. Press down to bow, and up to make them louder.' : touch ? 'They’re on their feet. Draw your finger down to bow, and up to make them louder.' : 'They’re on their feet. Draw the mouse down to bow, and up to make them louder.' });
    if (!mirror) stage.go('bow', 2.4); stage.blind = mirror; ui.show('bow');
  }
  if (portrait > 0 && curtainStep === 2 && now > Math.min(Math.max(portrait + 45, thanked + 5), Math.max(thanked ? thanked + 5 : portrait + 15, lastUp + 5))) leaveBow();
  if (curtainStep === 2 && t > 5 && (!portrait || portrait < 0) && !late) {
    curtainStep = 3;
    if (self.filming) { const end = clock(), at = thanked ? thanked - 1.5 : portrait === -1 ? bowFrom : endedAt; self.bow = self.at(Math.max(endedAt, Math.min(at, end - BOW))); void self.end(); }
    if (turns.length) { ui.friends.verdict(turns[turn].name); ui.show('pass'); return; }
    ui.bravo('Bravo.', name && !listening ? name : '', listening ? 'Now it’s your turn. They’re still in their seats.' : s.line, listening ? [] : s.facts, !listening && take.moments.length > 300, !listening && filmable() && canFilm());
    ui.show('after');
    if (!listening) ui.say('', 0.01);
  }
  if (curtainStep >= 1) stage.you.facing += (-1 - stage.you.facing) * 0.05;
  // a bow brings the house up again
  let bow = 0;
  if (listening) bow = Math.max(0, Math.sin(clamp((t - 4.2) / 2.6) * Math.PI));
  else if (way === 'camera' && frame?.joints) bow = clamp((tallness - frame.joints[1] - 0.1) / 0.3) + clamp((frame.crouch - 0.3) / 0.4);
  else if (frame?.right.seen) bow = clamp((-0.35 - frame.right.y) / 0.6);
  if (way === 'keys' && !listening) bow = keyBow = Math.max(0, keyBow - 0.016);
  if (portrait > 0) {
    // arms up: the higher, the louder, and nobody is hurried off while it lasts
    let lift = 0; const arms = frame && [frame.left, frame.right].filter((h) => h.seen).map((h) => h.y);
    if (way === 'keys') lift = keyLift = Math.max(0, keyLift - 0.006);
    else if (way === 'camera') { const nose = frame?.joints?.[1]; if (nose !== undefined && arms!.length) { const k = arms!.map((y) => clamp((y - nose + 0.25) / 0.6)); lift = k.length > 1 ? 0.6 * Math.max(...k) + 0.4 * Math.min(...k) : 0.6 * k[0]; } }
    else if (arms?.length) lift = clamp((Math.max(...arms) - 0.15) / 0.75);
    cheering += (lift - cheering) * 0.12; band!.cheer(0.15 + 0.85 * cheering); ui.bow.cheer(cheering); // never silent while they're on their feet
    if (cheering > 0.3) lastUp = now;
    if (!thanked) { if (cheering > 0.8) { roared = true; ui.bow.say('Listen to them!'); } else if (!roared && cheering > 0.3) ui.bow.say('Higher! They’ll get louder.'); else if (roared && cheering < 0.15) ui.bow.say('Now take your bow.'); }
    if (bow < 0.3) upright = true; // a mouse still low from the last chord isn't a bow
    if (!thanked && now - portrait > 1.5 && bow > 0.7 && upright) { thanked = now; ui.bow.thank('Bravo! They won’t let you go.'); }
  }
  if (!frame?.joints) stage.you.bow += (clamp(bow) - stage.you.bow) * 0.12;
  if (bow > 0.7 && !bowing && curtainStep >= 2) { bowing = true; if (++bows <= 3) { band!.applaud(1, 6); stage.curtain(0.55); } }
  if (bow < 0.3) bowing = false;
}
/** When the portrait went up; -1 once it's over, 0 before. */
let portrait = 0, thanked = 0, keyBow = 0, bowFrom = 0;
/** How high the nose is over the shoulders while they conduct, and whether they've stood straight since the portrait went up. */
let tallness = 0.7, upright = false;
/** How loud the arms ask the cheering to be, and when they last did. */
let cheering = 0, lastUp = 0, keyLift = 0, roared = false;
function leaveBow(): void { if (portrait <= 0) return; portrait = -1; stage.blind = false; ui.bow.close(); band?.cheer(0); stage.go('curtain', 0.01); }
let summed: ReturnType<Take['summary']> | null = null;

// --- the encore -------------------------------------------------------------

function watchBack(): void {
  if (!band || take.moments.length < 60) return;
  run++;
  baton.close();
  band.silence(0.4); band.setScore(score); band.rewind();
  stage.reset();
  phase = 'encore'; stage.replaying = true;
  ui.show('watch');
  encore = new Encore(take, band.now + 1);
  viewNo = 0; nextView = band.now + 11;
  stage.go('gallery', 3);
}
const VIEWS = ['desk', 'wing', 'podium', 'gallery'] as const;

// --- the clip ---------------------------------------------------------------

let reel: Reel | null = null, clipAt = 0, clipStep = 0, clipFrom = 0, clipShots: [number, () => void][] = [];
let clipWant: Want = { style: 'cinematic', shape: touch ? 'tall' : 'wide', whole: false, me: false };
let clipAgain = false, choosing: CanvasRenderingContext2D | null = null;
/** Your own picture, if you said yes to it for this performance. */
const self = new Self(clock, askFilm);
function askFilm(): void { const could = way === 'camera' && !listening && !turns.length && Self.can && canFilm(); ui?.askFilm(could && (phase === 'loading' || phase === 'setup') ? self.wanted : null, self.filming); }
function filmMe(on: boolean): void { if (!on) return self.forget(); self.wanted = true; if (armed || calmSince) self.start(camera.live); askFilm(); }
/** Ten seconds of music, however few pictures a slow device drew of them. */
const filmable = (): boolean => { const m = take.moments; return m.length > 60 && m[m.length - 1].t - m[0].t > 10; };
/** Where the whole piece begins in what was kept, and how long it goes on. */
function wholeTake(): [number, number] { const m = take.moments, from = Math.max(m[0].t, (take.beats[0]?.t ?? m[0].t) - 1.6); return [from, m[m.length - 1].t - from + 0.4]; }
async function chooseClip(): Promise<void> {
  if (!band || !filmable()) return;
  endClip(); const mine = ++run; if (self.video) await self.cue(highlight(take) + 1.5);
  if (mine !== run) return;
  const c = document.createElement('canvas'), me = !!self.video, whole = wholeTake()[1];
  const show = (w: Want) => {
    clipWant = w; [c.width, c.height] = FRAME[w.shape]; choosing = c.getContext('2d')!;
    ui.chooseFilm(c, w, { me, best: Math.min(MUSIC, whole) + BOW, whole: whole > MUSIC + 4 ? whole + BOW : 0 }, show, () => { self.forget(); void chooseClip(); });
    choosing = c.getContext('2d')!;
  };
  show({ ...clipWant, me: me && (clipWant.me || !chosen), whole: clipWant.whole && whole > MUSIC + 4 });
}
/** Whether they've made one before, and so have a choice of their own. */
let chosen = false;
async function makeClip(want: Want = clipWant, again = false): Promise<void> {
  if (!band || !filmable()) return;
  endClip();
  const mine = ++run; if (!self.video) want = { ...want, me: false }; clipWant = want; clipAgain = again; chosen = true;
  const [start, length] = want.whole ? wholeTake() : [highlight(take), MUSIC]; clipFrom = start;
  if (want.me) { await self.cue(start); if (mine !== run) return; }
  baton.close(); band.silence(0.3); band.setScore(score);
  stage.reset(); stage.replaying = true; stage.film = stageSize(want.shape, want.me ? 'both' : 'stage'); stage.resize();
  encore = new Encore(take, band.now + 0.6, start);
  band.seek(encore.pos);
  clipAt = band.now + 0.6; clipStep = 0;
  reel = new Reel(stage.canvas, band.out, want, { app: NAME, piece: piece.title, by: piece.composer, name: turns.length ? together(people()) : name }, length, want.me ? self.video : null);
  clipShots = shots(want, start, length);
  ui.filming(reel.canvas, want);
  phase = 'clip';
  show(clipCuts[0]); // ready before the first picture is kept
}
let clipCuts: Cut[] = [];
function show(c: Cut): void {
  reel!.turn(c);
  const size = stageSize(clipWant.shape, c.layout); if (c.layout !== 'me' && String(size) !== String(stage.film)) { stage.film = size; stage.resize(); }
  if (c.layout === 'me') return;
  if (!c.shot || !stage.close(c.shot, c.secs)) stage.cut(c.view ?? 'podium');
}
/** What happens at each second of the film. */
function shots(want: Want, start: number, music: number): [number, () => void][] {
  clipCuts = cutting(want.style, music, want.whole, want.me, take.beats.map((b) => b.t - start).filter((t) => t > 0 && t < music));
  const bow: Cut = { at: music, secs: BOW, layout: want.me ? 'both' : 'stage', view: 'podium', zoom: [1, 1], fade: want.style === 'quick' ? 0 : 0.6 };
  return [[0, () => reel!.start()], ...clipCuts.slice(1).map((c): [number, () => void] => [c.at, () => show(c)]), [music, () => { show(bow); band!.silence(1.1); encore = null; stage.replaying = false; frame = null; stage.cut('bow'); band!.applaud(1, BOW + 1); stage.curtain(1); }]];
}
function filming(now: number): void {
  const t = now - clipAt, music = reel!.music;
  while (clipStep < clipShots.length && t >= clipShots[clipStep][0]) clipShots[clipStep++][1]();
  if (clipWant.me && t >= 0) self.follow(t > music ? self.bow + t - music : clipFrom + t);
  if (t > music) {
    stage.you.facing += (-1 - stage.you.facing) * 0.08;
    stage.you.bow = Math.sin(clamp((t - music - 1.5) / 2.6) * Math.PI);
  }
  if (t > music + BOW) void finishClip();
}
async function finishClip(): Promise<void> {
  const r = reel!, mine = run; reel = null; self.video?.pause(); phase = 'curtain'; curtainStep = 3;
  backToWindow();
  try {
    const file = await r.stop(), good = await hasPicture(file);
    if (mine !== run) return;
    // now and then a browser records the sound and drops the picture: film it once more before giving up
    if (good) ui.clipReady(file); else if (!clipAgain) void makeClip(r.want, true); else ui.clipFailed();
  }
  catch (e) { console.warn(e); if (mine === run) ui.clipFailed(); }
}
function backToWindow(): void { stage.film = null; stage.resize(); stage.reset(); stage.cut('curtain'); }
function endClip(): void { if (reel) { reel.cancel(); reel = null; encore = null; backToWindow(); } self.video?.pause(); choosing = null; ui.dropClip(); }

// --- leaving ----------------------------------------------------------------

function home(): void {
  countLast(); leaveBow(); self.forget(); paused = false;
  run++;
  phase = 'house';
  band?.silence(0.5); band?.setMuted(muted);
  camera.close(); baton.close(); keys.close();
  follower = null; auto = null; encore = null; frame = null;
  practice = null; ui.practice(null); turns = []; turn = 0;
  hurry = null; instead = null; waiting = false; ui.drawn(false);
  void dim(0.35).then(() => { if (phase !== 'house') return; stage.reset(); stage.curtainCloth.draw(true, 0.01); silent = null; if (['house', 'door'].includes(ui.on)) stage.roll(); lightUp(); });
  ui.show('house'); ui.quiet();
}
function stop(): void {
  if (phase === 'clip' || ui.on === 'clip') { run++; endClip(); band!.silence(0.4); phase = 'curtain'; curtainStep = 3; stage.curtain(0.3); ui.show(turns.length ? 'board' : 'after'); return; }
  if (phase === 'encore') { phase = 'curtain'; curtainStep = 3; band!.silence(0.5); encore = null; stage.reset(); stage.go('curtain', 3); stage.curtain(0.3); ui.show(turns.length ? 'board' : 'after'); return; }
  if (phase === 'paused') return goOn();
  if (!listening && follower && (phase === 'playing' || (phase === 'setup' && paused))) return askStop();
  home();
}

let silent: Silent | null = null;
// --- every frame ------------------------------------------------------------

let before = performance.now();
let broke = false;
/** One bad moment in the music or the camera must never leave the picture standing still. */
function loop(ms: number): void {
  requestAnimationFrame(loop);
  try { step(ms); } catch (e) {
    if (!broke) { broke = true; console.warn(e); }
    stage.update(0.016, { level: 0.3, aim: 0, pull: 0, next: 0, guide: 0, loud: 0, frame: null }, () => 0);
  }
}
function step(ms: number): void {
  const dt = clamp((ms - before) / 1000, 0.001, 0.25);
  before = ms;
  stage.light += (lightGoal - stage.light) * (1 - Math.exp(-dt * (lightGoal ? 3 : 22)));
  const now = clock();
  let level = 0.3, aim = 0, pull = 0, next = 0, guide = 0, loud = 0;

  second.follow(follower && (phase === 'playing' || phase === 'setup' || phase === 'paused') ? score : null, key, follower?.pos ?? 0, phase === 'playing' && follower?.state === 'playing' ? follower.rate : 0);
  if (band) {
    loud = clamp(band.loudness() * 4.2);
    if (auto && follower && phase !== 'house') hear(auto.frame(now));
    const r = gestures.reading;
    ({ level, aim, pull } = r);
    if (way === 'keys' && !listening) { level = keys.level; aim = keys.aim; pull = clamp(Math.abs(aim) * 1.4 - 0.2); }
    // the page shapes the music too, so a beginner still gets the quiet and the loud
    if (follower && phase === 'playing' && way === 'keys') level = clamp(level * 0.75 + writtenLevel(score, follower.pos, score.pulse * 2) * 0.25);

    // where you look leans the sound a little that way; your hands still do the asking
    const hand = pull, free = phase === 'playing' && gazeOn && !listening && !stage.calm && stage.you.first && !stage.shelf;
    stage.gaze = !free ? 0 : way === 'camera' ? frame?.look ?? 0 : aim * (way === 'keys' ? 1 : pull) * 0.75;
    if (free && way === 'camera') { aim = clamp(aim + stage.gaze * 0.6, -1, 1); pull = Math.max(pull, Math.abs(stage.gaze) * 0.35); }

    if (phase === 'setup') prepare(now);
    if (follower && (phase === 'playing' || phase === 'setup')) turnPages(follower.pos, phase === 'playing' && follower.state === 'playing' ? follower.rate : 0);
    if (follower && (phase === 'playing' || phase === 'setup' || phase === 'practice')) {
      follower.moving = way !== 'keys' && !listening && !!r.moving;
      follower.update(now);
      band.level = level; band.aim = aim; band.pull = pull;
      if (phase === 'playing') {
        band.tick(follower, document.hidden ? 1.2 : 0.11);
        const beatSecs = follower.grid / Math.max(0.05, follower.rate);
        next = clamp(follower.untilBeat / beatSecs); guide = follower.state === 'playing' ? clamp(1.2 - (now - startedAt) / 40, 0.18, 1) : 0.7;
        const pace = follower.rate / follower.written, how = pace > 1.4 ? ', much faster' : pace > 1.13 ? ', faster' : pace < 0.62 ? ', much slower' : pace < 0.87 ? ', slower' : '';
        ui.playing(follower.pos / score.length, follower.waitingAt !== null ? (follower.limit >= score.length - 0.01 ? 'The last note' : 'They’re holding for you') : follower.state === 'holding' ? 'Waiting for your next beat' : marking(score) + how, markOf(level));
        company(now, level, aim, fell ? pull : hand); speak(now, dt, aim, pull);
        const f = frame && { ...frame, left: { ...frame.left }, right: { ...frame.right } };
        take.keep({ t: now - away, frame: way === 'keys' && !listening ? null : f, pos: follower.pos, rate: follower.rate, limit: follower.limit, state: follower.state, waitingAt: follower.waitingAt, level, aim, pull, key, size, next });
        if (way === 'camera' && frame?.joints) tallness += (frame.joints[1] - tallness) * 0.02;
        if (follower.state === 'ended') ending(now);
        else if (turns.length && follower.pos >= turns[turn].to && turn < turns.length - 1) handOver(now);
      } else if (phase === 'practice') {
        band.tick(follower, 0.11);
        next = clamp(follower.untilBeat / (follower.grid / Math.max(0.05, follower.rate))); guide = practice!.lesson === 'beat' ? 1 : 0.35;
        rehearsing(now, level, aim, pull);
      } else { next = 1; guide = armed ? 0.6 + 0.4 * Math.sin(now * 3) : 0; }
    }
    if (phase === 'curtain') applause(now);
    if (phase === 'clip') filming(now);
    if ((phase === 'encore' || phase === 'clip') && encore) {
      const hit = encore.step(now);
      if (!hit) { if (phase === 'encore') stop(); }
      else {
        const m = encore.now; hit.forEach((s) => stage.beat(s));
        frame = m.frame ?? keyed(m.next, m.level); ({ level, aim, pull, next } = m);
        band.level = level; band.aim = aim; band.pull = pull; band.key = m.key;
        band.tick(encore, 0.11);
        if (phase === 'encore' && now > nextView) { stage.go(VIEWS[viewNo++ % VIEWS.length], 3.6); nextView = now + 13; }
      }
    }
    if (way === 'keys' && !listening && (phase === 'setup' || phase === 'playing' || phase === 'practice')) frame = keyed(next, level);
  }
  if (ui.on === 'bow') ui.bow.step(dt);
  eye.place(way === 'camera' && !listening && (phase === 'setup' || phase === 'practice' || phase === 'playing' || phase === 'paused')); eye.update(dt, phase === 'practice' ? { frame: wider(practice!.show(now)), text: 'Do it like this' } : model(next));
  ui.keymap.box.classList.toggle('on', way === 'keys' && !listening && (phase === 'practice' || phase === 'playing' || (phase === 'setup' && armed)));
  ui.keymap.want(phase === 'practice' && practice ? { beat: ['Space'], loud: ['ArrowUp'], soft: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], hold: ['Space'], close: ['Space'] }[practice.lesson] : phase === 'setup' ? ['Space'] : []);
  // the concert behind the title goes on until the curtain has closed on it
  let still: Frame | null = null;
  if ((phase === 'house' || phase === 'loading') && score && stage.place && !stage.curtainCloth.shut) {
    if (stage.calm) still = REST;
    else { if (!silent || silent.over) silent = new Silent(score); still = silent.step(dt, stage); level = silent.level; loud = level * 0.8; }
  }
  stage.you.glow += (1 - stage.you.glow) * (1 - Math.exp(-dt * 1.6));
  const shown = phase === 'house' || phase === 'loading' ? still : frame ?? REST;
  stage.update(dt, { level, aim, pull, next, guide, loud, frame: shown }, (i) => (band && (phase === 'playing' || phase === 'practice') ? Math.max(band.favour(i), glowing?.insts.includes(i) ? glowing.k : -1) : 0));
  if (reel && phase === 'clip') {
    const t = now - clipAt;
    reel.frame(t); // from before the start, so that the recorder never opens on an empty stream
    ui.filmed(clamp(t / (reel.music + BOW)));
  }
  if (choosing) {
    // a taste of the style: what fills the picture changes as often as it will in the film
    const turns: Layout[] = clipWant.style === 'concert' || stage.calm ? ['both'] : ['stage', 'me', 'both'], every = clipWant.style === 'quick' ? 1.6 : 3.3;
    compose(choosing, stage.canvas, clipWant.me ? self.video : null, clipWant.shape, clipWant.me ? turns[Math.floor(ms / 1000 / every) % turns.length] : 'stage');
    if (clipWant.style === 'cinematic') bars(choosing, clipWant.shape);
  }
}
/** The move to make right now: in time with the music, as big as the page asks, and toward whoever comes in next. */
function model(next: number): { frame: Frame; text: string } | null {
  if (phase === 'setup') return armed ? { frame: arms(0.95, 0.6, 0), text: 'Hands up. Now bring them down.' } : calmSince ? { frame: arms(0.95, 0.6, 0), text: 'Raise both hands' } : { frame: arms(1.6, 0, 0), text: 'Arms out wide' };
  if (phase !== 'playing' || !follower) return null;
  if (follower.waitingAt !== null) return { frame: arms(0.95, -0.1, 0), text: 'Hold still, or bring your hands together' };
  const big = asked(), p = 1 - next, bounce = p < 0.5 ? Math.sin(p * Math.PI) : 1 - (2 * p - 1) ** 2, side = glowing ? Math.sign(glowing.insts.reduce((n, i) => n + (GROUP[i] === 'high strings' ? -1 : GROUP[i] === 'low strings' ? 1 : 0), 0)) : 0;
  aimed += (side - aimed) * 0.1;
  return { frame: arms(0.98, -0.45 + bounce * (0.35 + big * 1.05), aimed * 0.85), text: side < 0 ? 'Reach to your left' : side > 0 ? 'Reach to your right' : big > 0.6 ? 'Big strokes. Lowest on the beat.' : big < 0.36 ? 'Small strokes. Lowest on the beat.' : 'Lowest on the beat' };
}
let aimed = 0;
const wider = (f: Frame): Frame => ({ ...f, left: { ...f.left, x: f.left.x - 0.34 }, right: { ...f.right, x: f.right.x + 0.34 } });
const arms = (x: number, y: number, dx: number): Frame => ({ t: 0, left: { x: -x + dx, y, seen: true }, right: { x: x + dx, y, seen: true }, crouch: 0, lean: dx * 0.22 });
const REST: Frame = { t: 0, left: { x: 0, y: 0, seen: false }, right: { x: 0, y: 0, seen: false }, crouch: 0, lean: 0 };
/** With the keyboard there are no hands to copy, so the figure beats time by itself. */
function keyed(next: number, level: number): Frame {
  const p = 1 - next, y = -0.25 + (0.35 + level) * (p < 0.5 ? Math.sin(p * Math.PI) - 0.5 : 0.5 - (2 * p - 1) ** 2);
  return { t: 0, left: { x: -0.62 + keys.aim * 0.5, y: y * 0.75, seen: true }, right: { x: 0.62 + keys.aim * 0.5, y, seen: true }, crouch: 0, lean: keys.aim * 0.15 };
}

// --- opening night ----------------------------------------------------------

ui = null as unknown as Ui;
/** Settles when the front of house can be seen. */
export const ready: Promise<void> = (async () => {
  pieces = await loadIndex();
  ui = new Ui(document.getElementById('ui')!, pieces, {
    pick: (id) => void pick(id), size: (s) => void setSize(s), key: shiftKey, way: setWay,
    place: (p) => void setPlace(p), name: setName, dear: (n) => { dear = tidy(n); keep('dear', dear); ui.dear(dear); stage.love = !!dear || !!piece.romantic; ui.show('house'); }, practise: () => { wantPractice = true; void begin(false); }, skipPractice: () => practised(),
    file: (f) => void openFile(f), role: (i, r) => { if (draft) { draft.roles[i] = r; cast(false); } }, from: (b) => { if (draft) { draft.from = b; cast(false); } }, seat: seatOwn,
    view: nextLook, bowed: leaveBow, second: openSecond, toLaptop, cues: toggleCues, gaze: toggleGaze, rest: { on: goOn, bow: bowNow }, start: takePodium, listen: () => void begin(true), stop, home,
    mute: () => { muted = !muted; band?.setMuted(muted); ui.muted(muted); },
    friends: { gather, leave: home, taken, fun: rate, hire, again: anotherRound, clip: chooseClip, board: evening, closeNote, share: () => void tellFriend(), felt: (i) => { felt = FUN[i]; }, count: decide },
    pass: () => { ui.friends.open(friends, name); ui.show('gather'); }, letter: openNote,
    again: () => { baton.close(); band?.silence(0.6); void begin(listening); }, watch: watchBack, clip: chooseClip, film: (w) => void makeClip(w), filmMe,
    // music plays on behind the sheets. Only the hall is shown whole, while you choose it
    shown: (s) => { if (phase !== 'house' || !stage.place) return; if (s === 'hall') stage.go('house', 2.6); else if (s === 'house' && stage.view !== 'film') { void dim(0.3).then(() => { if (phase === 'house') { stage.roll(); lightUp(); } }); } },
    skip: () => { if (instead) { const f = instead; instead = null; f(); return; } if (hurry) { hurry(); return; } if (phase === 'house') { home(); return; } way = 'pointer'; ui.way(way); self.forget(); camera.close(); frame = null; gestures.reset(); gestures.latency = 0; baton.open(); toPodium(); },
  }, touch);
  ui.watching(eye);
  if (ask.has('debug')) (window as any).semiconductor = { get band() { return band; }, stage, get follower() { return follower; }, get phase() { return phase; }, gestures, camera, get take() { return take; }, clip: (w?: Want) => makeClip(w), self, get entries() { return entries; }, FRAME, get practice() { return practice; } };
  const w = ask.get('way') as Way | null;
  setWay(w ?? way);
  if (PLACES.some((p) => p.id === ask.get('place'))) place = ask.get('place') as PlaceId;
  ui.cues(cuesOn); ui.gaze(gazeOn); setLook(look); ui.place(place); ui.name(name); ui.dear(dear); ui.practice(null);
  if (ask.has('size')) size = clamp(+ask.get('size')!, 0, 3) as SizeId;
  lightGoal = 0; stage.light = 0;
  await Promise.all([Promise.race([document.fonts.ready, wait(5)]), pick(pieces.some((p) => p.id === ask.get('piece')) ? ask.get('piece')! : 'ode')]);
  if (ask.has('key')) shiftKey(+ask.get('key')!);
  // the title can be used at once, and the hall fades in behind it
  stage.roll(); ui.show('house');
  requestAnimationFrame(loop);
  if (stage.soft) ui.say('Your browser isn’t using the graphics card, so the hall is simpler and the mouse conducts. For all of it, turn on graphics acceleration in the browser’s settings.', 12);
})();
addEventListener('pagehide', countLast);

// a file dropped anywhere, at any time: whatever is going on makes way for it, except friends in the middle of their evening
const carries = (e: DragEvent) => !turns.length && !!e.dataTransfer?.types.includes('Files');
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.toggle('drop', carries(e)); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
function dropped(f?: File): void {
  if (!f) return;
  if (turns.length) return ui.say('Finish the evening with your friends first, then drop it again.', 5);
  if (phase === 'clip') stop();
  if (phase !== 'house') home();
  void openFile(f);
}
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('drop'); dropped(e.dataTransfer?.files[0]); });

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
  if (e.key === 'Escape' && ['credits', 'gather', 'music', 'hall', 'hands', 'door', 'dear'].includes(ui.on)) { waiting = false; ui.show('house'); return; }
  if (hurry && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); hurry(); return; }
  if (ui.on === 'bow') { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); leaveBow(); } else if (way === 'keys' && (e.key === 'ArrowDown' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) keyBow = 1.25; } else if (way === 'keys' && e.key === 'ArrowUp') { e.preventDefault(); keyLift = Math.min(1, keyLift + (e.repeat ? 0.06 : 0.35)); } return; }
  if (e.key === 'Escape' && ui.on === 'note') { closeNote(); return; }
  if (e.key === 'Escape' && ui.on === 'own') { seatOwn(false); return; }
  if (e.key === 'Escape' && phase !== 'house') stop();
  if (e.key.toLowerCase() === 'v' && !e.repeat && !e.metaKey && !e.ctrlKey) nextLook();
});
document.addEventListener('visibilitychange', () => { if (!band) return; if (document.hidden) { if (phase === 'clip') { stop(); } self.pause(true); void band.ctx.suspend(); } else { if (!paused) self.pause(false); void band.ctx.resume(); } });
