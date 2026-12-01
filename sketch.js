// @description LUEUR — ils apprennent : un petit esprit à lanterne esquive des ombres qui se déplacent par steering behaviors et dont le cerveau (réseau de neurones) évolue de vague en vague par algorithme génétique. Vue inclinée 2.5D. D = debug, T = entraînement, Échap = pause, L = laboratoire.

// Bonnes pratiques p5 du cours : sketch stable, on coupe les vérifications
p5.disableFriendlyErrors = true;

// --- Évolution : une population de cerveaux et un algorithme génétique
// PAR ESPÈCE (cf. species.js) ---
let populations = {};  // { prowler: NeuralNetwork[], swarm: [...], colossus: [...] }
let gas = {};          // { prowler: GeneticAlgorithm, ... }
let store;             // BrainStore (localStorage)
let chart;             // ProgressChart
let brainView;         // panneau HTML « cerveau » (debug)
let inspected = null;  // ombre inspectée dans le panneau « cerveau »

// --- Monde et rendu ---
let arena;             // vague en cours (ou démo de l'écran titre)
let trainArena;        // arène de l'entraînement accéléré
let view;              // ViewCamera : caméra inclinée (un Vehicle qui suit le héros)
let floors = {};       // sol de chaque lieu, peint une fois (cf. biomes.js)
let darkLayer;         // image de l'obscurité (percée par les lumières)
let motes = [];        // poussières lumineuses (Vehicle)
let logo = [];         // particules du logo (Vehicle, arrive)
let sound;             // SoundEngine
let fx;                // PostFx : filtre « cinéma » WebGL (effet de rendu)

// 'title' | 'play' | 'pause' | 'evolve' | 'gameover' | 'training'
let state = 'title';
let stateBeforeTraining = 'title';

let game = {
  wave: 1,
  lives: 3,
  score: 0,
  shownScore: 0,         // score affiché (il défile jusqu'au vrai score)
  best: 0,
  streak: 0,             // cristaux ramassés à la suite (moins de 3 s d'écart)
  lastCrystalMs: -10000,
  hurt: 0,
  flashLight: 0,         // 1 au moment du flash : toute l'arène s'illumine
  waveStartMs: 0,
  evolveStartMs: 0,
  tactic: null,          // poids moyens de la dernière vague
  insight: '',
  newTactic: false,
  lastDominant: -1,
  evolved: [],           // espèces qui ont évolué à la dernière vague
  stats: null,           // statistiques de la partie (écran de fin)
  unlockedNow: [],       // succès débloqués pendant cette partie
  toast: null,           // annonce temporaire { text, ms }
  upgrades: {},          // pouvoirs choisis : { clé: niveau }
  cards: [],             // cartes proposées (écran de choix)
  queenWave: false,      // vague de boss en cours
  killcam: null,         // { start, killer } pendant la kill-cam
};

// Héros jouables : des sous-classes de Player (règle 3 du cours)
const HEROES = [
  { key: 'lueur', make: (x, y) => new Player(x, y), traits: ['ÉCHO : le flash se répète', 'flash et vitesse moyens', 'équilibrée'] },
  { key: 'vive', make: (x, y) => new Scout(x, y), traits: ['BOND (Maj) : ruée éclair', 'vitesse +22 %', 'mais flash -15 %'] },
  { key: 'braise', make: (x, y) => new Guardian(x, y), traits: ['BRASIER : le flash laisse un feu', 'flash +35 %, bouclier', 'mais vitesse -14 %'] },
];

// Caméras : inclinaison du sol et zoom (seul l'affichage change)
const CAMERAS = [
  { key: 'classic', label: 'Classique', tilt: 0.62, zoom: 1 },
  { key: 'cinema', label: 'Cinématique', tilt: 0.4, zoom: 1.55 },
  { key: 'top', label: 'Vue de dessus', tilt: 1, zoom: 0.62 },
];

// Mondes : le voyage (un lieu toutes les 3 vagues) ou un lieu fixe
const WORLDS = [{ key: 'journey', label: 'Le voyage' }].concat(BIOMES.map((biome) => ({ key: biome.key, label: biome.name })));

// La Reine des ombres arrive toutes les 5 vagues
function isBossWave(wave) {
  return wave % 5 === 0;
}

// Adversaires : vos ombres (sauvegardées) ou générations livrées avec le jeu
const OPPONENTS = [
  { key: 'mine', label: 'Vos ombres', speed: 1, count: 1, note: 'elles apprennent contre VOUS et s\'en souviennent' },
  { key: 'gen1', label: 'Débutantes', speed: 0.8, count: 0.75, note: 'cerveaux au hasard · moins nombreuses et plus lentes' },
  { key: 'gen30', label: 'Aguerries', speed: 1, count: 1, note: '30 générations d\'entraînement · force normale' },
  { key: 'gen100', label: 'Cauchemar', speed: 1.25, count: 1.3, note: '100 générations · plus nombreuses et plus rapides' },
];

// Succès (sauvegardés dans le navigateur)
const ACHIEVEMENTS = [
  { id: 'clean', label: 'Intouchable', desc: 'Finir une vague sans être touché', test: () => game.stats.cleanWaves > 0 },
  { id: 'dazzle', label: 'Éblouissant', desc: 'Éblouir 4 ombres d\'un seul flash', test: () => game.stats.maxStunned >= 4 },
  { id: 'collector', label: 'Collectionneur', desc: 'Ramasser 25 cristaux dans une partie', test: () => game.stats.crystals >= 25 },
  { id: 'survivor', label: 'Survivant', desc: 'Atteindre la vague 6', test: () => game.wave >= 6 },
  { id: 'nightmare', label: 'Face au cauchemar', desc: 'Atteindre la vague 3 contre Cauchemar', test: () => settings.opponents === 'gen100' && game.wave >= 3 },
  { id: 'regicide', label: 'Régicide', desc: 'Vaincre la Reine des ombres', test: () => game.stats.queens > 0 },
];

let settings = {
  opponents: 'mine',
  quality: 'haute',      // 'haute' : filtre cinéma ; 'basse' : sans filtre
  autoQuality: true,     // passe en 'basse' si l'ordinateur ne suit pas
  slowFrames: 0,
  trainSpeed: 40,        // pas de simulation par frame en entraînement
  startWave: 1,          // vague de départ (Laboratoire)
  hero: 'lueur',         // héros choisi (cf. HEROES)
  camera: 'classic',     // caméra choisie (cf. CAMERAS)
  world: 'journey',      // monde choisi (cf. WORLDS)
};

// Interface adaptative : menus, HUD et cartes sont dessinés dans un espace
// virtuel d'environ 1280 × 820, mis à l'échelle de la fenêtre (petit écran,
// zoom du navigateur, mise à l'échelle de Windows...) : tout tient à l'écran
let uiScale = 1;
let uiW = 1280;
let uiH = 820;

function updateUiScale() {
  uiScale = constrain(Math.min(width / 1280, height / 820), 0.45, 1.5);
  uiW = width / uiScale;
  uiH = height / uiScale;
}

// Zoom du monde selon la taille de l'écran (tout le monde voit à peu près la
// même portion de l'arène)
function screenZoom() {
  return constrain(Math.min(width / 1280, height / 800), 0.55, 1.4);
}

// Contrôles du panneau et boutons gardés en mémoire (pas de select() dans draw())
let ui = {};
let buttons = {};

const FONT = 'Orbitron, Trebuchet MS, sans-serif';

// Phrases qui décrivent la tactique dominante (ordre de Shade.BEHAVIORS)
const INSIGHTS = [
  'Elles visent l\'endroit où vous ALLEZ être.',
  'Elles foncent droit sur vous.',
  'Elles vous attendent près des cristaux.',
  'Elles se dispersent pour vous encercler.',
  'Elles rôdent encore au hasard…',
  'Elles gardent leurs distances et guettent votre flash.',
];

// Conseils affichés pendant la première vague
const HINTS = [
  'Bougez la souris : votre petit esprit la suit',
  'Ramassez les cristaux bleus pour marquer des points',
  'Clic ou Espace : le flash de la lanterne éblouit les ombres',
  'Les ombres apprennent de vous : changez de tactique !',
  'Touche D : voir le cerveau des ombres en direct',
];

function setup() {
  createCanvas(windowWidth, windowHeight);
  describe('Vue inclinée d\'une arène sombre : un petit esprit encapuchonné porte une lanterne, ramasse des cristaux et esquive des ombres flottantes aux yeux brillants qui deviennent plus malignes à chaque vague.');

  // l'arène est plus grande que l'écran : la caméra suit le héros
  Arena.config.worldW = Math.round(Math.max(1600, width * 1.35));
  Arena.config.worldH = Math.round(Math.max(1200, height * 1.8));

  SPECIES.forEach((spec) => {
    gas[spec.key] = new GeneticAlgorithm();
  });

  store = new BrainStore();
  chart = new ProgressChart();
  sound = new SoundEngine();
  loadOpponents(settings.opponents);
  game.best = loadBest();
  darkLayer = createGraphics(width, height);
  darkLayer.pixelDensity(1);

  for (let i = 0; i < 140; i += 1) {
    motes.push(new Mote(random(Arena.config.worldW), random(Arena.config.worldH)));
  }

  view = new ViewCamera(Arena.config.worldW / 2, Arena.config.worldH / 2);
  fx = new PostFx();
  buildPanel();
  ui.panel.setVisible(false);
  brainView = new BrainView();
  updateUiScale();
  loadPrefs();
  applyChoices();
  buildButtons();
  buildHeroCards();
  buildLogo();
  drawingContext.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  showTitle();
}

function draw() {
  background(4, 2, 10);
  let musicLevel = { killcam: 0, title: 0.2, select: 0.25, play: 0.35 + (0.55 * (state === 'play' ? dangerLevel() : 0)), pause: 0.1, evolve: 0.2, upgrade: 0.2, gameover: 0, training: 0.15 }[state];
  sound.setMusic(game.queenWave && state === 'play' ? Math.max(0.8, musicLevel) : musicLevel, game.queenWave && state === 'play');
  sound.update(state === 'play' ? dangerLevel() : 0);

  let current = currentArena();

  // caméra (un Vehicle) : suit le héros ; zoom léger dans le danger
  let menuZoom = state === 'title' || state === 'select' ? 0.85 : 1;
  view.targetZoom = view.baseZoom * (menuZoom + (state === 'play' ? 0.07 * dangerLevel() : 0));

  if (state === 'killcam') {
    view.targetZoom = view.baseZoom * 1.9;
  }

  view.applyBehaviors(state === 'killcam' ? killcamFocus() : current.player, current.field);
  view.update();

  // sol de l'arène
  view.beginGround();
  // au-delà de l'arène : un sol sombre aux couleurs du lieu (au cas où le
  // bord serait visible, par exemple pendant un tremblement)
  noStroke();
  fill(current.biome.floor[2]);
  rect(-3000, -3000, current.field.w + 6000, current.field.h + 6000);
  image(floorFor(current.biome), 0, 0);
  // la simulation avance dans le repère du sol : les aides de debug que
  // dessinent les comportements s'y placent correctement
  stepSimulation();
  view.endGround();

  if (state === 'play') {
    handleEvents();
  }

  renderArena(currentArena());

  // écrans par-dessus le monde, dans l'espace d'interface mis à l'échelle
  push();
  scale(uiScale);

  if (state === 'title') {
    drawTitle();
  } else if (state === 'select') {
    drawSelect();
  } else if (state === 'killcam') {
    drawKillcam();
  } else if (state === 'play') {
    // caméra cinématique : bandes noires de cinéma pendant la partie
    if (settings.camera === 'cinema') {
      letterbox(255, uiH * 0.07);
    }

    drawLowLife();
    drawHurt();
    drawHud();
  } else if (state === 'pause') {
    drawHud();
    drawPause();
  } else if (state === 'evolve') {
    drawEvolve();

    if (millis() - game.evolveStartMs > 8000) {
      showUpgrades();
    }
  } else if (state === 'upgrade') {
    drawUpgrades();
  } else if (state === 'gameover') {
    drawGameOver();
  } else if (state === 'training') {
    drawTraining();
  }

  drawToast();
  updateBrainView();

  if (Vehicle.debug === true) {
    drawDebugOverlay();
  }

  pop();

  // filtre cinéma (coupé en mode debug pour bien lire les vecteurs)
  checkQuality();
  fx.setEnabled(settings.quality === 'haute' && Vehicle.debug === false);
  fx.render(state === 'killcam' ? 0.12 : game.hurt, state === 'killcam' ? Math.min(0.75, (millis() - game.killcam.start) / 1000) : 0);

  if (state === 'play' && arena.isOver()) {
    endWave();
  }
}

function currentArena() {
  return state === 'training' ? trainArena : arena;
}

// Fait avancer la simulation selon l'écran (rien en pause ou sur un menu)
function stepSimulation() {
  if (state === 'title' || state === 'select') {
    arena.step(null);

    if (arena.isOver()) {
      arena = new Arena(trainingRoster(), true, 3);
    }
  } else if (state === 'play') {
    arena.step(view.toWorld(mouseX, mouseY));
  } else if (state === 'killcam') {
    // ralenti (une étape sur 4) pendant 0,9 s, puis le temps se fige
    if (millis() - game.killcam.start < 900 && frameCount % 4 === 0) {
      arena.step(arena.player.pos.copy());
    }
  } else if (state === 'training') {
    for (let k = 0; k < settings.trainSpeed; k += 1) {
      trainArena.step(null);

      if (trainArena.isOver()) {
        evolveTraining();
      }
    }
  }
}

// Rendu en 3 temps : sol, personnages triés, obscurité, puis lumières
function renderArena(a) {
  let generation = mainGa().generation;
  a.showGround(view);
  a.showSprites(view, generation);

  let darkness = { killcam: 0.85, title: 0.55, select: 0.6, play: 0.8, pause: 0.85, evolve: 0.88, upgrade: 0.9, gameover: 0.9, training: 0.45 }[state];
  drawDarkness(a, Vehicle.debug === true ? darkness * 0.3 : darkness);
  Mote.tint = a.biome.mote;

  motes.forEach((mote) => {
    if (state !== 'pause') {
      mote.applyBehaviors();
      mote.update();
      mote.wrap(a.field);
    }

    mote.show(view);
  });

  a.showLights(view, generation);
}

// Lumière dynamique : l'obscurité est peinte dans une image à part, puis
// chaque source de lumière y « perce » un trou (dégradé radial, mode
// destination-out) : la lanterne, chaque cristal, les ondes du flash. Au
// moment du flash, toute l'arène s'illumine un instant. Les trous sont
// posés sur le sol (repère de la caméra) : ils apparaissent en ellipses.
function drawDarkness(a, alpha) {
  let ctx = darkLayer.drawingContext;
  let flash = game.flashLight;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = `rgba(${a.biome.dark}, ${alpha * (1 - (0.8 * flash))})`;
  ctx.fillRect(0, 0, width, height);

  // même transformation que le sol (cf. ViewCamera.applyGroundTransform)
  view.applyGroundTransform(ctx);
  ctx.globalCompositeOperation = 'destination-out';

  let player = a.player;
  lightHole(ctx, player.pos.x, player.pos.y, (470 + (player.pulse * 90)) * (0.2 + (0.8 * player.dim)), 1);

  // kill-cam : un projecteur éclaire l'ombre qui vous a eu
  if (state === 'killcam') {
    let killer = game.killcam.killer;
    lightHole(ctx, killer.pos.x, killer.pos.y, 190, 0.85);
  }
  a.crystals.forEach((crystal) => lightHole(ctx, crystal.pos.x, crystal.pos.y, 150, 0.7));
  a.decoys.forEach((decoy) => lightHole(ctx, decoy.pos.x, decoy.pos.y, 220, 0.8 * decoy.fade()));
  a.braziers().forEach((brazier) => lightHole(ctx, brazier.pos.x, brazier.pos.y, brazier.r * 1.6, 0.85 * brazier.strength()));
  a.effects.forEach((effect) => {
    if (effect instanceof FlashWave) {
      lightHole(ctx, effect.pos.x, effect.pos.y, effect.radius() * 1.4 + 60, effect.life);
    }
  });

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  image(darkLayer, 0, 0, width, height);
  game.flashLight *= 0.88;
}

// Un trou de lumière (dégradé du centre transparent vers le bord sombre)
function lightHole(ctx, x, y, radius, strength) {
  let gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
  gradient.addColorStop(0.45, `rgba(0, 0, 0, ${strength * 0.75})`);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// Qualité automatique : moins de 25 images/s pendant 2 s (hors entraînement,
// qui fait exprès de calculer beaucoup) → on coupe le filtre cinéma
function checkQuality() {
  if (settings.autoQuality === false || settings.quality !== 'haute' || state === 'training' || frameCount < 120) {
    return;
  }

  settings.slowFrames = frameRate() < 25 ? settings.slowFrames + 1 : 0;

  if (settings.slowFrames > 120) {
    settings.quality = 'basse';
    ui.quality.value('basse');
  }
}

// Génération affichée : celle des rôdeuses (l'espèce présente dès la vague 1)
function mainGa() {
  return gas.prowler;
}

// Danger pour le battement de cœur et le zoom : ombre la plus proche
function dangerLevel() {
  let player = arena.player;
  let closest = Infinity;

  arena.shades.forEach((shade) => {
    let dx = shade.pos.x - player.pos.x;
    let dy = shade.pos.y - player.pos.y;
    closest = Math.min(closest, (dx * dx) + (dy * dy));
  });

  return constrain(1 - (Math.sqrt(closest) / 350), 0, 1);
}

// Panneau « cerveau » : visible en debug ; on inspecte l'ombre la plus
// proche de la souris (on garde la précédente si la souris est loin)
function updateBrainView() {
  let current = currentArena();
  let visible = Vehicle.debug === true && current !== undefined;
  brainView.setVisible(visible);

  if (visible === false) {
    return;
  }

  let mouse = view.toWorld(mouseX, mouseY);
  let best = null;
  let bestSq = 160 * 160;

  current.shades.forEach((shade) => {
    shade.selected = false;

    // la Reine n'a pas de cerveau à montrer
    if (shade.brain === null) {
      return;
    }

    let dx = shade.pos.x - mouse.x;
    let dy = shade.pos.y - mouse.y;
    let dSq = (dx * dx) + (dy * dy);

    if (dSq < bestSq) {
      bestSq = dSq;
      best = shade;
    }
  });

  if (best !== null || current.shades.includes(inspected) === false) {
    inspected = best;
  }

  if (inspected !== null) {
    inspected.selected = true;
  }

  // redessiné une frame sur trois (bonnes pratiques : limiter le DOM)
  if (frameCount % 3 === 0) {
    let spec = inspected === null ? null : SPECIES.find((sp) => sp.key === inspected.species);
    brainView.show(inspected, spec === null ? '' : spec.name);
  }
}

// ---------------------------------------------------------------------
// Populations, adversaires, compositions de vague
// ---------------------------------------------------------------------

// Cerveaux au hasard pour chaque espèce (génération 1)
function freshPopulations() {
  SPECIES.forEach((spec) => {
    populations[spec.key] = [];

    for (let i = 0; i < spec.population; i += 1) {
      populations[spec.key].push(new NeuralNetwork(Shade.INPUTS, Shade.HIDDEN, Shade.OUTPUTS));
    }

    gas[spec.key].generation = 1;
    gas[spec.key].history = [];
  });
}

// Reprend des populations sauvegardées (complète au besoin)
function applySaved(saved) {
  freshPopulations();

  SPECIES.forEach((spec) => {
    let entry = saved[spec.key];

    if (entry === undefined) {
      return;
    }

    let brains = entry.brains.slice(0, spec.population);

    while (brains.length < spec.population) {
      brains.push(entry.brains[brains.length % entry.brains.length].copy());
    }

    populations[spec.key] = brains;
    gas[spec.key].generation = entry.generation;
    gas[spec.key].history = entry.history;
  });
}

// Choix des adversaires : vos ombres (localStorage) ou générations livrées
function loadOpponents(key) {
  settings.opponents = key;
  // puissance de base du niveau (vitesse des ombres), en plus de leur cerveau
  let level = OPPONENTS.find((o) => o.key === key);
  Arena.config.opponentSpeed = level === undefined ? 1 : level.speed;
  let saved = null;

  if (key === 'mine') {
    saved = store.load();
  } else if (key !== 'gen1' && typeof PRETRAINED !== 'undefined' && PRETRAINED[key] !== undefined) {
    saved = store.parse(PRETRAINED[key]);
  }

  if (saved === null) {
    freshPopulations();
  } else {
    applySaved(saved);
  }
}

// Seules « vos ombres » sont sauvegardées ; les générations livrées
// évoluent pendant la partie mais repartent du même point la fois suivante
function saveIfMine() {
  if (settings.opponents === 'mine') {
    store.save(populations, gas);
  }
}

// Composition d'une vague : combien d'ombres de chaque espèce
// (le nombre dépend aussi du niveau d'adversaires : moins de débutantes,
// plus d'ombres en Cauchemar)
function waveRoster(wave) {
  let level = OPPONENTS.find((o) => o.key === settings.opponents);
  let countMult = level === undefined ? 1 : level.count;
  return SPECIES.map((spec) => {
    let base = spec.count(wave);
    let count = base === 0 ? 0 : Math.max(1, Math.round(base * countMult));
    return { spec, brains: populations[spec.key].slice(0, count) };
  }).filter((entry) => entry.brains.length > 0);
}

function trainingRoster() {
  return SPECIES.map((spec) => ({ spec, brains: populations[spec.key].slice(0, spec.training) }));
}

// Chaque espèce présente évolue à partir de SES ombres notées
function evolveFrom(finishedArena) {
  game.evolved = [];

  SPECIES.forEach((spec) => {
    let shades = finishedArena.shades.filter((shade) => shade.species === spec.key);

    if (shades.length === 0) {
      return;
    }

    let fitness = shades.map((shade) => Math.max(0, shade.fitness));
    let ga = gas[spec.key];
    populations[spec.key] = ga.nextGeneration(shades.map((shade) => shade.brain), fitness, spec.population);
    game.evolved.push({ name: spec.name, from: ga.generation - 1, to: ga.generation });
  });

  saveIfMine();
}

// Tactique dominante de la vague → phrase affichée
function describeTactic(finishedArena) {
  game.tactic = finishedArena.tacticSummary();
  let dominant = game.tactic.indexOf(Math.max(...game.tactic));
  game.insight = INSIGHTS[dominant];
  return dominant;
}

// ---------------------------------------------------------------------
// Déroulement d'une partie
// ---------------------------------------------------------------------

// Écran titre : démo en fond (les ombres actuelles contre le joueur auto)
function showTitle() {
  state = 'title';
  arena = new Arena(trainingRoster(), true, 3);
  view.jumpTo(arena.player.pos.x, arena.player.pos.y, arena.field);
  buildLogo();
  sound.setDrone(0.05);
}

function newGame() {
  sound.unlock();
  sound.setDrone(0.12);
  game.wave = settings.startWave;
  game.lives = 3;
  game.score = 0;
  game.shownScore = 0;
  game.streak = 0;
  game.lastDominant = -1;
  game.unlockedNow = [];
  game.stats = { crystals: 0, flashes: 0, stunned: 0, maxStunned: 0, bestStreak: 0, hits: 0, cleanWaves: 0, frames: 0, killer: null, queens: 0 };
  game.upgrades = {};
  game.lastPlace = null;
  startWave();
}

function startWave() {
  game.queenWave = isBossWave(game.wave);
  arena = new Arena(waveRoster(game.wave), false, game.wave, true, game.queenWave);
  game.newPlace = arena.biome.key !== game.lastPlace;
  game.lastPlace = arena.biome.key;
  arena.player.lives = game.lives;
  applyUpgrades(arena.player);
  view.jumpTo(arena.player.pos.x, arena.player.pos.y, arena.field);
  game.waveStartMs = millis();
  state = 'play';
  sound.waveStart();

  if (game.queenWave) {
    sound.roar();
  }
}

// Niveau d'un pouvoir choisi
function upgradeLevel(key) {
  return game.upgrades[key] || 0;
}

// Les pouvoirs choisis s'appliquent au héros au début de chaque vague
function applyUpgrades(player) {
  player.flashMult = player.heroFlash * (1 + (0.25 * upgradeLevel('flash')));
  player.cooldownMult = player.heroCooldown * Math.pow(0.8, upgradeLevel('cooldown'));
  player.speedMult = player.heroSpeed * (1 + (0.1 * upgradeLevel('speed')));
  player.magnet = upgradeLevel('magnet');
  player.shield = player.heroShield + upgradeLevel('shield');
  player.decoys = upgradeLevel('decoy') * 2;
  player.nova = upgradeLevel('nova') > 0;
}

// Écran de choix : 3 pouvoirs au hasard parmi ceux qui ne sont pas au max
function showUpgrades() {
  let available = UPGRADES.filter((u) => upgradeLevel(u.key) < u.max && (u.key !== 'heart' || game.lives < 5));
  game.cards = shuffle(available).slice(0, 3).map((u) => new UpgradeCard(u, upgradeLevel(u.key)));
  state = game.cards.length > 0 ? 'upgrade' : 'play';

  if (game.cards.length === 0) {
    startWave();
  }
}

function pickUpgrade(card) {
  let key = card.upgrade.key;
  game.upgrades[key] = upgradeLevel(key) + 1;

  if (key === 'heart') {
    game.lives = Math.min(5, game.lives + 1);
  }

  game.toast = { text: `Pouvoir : ${card.upgrade.name}`, ms: millis() };
  startWave();
}

// ---------------------------------------------------------------------
// Kill-cam : au coup fatal, le temps ralentit puis se fige ; la caméra cadre
// le héros et l'ombre qui l'a eu, dont on affiche la décision du cerveau ;
// la lanterne s'éteint, puis l'écran de fin. Aucune position n'est rejouée
// ni modifiée : la simulation est seulement ralentie puis arrêtée.
// ---------------------------------------------------------------------

function startKillcam(killer) {
  state = 'killcam';
  game.killcam = { start: millis(), killer };
  game.flashLight = 0.6;
  view.shake = 18;
  sound.gameOver();
}

// Point visé par la caméra : entre le héros et son tueur
function killcamFocus() {
  let killer = game.killcam.killer;
  let mid = p5.Vector.lerp(arena.player.pos, killer.pos, 0.5);
  return { pos: mid, vel: createVector(0, 0) };
}

function finishKillcam() {
  arena.player.dim = 1;
  endWave();
}

function drawKillcam() {
  let elapsed = millis() - game.killcam.start;
  let killer = game.killcam.killer;

  // la lanterne s'éteint entre 1,2 s et 3,6 s
  arena.player.dim = constrain(1 - ((elapsed - 1200) / 2400), 0, 1);

  letterbox(Math.min(230, elapsed / 4), 80);

  if (elapsed > 700) {
    let a = Math.min(1, (elapsed - 700) / 600);
    push();
    drawingContext.globalAlpha = a;
    neonText('LA LUMIÈRE S\'ÉTEINT…', uiW / 2, 52, 26, 'rgba(255, 90, 120, 0.8)');
    drawingContext.globalAlpha = 1;
    pop();
  }

  // fiche de l'ombre qui vous a eu, à côté d'elle
  if (elapsed > 1000) {
    drawKillerCard(killer, Math.min(1, (elapsed - 1000) / 500));
  }

  if (elapsed > 2500) {
    smallText('Cliquez pour continuer', uiW / 2, uiH - 40, 12, color(200, 190, 230, 200));
  }

  if (elapsed > 5200) {
    finishKillcam();
  }
}

function drawKillerCard(killer, a) {
  let names = { prowler: 'Une rôdeuse', swarm: 'L\'essaim', colossus: 'Un colosse', queen: 'La Reine des ombres', minion: 'Une larve de la Reine' };
  let real = view.toScreen(killer.pos.x, killer.pos.y, killer.hover() + (killer.r * 2));
  let p = { x: real.x / uiScale, y: real.y / uiScale };
  let w = 270;
  let h = killer.brain === null ? 110 : 190;
  let x = constrain(p.x + 40, 20, uiW - w - 20);
  let y = constrain(p.y - (h / 2), 100, uiH - h - 100);
  let spec = SPECIES.find((sp) => sp.key === killer.species);
  let generation = spec === undefined ? '' : `génération ${gas[spec.key].generation}`;

  push();
  drawingContext.globalAlpha = a;
  stroke(255, 90, 120, 160);
  strokeWeight(1.5);
  line(p.x + 8, p.y, x, y + 24);
  noStroke();
  fill(10, 4, 22, 235);
  rect(x, y, w, h, 12);
  stroke(255, 90, 120, 200);
  noFill();
  rect(x, y, w, h, 12);
  noStroke();
  textFont(FONT);
  textAlign(LEFT, CENTER);
  textStyle(BOLD);
  textSize(14);
  fill(255, 120, 150);
  text(`${names[killer.species] || 'Une ombre'} vous a eu`, x + 14, y + 22);
  textStyle(NORMAL);
  textSize(11);
  fill(200, 190, 230);
  text(generation, x + 14, y + 42);

  if (killer.brain === null) {
    if (killer.species === 'minion') {
      text('Invoquée par la Reine', x + 14, y + 66);
      text('(pursue fixe, pas de cerveau)', x + 14, y + 84);
    } else {
      let phase = { stalk: 'traque', windup: 'élan', charge: 'charge', recover: 'récupération' }[killer.state] || killer.state;
      text(`Machine à états : ${phase}${killer.enraged ? ' (rage)' : ''}`, x + 14, y + 66);
      text('(elle n\'apprend pas, c\'est un boss)', x + 14, y + 84);
    }
  } else {
    // ce que son cerveau avait décidé à l'instant du coup
    text('Décision de son cerveau :', x + 14, y + 64);

    for (let i = 0; i < Shade.BEHAVIORS.length; i += 1) {
      let by = y + 82 + (i * 16);
      fill(255, 255, 255, 25);
      rect(x + 100, by - 5, 150, 9, 4);
      fill(Shade.COLORS[i]);
      rect(x + 100, by - 5, 150 * killer.weights[i], 9, 4);
      fill(210, 200, 240);
      text(Shade.BEHAVIORS[i], x + 14, by);
    }
  }

  drawingContext.globalAlpha = 1;
  pop();
}

// Lit les événements de l'arène : score, statistiques, sons, effets d'écran
function handleEvents() {
  game.stats.frames += 1;

  arena.events.forEach((event) => {
    let x = constrain((event.x - view.pos.x) / width + 0.5, 0, 1);

    if (event.type === 'crystal') {
      let now = millis();
      game.streak = now - game.lastCrystalMs < 3000 ? game.streak + 1 : 0;
      game.lastCrystalMs = now;
      let points = 10 * game.wave * (1 + game.streak);
      game.score += points;
      game.stats.crystals += 1;
      game.stats.bestStreak = Math.max(game.stats.bestStreak, game.streak + 1);
      arena.effects.push(new FloatingText(event.x, event.y, game.streak > 0 ? `+${points}  x${game.streak + 1}` : `+${points}`, color(140, 240, 255), 16));
      sound.crystal(x, game.streak);
    } else if (event.type === 'hit') {
      view.shake = 14;
      game.hurt = 1;
      game.lives = arena.player.lives;
      game.stats.hits += 1;
      game.stats.killer = event.species;
      sound.hit(x);

      if (arena.player.lives <= 0 && state === 'play') {
        startKillcam(event.shade);
      }
    } else if (event.type === 'shield') {
      view.shake = 6;
      sound.shieldHit(x);
      arena.effects.push(new FloatingText(event.x, event.y, 'Bouclier !', color(255, 220, 120), 16));
    } else if (event.type === 'decoy') {
      sound.decoy(x);
    } else if (event.type === 'queenEnrage') {
      view.shake = 20;
      sound.roar();
      game.toast = { text: 'LA REINE ENTRE EN RAGE !', ms: millis() };
    } else if (event.type === 'summon') {
      sound.roar();
      arena.effects.push(new FloatingText(event.x, event.y, 'Invocation !', color(255, 150, 60), 18));
    } else if (event.type === 'darkWave') {
      view.shake = Math.max(view.shake, 8);
      sound.hit(x);
    } else if (event.type === 'queenHit') {
      view.shake = 10;
      sound.roar();
      arena.effects.push(new FloatingText(event.x, event.y, `Reine touchée ! (${arena.queen.hp}/${arena.queen.maxHp})`, color(255, 210, 90), 18));
    } else if (event.type === 'queenDown') {
      view.shake = 24;
      game.flashLight = 1;
      game.score += 1000;
      game.stats.queens += 1;
      sound.roar();
      sound.evolve();
      game.toast = { text: 'La Reine des ombres est vaincue ! +1000', ms: millis() };

      for (let k = 0; k < 40; k += 1) {
        arena.effects.push(new SmokePuff(event.x, event.y, color(60, 20, 70), 40));
      }
    } else if (event.type === 'flash') {
      game.flashLight = 1;
      game.stats.flashes += 1;
      game.stats.stunned += event.count;
      game.stats.maxStunned = Math.max(game.stats.maxStunned, event.count);
      sound.flash(x);
    }
  });

  arena.events = [];
}

// Fin de vague : on note les ombres et on fait évoluer leurs cerveaux
function endWave() {
  let dominant = describeTactic(arena);
  game.newTactic = game.lastDominant !== -1 && dominant !== game.lastDominant;
  game.lastDominant = dominant;
  evolveFrom(arena);

  if (arena.player.lives <= 0) {
    state = 'gameover';
    checkAchievements();
    saveBest();

    if (game.killcam === null) {
      sound.gameOver();
    }

    game.killcam = null;
    sound.setDrone(0.05);
    return;
  }

  // bonus de survie, et une vie si la vague est passée sans être touché
  game.score += 100 * game.wave;

  if (arena.player.hitThisWave === false) {
    game.lives = Math.min(5, game.lives + 1);
    game.stats.cleanWaves += 1;
  }

  game.wave += 1;
  checkAchievements();
  game.evolveStartMs = millis();
  state = 'evolve';
  sound.evolve();
}

// Entraînement accéléré : une génération dès que l'arène est terminée
function evolveTraining() {
  describeTactic(trainArena);
  evolveFrom(trainArena);
  trainArena = new Arena(trainingRoster(), true, 5, false);
}

function toggleTraining() {
  if (state === 'training') {
    showTitle();
    return;
  }

  if (state !== 'title' && state !== 'gameover') {
    return;
  }

  stateBeforeTraining = state;
  trainArena = new Arena(trainingRoster(), true, 5, false);
  view.jumpTo(trainArena.player.pos.x, trainArena.player.pos.y, trainArena.field);
  state = 'training';
}

function togglePause() {
  if (state === 'play') {
    state = 'pause';
  } else if (state === 'pause') {
    state = 'play';
  }
}

// Le « Laboratoire » : le panneau de réglages du cours (curseurs, debug...)
function toggleLab() {
  ui.panel.setVisible(!ui.panel.visible);
}

// Oublier : vos ombres repartent de zéro (cerveaux au hasard)
function resetBrains() {
  store.clear();
  loadOpponents('mine');
  ui.opponents.value('mine');
  showTitle();
}

// Change d'adversaires (écran titre, menu du panneau)
function chooseOpponents(key) {
  if (state !== 'title' && state !== 'gameover' && state !== 'select') {
    return;
  }

  loadOpponents(key);
  ui.opponents.value(key);

  if (state === 'select') {
    rebuildDemo();
  } else {
    showTitle();
  }
}

// ---------------------------------------------------------------------
// Préparer l'expédition : héros, monde, caméra, adversaires
// ---------------------------------------------------------------------

function showSelect() {
  state = 'select';
  sound.unlock();
}

// Démo de fond refaite (monde, caméra ou adversaires changés)
function rebuildDemo() {
  arena = new Arena(trainingRoster(), true, 3);
  view.jumpTo(arena.player.pos.x, arena.player.pos.y, arena.field);
}

function choiceLabel(list, key) {
  return list.find((item) => item.key === key).label;
}

// Passe au choix suivant (monde ou caméra) ; le fond change aussitôt
function cycleChoice(kind) {
  let list = kind === 'world' ? WORLDS : CAMERAS;
  let i = list.findIndex((item) => item.key === settings[kind]);
  settings[kind] = list[(i + 1) % list.length].key;
  applyChoices();
  savePrefs();
  rebuildDemo();
}

function chooseHero(key) {
  settings.hero = key;
  applyChoices();
  savePrefs();
}

// Applique les choix : fabrique du héros, inclinaison et zoom, monde
function applyChoices() {
  // choix inconnus (ex. une ancienne préférence) : valeurs par défaut
  let hero = HEROES.find((h) => h.key === settings.hero) || HEROES[0];
  let camera = CAMERAS.find((c) => c.key === settings.camera) || CAMERAS[0];

  if (WORLDS.some((w) => w.key === settings.world) === false) {
    settings.world = 'journey';
  }

  settings.hero = hero.key;
  settings.camera = camera.key;
  Arena.makeHero = hero.make;
  ViewCamera.tilt = camera.tilt;
  view.baseZoom = camera.zoom * screenZoom();
  // marges de la caméra : un héros debout tient sous le bord du haut, et
  // rien ne se cache sous les bandes noires de la vue cinéma
  let bars = camera.key === 'cinema' ? height * 0.07 : 0;
  view.padTop = bars + (85 * view.baseZoom);
  view.padBottom = bars;
  Arena.config.world = settings.world;
}

// Cartes de héros (avec un aperçu animé de chacun)
function buildHeroCards() {
  ui.heroCards = HEROES.map((h) => new HeroCard(h.key, h.make(0, 0), h.traits));
}

function loadPrefs() {
  try {
    let prefs = JSON.parse(localStorage.getItem('lueur.prefs'));

    if (prefs !== null) {
      ['hero', 'camera', 'world'].forEach((k) => {
        if (typeof prefs[k] === 'string') {
          settings[k] = prefs[k];
        }
      });
    }
  } catch (error) {
    // préférences illisibles : valeurs par défaut
  }
}

function savePrefs() {
  try {
    localStorage.setItem('lueur.prefs', JSON.stringify({ hero: settings.hero, camera: settings.camera, world: settings.world }));
  } catch (error) {
    // pas de sauvegarde possible : le jeu continue
  }
}

function cycleOpponents() {
  let i = OPPONENTS.findIndex((o) => o.key === settings.opponents);
  chooseOpponents(OPPONENTS[(i + 1) % OPPONENTS.length].key);
}

function opponentLabel() {
  return OPPONENTS.find((o) => o.key === settings.opponents).label;
}

// Succès : on vérifie à chaque fin de vague ; ceux qui sont nouveaux sont
// annoncés et sauvegardés
function checkAchievements() {
  let unlocked = loadAchievements();

  ACHIEVEMENTS.forEach((achievement) => {
    if (unlocked.includes(achievement.id) === false && achievement.test()) {
      unlocked.push(achievement.id);
      game.unlockedNow.push(achievement);
      game.toast = { text: `Succès débloqué : ${achievement.label}`, ms: millis() };
    }
  });

  try {
    localStorage.setItem('lueur.achievements', JSON.stringify(unlocked));
  } catch (error) {
    // pas de sauvegarde possible : le jeu continue
  }
}

function loadAchievements() {
  try {
    let list = JSON.parse(localStorage.getItem('lueur.achievements'));
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
}

function loadBest() {
  try {
    return Number(localStorage.getItem('lueur.best')) || 0;
  } catch (error) {
    return 0;
  }
}

function saveBest() {
  if (game.score <= game.best) {
    return;
  }

  game.best = game.score;

  try {
    localStorage.setItem('lueur.best', String(game.best));
  } catch (error) {
    // pas de sauvegarde possible : le jeu continue
  }
}

// ---------------------------------------------------------------------
// Décor (peint une fois)
// ---------------------------------------------------------------------

// Sol du lieu (peint à la première visite, puis gardé)
function floorFor(biome) {
  if (floors[biome.key] === undefined) {
    floors[biome.key] = buildFloor(biome);
  }

  return floors[biome.key];
}

// Sol de l'arène : dalles, fissures qui luisent, cercle de runes au centre,
// bord lumineux, aux couleurs du lieu. Ce n'est pas un objet du jeu mais une
// texture fixe (elle est vue en biais grâce à la caméra).
function buildFloor(biome) {
  let w = Arena.config.worldW;
  let h = Arena.config.worldH;
  let g = createGraphics(w, h);
  let ctx = g.drawingContext;
  let gradient = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, Math.max(w, h) * 0.65);
  gradient.addColorStop(0, biome.floor[0]);
  gradient.addColorStop(0.55, biome.floor[1]);
  gradient.addColorStop(1, biome.floor[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // dalles (rangées décalées), chacune d'une teinte un peu différente
  let tile = 92;
  g.noStroke();

  for (let row = 0; row * tile < h + tile; row += 1) {
    for (let col = -1; col * tile < w + tile; col += 1) {
      let x = (col * tile) + (row % 2 === 0 ? 0 : tile / 2);
      let y = row * tile;
      g.fill(...biome.tile, random(6, 20));
      g.rect(x + 3, y + 3, tile - 6, tile - 6, 6);
      g.fill(0, 0, 0, 40);
      g.rect(x + 3, y + tile - 9, tile - 6, 6, 3);
    }
  }

  // fissures qui luisent faiblement
  for (let k = 0; k < 26; k += 1) {
    let x = random(w);
    let y = random(h);
    let a = random(TWO_PI);
    g.strokeWeight(5);
    g.stroke(140, 80, 255, 18);
    let points = [[x, y]];

    for (let i = 0; i < 6; i += 1) {
      a += random(-0.7, 0.7);
      x += Math.cos(a) * random(20, 50);
      y += Math.sin(a) * random(20, 50);
      points.push([x, y]);
    }

    for (let pass = 0; pass < 2; pass += 1) {
      g.strokeWeight(pass === 0 ? 6 : 1.5);
      g.stroke(...biome.crack, pass === 0 ? 16 : 90);

      for (let i = 1; i < points.length; i += 1) {
        g.line(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
      }
    }
  }

  // cercle de runes au centre
  g.noFill();
  g.stroke(...biome.rune, 50);
  g.strokeWeight(2);
  g.circle(w / 2, h / 2, 420);
  g.circle(w / 2, h / 2, 360);
  g.stroke(...biome.rune, 70);

  for (let i = 0; i < 24; i += 1) {
    let a = (TWO_PI * i) / 24;
    let r1 = 185;
    let r2 = 200 + ((i % 3) * 4);
    g.line((w / 2) + (Math.cos(a) * r1), (h / 2) + (Math.sin(a) * r1), (w / 2) + (Math.cos(a + 0.08) * r2), (h / 2) + (Math.sin(a + 0.08) * r2));
  }

  // poussière
  g.noStroke();

  for (let i = 0; i < 500; i += 1) {
    g.fill(...biome.tile, random(6, 26));
    g.circle(random(w), random(h), random(1, 3));
  }

  // bord de l'arène : liseré lumineux et assombrissement vers l'extérieur
  g.noFill();

  for (let i = 0; i < 6; i += 1) {
    g.stroke(...biome.crack, 40 - (i * 6));
    g.strokeWeight(2 + (i * 3));
    g.rect(6, 6, w - 12, h - 12, 24);
  }

  return g;
}

// Logo de l'écran titre : on écrit « LUEUR » dans une image cachée, on
// relève des points dans les lettres, et chaque point devient la « maison »
// d'une particule (LogoParticle, un Vehicle qui y va avec arrive)
function buildLogo() {
  let size = Math.min(150, uiW * 0.13);
  let g = createGraphics(Math.ceil(size * 4.6), Math.ceil(size * 1.3));
  g.pixelDensity(1);
  g.background(0);
  g.fill(255);
  g.noStroke();
  g.textFont('Trebuchet MS');
  g.textStyle(BOLD);
  g.textSize(size);
  g.textAlign(CENTER, CENTER);
  g.text('LUEUR', g.width / 2, g.height / 2);
  g.loadPixels();

  let left = (uiW - g.width) / 2;
  let top = (uiH * 0.2) - (g.height / 2);
  let gap = Math.max(5, Math.round(size / 22));
  logo = [];

  for (let y = 0; y < g.height; y += gap) {
    for (let x = 0; x < g.width; x += gap) {
      if (g.pixels[((y * g.width) + x) * 4] > 128) {
        logo.push(new LogoParticle(random(uiW), random(uiH), left + x, top + y));
      }
    }
  }

  g.remove();
}

// ---------------------------------------------------------------------
// Interface (fixe : textes, boutons, jauges ; pas des entités du jeu)
// ---------------------------------------------------------------------

function buildButtons() {
  buttons.play = new MenuButton('JOUER', () => showSelect(), [140, 255, 220]);
  buttons.world = new MenuButton(() => `MONDE : ${choiceLabel(WORLDS, settings.world)}`, () => cycleChoice('world'), [255, 210, 120]);
  buttons.camera = new MenuButton(() => `CAMÉRA : ${choiceLabel(CAMERAS, settings.camera)}`, () => cycleChoice('camera'), [140, 220, 255]);
  buttons.start = new MenuButton('COMMENCER', () => newGame(), [140, 255, 220]);
  buttons.back = new MenuButton('RETOUR', () => showTitle(), [190, 150, 255]);
  buttons.opponents = new MenuButton(() => `ADVERSAIRES : ${opponentLabel()}`, () => cycleOpponents(), [255, 120, 190]);
  buttons.train = new MenuButton('ENTRAÎNER LES OMBRES', () => toggleTraining(), [190, 150, 255]);
  buttons.lab = new MenuButton('LABORATOIRE (RÉGLAGES)', () => toggleLab(), [190, 150, 255]);
  buttons.resume = new MenuButton('REPRENDRE', () => togglePause(), [140, 255, 220]);
  buttons.restart = new MenuButton('RECOMMENCER', () => newGame(), [255, 200, 120]);
  buttons.menu = new MenuButton('MENU PRINCIPAL', () => showTitle(), [190, 150, 255]);
  buttons.again = new MenuButton('REJOUER', () => newGame(), [140, 255, 220]);
}

// Boutons visibles selon l'écran (pour le dessin et les clics)
function activeButtons() {
  if (state === 'title') {
    return [buttons.play, buttons.train, buttons.lab];
  }

  if (state === 'select') {
    return [buttons.world, buttons.camera, buttons.opponents, buttons.start, buttons.back];
  }

  if (state === 'pause') {
    return [buttons.resume, buttons.restart, buttons.lab, buttons.menu];
  }

  if (state === 'gameover') {
    return [buttons.again, buttons.menu];
  }

  return [];
}

function neonText(label, x, y, size, glowColor) {
  push();
  textFont(FONT);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(size);
  drawingContext.shadowBlur = size * 0.6;
  drawingContext.shadowColor = glowColor;
  fill(255);
  text(label, x, y);
  drawingContext.shadowBlur = 0;
  pop();
}

function panelBox(cx, cy, w, h) {
  push();
  rectMode(CENTER);
  noStroke();
  fill(8, 4, 20, 225);
  rect(cx, cy, w, h, 18);
  noFill();
  stroke(150, 100, 255, 120);
  strokeWeight(1.5);
  rect(cx, cy, w, h, 18);
  pop();
}

function smallText(label, x, y, size, col, align = CENTER) {
  push();
  textFont(FONT);
  textAlign(align, CENTER);
  textSize(size);
  noStroke();
  fill(col);
  text(label, x, y);
  pop();
}

// Bandes sombres en haut et en bas (cadre « cinéma ») d'opacité donnée
function letterbox(alpha, size) {
  push();
  noStroke();
  fill(0, 0, 0, alpha);
  rect(0, 0, uiW, size);
  rect(0, uiH - size, uiW, size);
  pop();
}

function drawSelect() {
  let cx = uiW / 2;
  push();
  noStroke();
  fill(4, 2, 12, 120);
  rect(0, 0, uiW, uiH);
  pop();
  letterbox(150, 50);
  neonText('PRÉPARER L\'EXPÉDITION', cx, 86, 30, 'rgba(255, 200, 120, 0.8)');
  smallText('Choisissez votre héros', cx, 122, 13, color(210, 200, 240));

  let gap = Math.min(240, (uiW - 80) / 3);
  ui.heroCards.forEach((card, i) => {
    card.place(cx + ((i - 1) * gap), 275);
    card.show(card.key === settings.hero);
  });

  let y0 = 440;
  activeButtons().forEach((button, i) => {
    if (i < 3) {
      button.place(cx, y0 + (i * 54), 420, 44);
    } else {
      button.place(cx + (i === 3 ? 115 : -115), y0 + (3 * 54) + 14, 210, 46);
    }

    button.show();
  });

  smallText(OPPONENTS.find((o) => o.key === settings.opponents).note, cx, uiH - 28, 11, color(255, 150, 200, 210));
}

function drawTitle() {
  let cx = uiW / 2;
  letterbox(150, 60);

  // logo en particules (elles fuient la souris puis reviennent)
  let mouse = createVector(mouseX / uiScale, mouseY / uiScale);
  logo.forEach((particle) => {
    particle.applyBehaviors(mouse);
    particle.update();
    particle.show();
  });

  let pulse = 0.5 + (0.5 * Math.sin(frameCount * 0.05));
  smallText('— ils apprennent —', cx, uiH * 0.2 + 86, 18, color(220, 190, 255));

  let y0 = uiH * 0.48;
  let list = activeButtons();
  list.forEach((button, i) => {
    button.place(cx, y0 + (i * 60), 360, 48);
    button.show();
  });

  let note = OPPONENTS.find((o) => o.key === settings.opponents).note;
  smallText(note, cx, uiH - 116, 12, color(255, 150, 200, 210));

  let record = game.best > 0 ? `   ·   record : ${game.best}` : '';
  smallText(`Les ombres en sont à la génération ${mainGa().generation}${record}`, cx, uiH - 92, 13, color(200, 180, 255, 150 + (100 * pulse)));
  smallText('Souris : se déplacer  ·  Clic / Espace : flash  ·  Échap : pause  ·  D : cerveau des ombres  ·  M : son', cx, uiH - 30, 11, color(170, 160, 210));
}

function drawHud() {
  let elapsed = millis() - game.waveStartMs;
  game.shownScore += (game.score - game.shownScore) * 0.15;

  push();
  textFont(FONT);
  noStroke();

  // vague, génération et espèces présentes
  neonText(`VAGUE ${game.wave}`, 100, 34, 24, 'rgba(180, 150, 255, 0.8)');
  smallText(`génération ${mainGa().generation}  ·  ${opponentLabel()}`, 26, 62, 11, color(255, 130, 200), LEFT);
  let present = SPECIES.filter((spec) => spec.count(game.wave) > 0);
  present.forEach((spec, i) => {
    let colors = { prowler: color(170, 110, 255), swarm: color(100, 170, 255), colossus: color(255, 80, 110) };
    fill(colors[spec.key]);
    circle(32 + (i * 96), 84, 9);
    smallText(spec.name, 42 + (i * 96), 84, 10, color(200, 190, 240), LEFT);
  });

  // score qui défile
  neonText(`${Math.round(game.shownScore)}`, uiW - 90, 34, 26, 'rgba(255, 200, 120, 0.8)');
  smallText(game.streak > 0 ? `série x${game.streak + 1}` : 'score', uiW - 26, 62, 11, color(140, 240, 255), RIGHT);

  // temps restant de la vague
  let remaining = 1 - (arena.frame / arena.duration);
  let barW = Math.min(420, uiW * 0.32);
  fill(255, 255, 255, 25);
  rect((uiW - barW) / 2, 22, barW, 6, 3);
  drawingContext.shadowBlur = 10;
  drawingContext.shadowColor = 'rgba(160, 110, 255, 0.9)';
  fill(170, 120, 255);
  rect((uiW - barW) / 2, 22, barW * remaining, 6, 3);
  drawingContext.shadowBlur = 0;
  smallText(`${Math.ceil((arena.duration - arena.frame) / 60)} s`, uiW / 2, 42, 11, color(190, 170, 240));

  // prochaine Reine (hors vague de boss)
  if (arena.queen === null) {
    let next = Math.ceil((game.wave + 1) / 5) * 5;
    let label = game.wave % 5 === 0 ? 'La Reine reviendra' : 'La Reine des ombres';
    smallText(`👑 ${label} : vague ${game.wave % 5 === 0 ? game.wave + 5 : next}`, 26, 104, 10, color(255, 210, 90, 200), LEFT);
  }

  // barre de vie de la Reine
  if (arena.queen !== null && arena.queen.isDefeated() === false) {
    let q = arena.queen;
    let qw = Math.min(520, uiW * 0.4);
    smallText('LA REINE DES OMBRES', uiW / 2, 62, 12, color(255, 210, 90));
    fill(255, 255, 255, 25);
    rect((uiW - qw) / 2, 74, qw, 10, 5);
    drawingContext.shadowBlur = 14;
    drawingContext.shadowColor = 'rgba(255, 200, 90, 0.9)';
    fill(255, 190, 70);
    rect((uiW - qw) / 2, 74, qw * (q.hp / q.maxHp), 10, 5);
    drawingContext.shadowBlur = 0;
  }

  // pouvoirs actifs (leurres, bouclier)
  let player = arena.player;
  let powers = [];

  if (player.decoys > 0) {
    powers.push(`✦ leurres x${player.decoys} (E)`);
  }

  if (player.shield > 0) {
    powers.push('⬡ bouclier');
  }

  smallText(powers.join('   '), 150, uiH - 36, 11, color(255, 220, 150), LEFT);

  // vies
  for (let i = 0; i < Math.max(game.lives, 3); i += 1) {
    let beat = game.lives === 1 && i === 0 ? 1 + (0.15 * Math.sin(frameCount * 0.25)) : 1;
    drawHeart(36 + (i * 32), uiH - 36, 12 * beat, i < game.lives);
  }

  // jauge du flash
  let ready = arena.player.flashReadiness();
  fill(255, 255, 255, 25);
  rect(26, uiH - 70, 110, 6, 3);
  fill(ready >= 1 ? color(140, 255, 220) : color(255, 200, 120));
  rect(26, uiH - 70, 110 * ready, 6, 3);
  smallText(ready >= 1 ? 'FLASH PRÊT' : 'flash…', 26, uiH - 82, 10, ready >= 1 ? color(140, 255, 220) : color(200, 180, 150), LEFT);

  // pouvoir du héros (jauge pour le Bond, nom pour les pouvoirs passifs)
  let hero = arena.player;
  let abilityReady = hero.abilityReadiness();
  let label = hero.ability === 'dash' ? (abilityReady >= 1 ? 'BOND PRÊT (Maj)' : 'bond…') : `pouvoir : ${hero.abilityName}`;
  fill(255, 255, 255, 25);
  rect(26, uiH - 108, 110, 6, 3);
  fill(hero.glow[0], hero.glow[1], hero.glow[2]);
  rect(26, uiH - 108, 110 * abilityReady, 6, 3);
  smallText(label, 26, uiH - 120, 10, color(hero.glow[0], hero.glow[1], hero.glow[2]), LEFT);
  pop();

  // annonce cinématique de la vague (2,5 s)
  if (elapsed < 2500 && state === 'play') {
    let a = elapsed < 2000 ? 1 : 1 - ((elapsed - 2000) / 500);
    letterbox(200 * a, 70);
    let glow = `rgba(180, 150, 255, ${0.8 * a})`;
    push();
    drawingContext.globalAlpha = a;
    neonText(game.queenWave ? 'LA REINE DES OMBRES' : `VAGUE ${game.wave}`, uiW / 2, uiH * 0.36, game.queenWave ? 44 : 54, game.queenWave ? `rgba(255, 200, 90, ${0.9 * a})` : glow);
    let fresh = SPECIES.filter((spec) => game.wave > 1 && spec.count(game.wave) > 0 && spec.count(game.wave - 1) === 0);
    let subtitle = fresh.length > 0 ? `Nouvelle espèce : ${fresh.map((s) => s.name).join(', ')} !` : `${arena.shades.length} ombres · génération ${mainGa().generation}`;
    smallText(subtitle, uiW / 2, uiH * 0.36 + 46, 16, fresh.length > 0 ? color(255, 130, 200) : color(210, 200, 240));

    // nouveau lieu (toutes les 3 vagues) : son nom au-dessus de la vague
    let newPlace = game.newPlace;
    smallText(newPlace ? arena.biome.name.toUpperCase() : arena.biome.name, uiW / 2, uiH * 0.36 - 52, newPlace ? 18 : 13, color(255, 220, 150, newPlace ? 255 : 160));
    drawingContext.globalAlpha = 1;
    pop();
  }

  // conseils pendant la première vague
  if (game.wave === 1 && state === 'play' && elapsed > 2500) {
    let index = Math.floor((elapsed - 2500) / 5000);

    if (index < HINTS.length) {
      let t = ((elapsed - 2500) % 5000) / 5000;
      let a = Math.min(1, t * 6, (1 - t) * 6);
      smallText(HINTS[index], uiW / 2, uiH - 40, 14, color(230, 220, 255, 230 * a));
    }
  }
}

function drawHeart(x, y, s, filled) {
  push();
  translate(x, y);
  noStroke();

  if (filled) {
    drawingContext.shadowBlur = 12;
    drawingContext.shadowColor = 'rgba(255, 190, 90, 0.9)';
    fill(255, 210, 130);
  } else {
    fill(255, 255, 255, 40);
  }

  beginShape();
  vertex(0, s * 0.9);
  bezierVertex(-s * 1.4, -s * 0.2, -s * 0.6, -s * 1.2, 0, -s * 0.4);
  bezierVertex(s * 0.6, -s * 1.2, s * 1.4, -s * 0.2, 0, s * 0.9);
  endShape(CLOSE);
  pop();
}

// Voile rouge quand on est touché (effet d'écran)
function drawHurt() {
  if (game.hurt <= 0.01) {
    return;
  }

  push();
  noStroke();
  fill(255, 40, 80, 80 * game.hurt);
  rect(0, 0, uiW, uiH);
  pop();
  game.hurt *= 0.9;
}

// Dernière vie : les bords de l'écran pulsent en rouge
function drawLowLife() {
  if (game.lives !== 1) {
    return;
  }

  let a = 0.35 + (0.25 * Math.sin(frameCount * 0.12));
  let ctx = drawingContext;
  let edge = ctx.createRadialGradient(uiW / 2, uiH / 2, Math.min(uiW, uiH) * 0.35, uiW / 2, uiH / 2, Math.max(uiW, uiH) * 0.75);
  edge.addColorStop(0, 'rgba(255, 30, 60, 0)');
  edge.addColorStop(1, `rgba(255, 30, 60, ${a})`);
  ctx.save();
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, uiW, uiH);
  ctx.restore();
}

function drawPause() {
  push();
  noStroke();
  fill(4, 2, 12, 170);
  rect(0, 0, uiW, uiH);
  pop();
  neonText('PAUSE', uiW / 2, uiH * 0.28, 48, 'rgba(180, 150, 255, 0.8)');
  activeButtons().forEach((button, i) => {
    button.place(uiW / 2, (uiH * 0.42) + (i * 60), 320, 48);
    button.show();
  });
}

// Annonce temporaire (succès débloqué...)
function drawToast() {
  if (game.toast === null) {
    return;
  }

  let t = (millis() - game.toast.ms) / 3500;

  if (t > 1) {
    game.toast = null;
    return;
  }

  let a = Math.min(1, t * 8, (1 - t) * 5);
  push();
  rectMode(CENTER);
  noStroke();
  fill(20, 10, 40, 220 * a);
  rect(uiW / 2, 110, 420, 44, 12);
  stroke(255, 210, 90, 200 * a);
  noFill();
  rect(uiW / 2, 110, 420, 44, 12);
  pop();
  smallText(`★  ${game.toast.text}`, uiW / 2, 111, 14, color(255, 220, 120, 255 * a));
}

// Barres des poids moyens : ce que les ombres ont appris
function drawTacticBars(x, y, w) {
  if (game.tactic === null) {
    return;
  }

  let barW = w / Shade.BEHAVIORS.length;

  for (let i = 0; i < Shade.BEHAVIORS.length; i += 1) {
    let v = game.tactic[i];
    let bx = x + (i * barW);
    push();
    noStroke();
    fill(255, 255, 255, 20);
    rect(bx + 6, y, barW - 12, 70, 4);
    fill(Shade.COLORS[i]);
    rect(bx + 6, y + 70 - (70 * v), barW - 12, 70 * v, 4);
    pop();
    smallText(Shade.BEHAVIORS[i], bx + (barW / 2), y + 84, 10, color(200, 190, 240));
  }
}

// Écran de choix d'un pouvoir (3 cartes)
function drawUpgrades() {
  push();
  noStroke();
  fill(4, 2, 12, 190);
  rect(0, 0, uiW, uiH);
  pop();
  letterbox(160, 50);
  neonText('CHOISISSEZ UN POUVOIR', uiW / 2, uiH * 0.18, 30, 'rgba(255, 200, 120, 0.8)');
  smallText(`Les ombres, elles, ont évolué : ${game.insight}`, uiW / 2, uiH * 0.18 + 38, 13, color(255, 130, 200));
  let next = isBossWave(game.wave) ? 'Prochaine vague : LA REINE DES OMBRES' : `Prochaine vague : ${game.wave}`;
  smallText(next, uiW / 2, uiH * 0.18 + 62, 12, isBossWave(game.wave) ? color(255, 210, 90) : color(200, 190, 240));

  let gap = 250;
  game.cards.forEach((card, i) => {
    card.place((uiW / 2) + ((i - ((game.cards.length - 1) / 2)) * gap), uiH * 0.56);
    card.show();
  });

  smallText('Cliquez sur une carte (ou touches 1, 2, 3)', uiW / 2, uiH - 40, 12, color(170, 160, 210));
}

function drawEvolve() {
  let cx = uiW / 2;
  let cy = uiH / 2;
  let t = (millis() - game.evolveStartMs) / 8000;
  letterbox(160, 50);
  panelBox(cx, cy, 640, 470);
  neonText(`VAGUE ${game.wave - 1} SURVÉCUE`, cx, cy - 188, 30, 'rgba(140, 255, 220, 0.8)');
  smallText(`+${100 * (game.wave - 1)} bonus de survie`, cx, cy - 148, 13, color(255, 230, 170));
  smallText('Les ombres évoluent…', cx, cy - 118, 16, color(255, 120, 190));
  smallText(game.evolved.map((e) => `${e.name} : gén. ${e.from} → ${e.to}`).join('   ·   '), cx, cy - 96, 12, color(200, 170, 255));

  smallText('Ce qu\'elles ont appris (poids moyens choisis par leur cerveau) :', cx, cy - 66, 11, color(170, 160, 210));
  drawTacticBars(cx - 250, cy - 50, 500);
  neonText(game.insight, cx, cy + 70, 15, 'rgba(255, 120, 190, 0.7)');

  if (game.newTactic) {
    smallText('Nouvelle tactique !', cx, cy + 96, 13, color(255, 210, 90));
  }

  chart.show(mainGa().history, cx - 250, cy + 112, 500, 74, 'Évolution des rôdeuses');

  // jauge avant la vague suivante
  push();
  noStroke();
  fill(255, 255, 255, 30);
  rect(cx - 150, cy + 198, 300, 4, 2);
  fill(140, 255, 220);
  rect(cx - 150, cy + 198, 300 * Math.min(1, t), 4, 2);
  pop();
  smallText('Cliquez pour continuer', cx, cy + 216, 11, color(150, 140, 190));
}

function drawGameOver() {
  let cx = uiW / 2;
  let cy = uiH / 2;
  let s = game.stats;
  let names = { prowler: 'une rôdeuse', swarm: 'l\'essaim', colossus: 'un colosse' };
  letterbox(170, 60);
  panelBox(cx, cy - 10, 620, 470);
  neonText('LA LUMIÈRE S\'EST ÉTEINTE', cx, cy - 208, 28, 'rgba(255, 80, 120, 0.8)');
  neonText(`${game.score}`, cx, cy - 158, 40, 'rgba(255, 200, 120, 0.8)');
  smallText(game.score >= game.best && game.score > 0 ? 'NOUVEAU RECORD !' : `record : ${game.best}`, cx, cy - 122, 12, color(255, 220, 120));

  // statistiques
  let lines = [
    ['Vague atteinte', `${game.wave}`],
    ['Temps de survie', `${Math.floor(s.frames / 3600)} min ${Math.floor((s.frames / 60) % 60)} s`],
    ['Cristaux ramassés', s.bestStreak > 1 ? `${s.crystals}  (meilleure série x${s.bestStreak})` : `${s.crystals}`],
    ['Flashs / ombres éblouies', `${s.flashes} / ${s.stunned}`],
    ['L\'ombre qui vous a eu', s.killer === null ? '—' : names[s.killer]],
    ['Génération des ombres', `${mainGa().generation}`],
  ];
  lines.forEach(([label, value], i) => {
    let y = cy - 86 + (i * 24);
    smallText(label, cx - 250, y, 12, color(170, 160, 210), LEFT);
    smallText(value, cx + 250, y, 13, color(235, 225, 255), RIGHT);
  });

  // succès débloqués pendant la partie
  let earned = game.unlockedNow.map((a) => `★ ${a.label}`).join('    ');
  smallText(earned.length > 0 ? earned : (settings.opponents === 'mine' ? 'Les ombres se souviendront de vous.' : 'Elles ont appris pendant la partie…'), cx, cy + 74, 13, earned.length > 0 ? color(255, 220, 120) : color(255, 130, 200));

  activeButtons().forEach((button, i) => {
    button.place(cx - 130 + (i * 260), cy + 140, 230, 46);
    button.show();
  });
}

function drawTraining() {
  let cx = uiW / 2;
  letterbox(150, 60);
  neonText('ENTRAÎNEMENT', cx, 50, 30, 'rgba(255, 120, 190, 0.8)');
  smallText(`génération ${mainGa().generation}   ·   ×${settings.trainSpeed} plus vite   ·   adversaire : joueur automatique`, cx, 84, 13, color(210, 200, 240));
  smallText(game.insight || 'Les ombres s\'entraînent…', cx, 108, 13, color(255, 210, 90));
  chart.show(mainGa().history, cx - 260, uiH - 200, 520, 150, 'Évolution des rôdeuses');
  smallText('T : arrêter et revenir au menu', cx, uiH - 30, 12, color(150, 140, 190));
}

// Debug : légende des couleurs, FPS, graphique
function drawDebugOverlay() {
  push();
  noStroke();
  fill(0, 0, 0, 170);
  rect(16, 110, 170, 150, 10);
  textFont(FONT);
  textSize(11);
  textAlign(LEFT, CENTER);

  for (let i = 0; i < Shade.BEHAVIORS.length; i += 1) {
    fill(Shade.COLORS[i]);
    rect(28, 126 + (i * 18) - 5, 10, 10, 2);
    fill(230);
    text(Shade.BEHAVIORS[i], 46, 126 + (i * 18));
  }

  fill(255);
  text(`FPS : ${Math.round(frameRate())}`, 28, 126 + (6 * 18) + 4);
  pop();
  chart.show(mainGa().history, uiW - 296, 110, 280, 130, 'Évolution des rôdeuses');
}

// ---------------------------------------------------------------------
// Laboratoire : panneau de réglages (curseurs du cours)
// ---------------------------------------------------------------------

function buildPanel() {
  let panel = new ControlPanel('Laboratoire — réglages (L pour fermer)', true);
  ui.panel = panel;

  panel.addSection('Partie');
  ui.opponents = panel.addSelect('Adversaires', OPPONENTS.map((o) => ({ value: o.key, label: o.label })), settings.opponents, (v) => {
    chooseOpponents(v);
  });
  panel.addSlider('Durée d\'une vague (s)', 15, 90, Arena.config.waveSeconds, 5, (v) => {
    Arena.config.waveSeconds = v;
  });
  panel.addSlider('Monolithes', 0, 12, Arena.config.rocks, 1, (v) => {
    Arena.config.rocks = v;
  });
  panel.addSlider('Vitesse des ombres', 2, 6, Arena.config.shadeSpeed, 0.1, (v) => {
    Arena.config.shadeSpeed = v;
  });

  panel.addSlider('Vague de départ (5 = la Reine)', 1, 15, settings.startWave, 1, (v) => {
    settings.startWave = v;
  });

  panel.addSection('Héros');
  panel.addSlider('Vitesse', 2, 9, Player.config.maxSpeed, 0.1, (v) => {
    Player.config.maxSpeed = v;
  });
  panel.addSlider('Rayon du flash', 60, 320, Player.config.flashRadius, 10, (v) => {
    Player.config.flashRadius = v;
  });
  panel.addSlider('Recharge du flash (s)', 1, 10, Player.config.flashCooldown / 60, 0.5, (v) => {
    Player.config.flashCooldown = v * 60;
  });

  panel.addSection('Évolution (algorithme génétique)');
  // les réglages s'appliquent aux algorithmes génétiques de toutes les espèces
  panel.addSlider('Taux de mutation', 0, 0.5, mainGa().mutationRate, 0.01, (v) => {
    Object.values(gas).forEach((ga) => {
      ga.mutationRate = v;
    });
  });
  panel.addSlider('Force de mutation', 0, 1, mainGa().mutationStrength, 0.05, (v) => {
    Object.values(gas).forEach((ga) => {
      ga.mutationStrength = v;
    });
  });
  panel.addSlider('Élitisme (meilleurs gardés)', 0, 5, mainGa().elitism, 1, (v) => {
    Object.values(gas).forEach((ga) => {
      ga.elitism = v;
    });
  });
  panel.addSlider('Vitesse d\'entraînement', 1, 200, settings.trainSpeed, 1, (v) => {
    settings.trainSpeed = v;
  });
  panel.addButton('Entraîner / arrêter (T)', () => toggleTraining());
  panel.addButton('Télécharger les cerveaux', () => saveJSON(store.serialize(populations, gas), `lueur-cerveaux-gen${mainGa().generation}.json`));
  panel.addFileInput('Charger des cerveaux', '.json', (files) => loadBrainFile(files));
  panel.addButton('Oublier (cerveaux au hasard)', () => resetBrains());

  panel.addSection('Son et affichage');
  ui.quality = panel.addSelect('Qualité graphique', [{ value: 'haute', label: 'Haute (filtre cinéma)' }, { value: 'basse', label: 'Basse (plus rapide)' }], settings.quality, (v) => {
    settings.quality = v;
    // choix manuel : on ne repasse plus en automatique
    settings.autoQuality = false;
  });
  panel.addSlider('Volume', 0, 1, sound.volume, 0.05, (v) => {
    sound.setVolume(v);
  });
  ui.mute = panel.addCheckbox('Couper le son (M)', false, (v) => {
    sound.setMuted(v);
  });
  ui.debug = panel.addCheckbox('Mode debug (D)', Vehicle.debug, (v) => {
    Vehicle.debug = v;
  });
}

// Charge un fichier JSON exporté par « Télécharger les cerveaux »
function loadBrainFile(files) {
  if (files.length === 0) {
    return;
  }

  files[0].text().then((text) => {
    let saved = store.parse(JSON.parse(text));

    if (saved === null) {
      return;
    }

    // les cerveaux chargés deviennent « vos ombres »
    settings.opponents = 'mine';
    ui.opponents.value('mine');
    applySaved(saved);
    store.save(populations, gas);
    showTitle();
  }).catch(() => {
    // fichier illisible : on garde les cerveaux actuels
  });
}

// ---------------------------------------------------------------------
// Événements
// ---------------------------------------------------------------------

// Clic sur le canvas (pas sur le panneau) : boutons, flash ou continuer
function mousePressed(event) {
  if (event !== undefined && event.target !== drawingContext.canvas) {
    return;
  }

  sound.unlock();

  let ux = mouseX / uiScale;
  let uy = mouseY / uiScale;
  let clicked = activeButtons().find((button) => button.contains(ux, uy));

  if (state === 'killcam') {
    if (millis() - game.killcam.start > 1200) {
      finishKillcam();
    }

    return;
  }

  if (state === 'select') {
    let heroCard = ui.heroCards.find((c) => c.contains(ux, uy));

    if (heroCard !== undefined) {
      chooseHero(heroCard.key);
    } else if (clicked !== undefined) {
      clicked.onClick();
    }
  } else if (state === 'upgrade') {
    let card = game.cards.find((c) => c.contains(ux, uy));

    if (card !== undefined) {
      pickUpgrade(card);
    }
  } else if (clicked !== undefined) {
    clicked.onClick();
  } else if (state === 'play' && mouseButton === RIGHT) {
    arena.dropDecoy();
  } else if (state === 'play') {
    arena.player.flash();
  } else if (state === 'evolve') {
    showUpgrades();
  }
}

function keyPressed() {
  sound.unlock();

  if (key === 'd' || key === 'D') {
    Vehicle.debug = !Vehicle.debug;
    ui.debug.checked(Vehicle.debug);
  } else if (key === 't' || key === 'T') {
    toggleTraining();
  } else if (key === 'm' || key === 'M') {
    sound.setMuted(!sound.muted);
    ui.mute.checked(sound.muted);
  } else if ((key === 'e' || key === 'E') && state === 'play') {
    arena.dropDecoy();
  } else if (keyCode === SHIFT && state === 'play') {
    // pouvoir actif du héros (Bond de Vive)
    if (arena.player.useAbility()) {
      sound.decoy(0.5);
    }
  } else if (state === 'upgrade' && key >= '1' && key <= String(game.cards.length)) {
    pickUpgrade(game.cards[Number(key) - 1]);
  } else if (key === 'l' || key === 'L') {
    toggleLab();
  } else if (keyCode === ESCAPE || key === 'p' || key === 'P') {
    togglePause();
  } else if (key === ' ' && state === 'killcam') {
    finishKillcam();
    return false;
  } else if (key === ' ') {
    if (state === 'play') {
      arena.player.flash();
    } else if (state === 'evolve') {
      showUpgrades();
    } else if (state === 'title') {
      showSelect();
    } else if (state === 'select' || state === 'gameover') {
      newGame();
    }

    return false;
  } else if (state === 'select' && key >= '1' && key <= String(HEROES.length)) {
    chooseHero(HEROES[Number(key) - 1].key);
  } else if (state === 'title' && key >= '1' && key <= String(OPPONENTS.length)) {
    chooseOpponents(OPPONENTS[Number(key) - 1].key);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateUiScale();
  applyChoices();
  darkLayer.resizeCanvas(width, height);
  fx.resize();
  buildLogo();
}
