// Arène : contient les entités d'une vague (joueur, ombres, cristaux,
// rochers, effets) et fait avancer la simulation d'un pas : step().
// L'affichage est séparé (showGround / showSprites / showLights) pour que l'entraînement
// accéléré puisse faire des dizaines de pas par frame sans dessiner.
// C'est un conteneur, pas un objet affiché : ce n'est pas un Vehicle.
// Ordre dans une frame de jeu : step() (applyBehaviors → update de chaque
// entité) puis show() de chaque entité, comme la boucle standard du cours.
class Arena {
  // roster : [{ spec, brains }] (une entrée par espèce, cf. species.js) ;
  // training : joueur automatique ; visual : effets purement visuels
  // (tentacules, braises, étincelles), coupés pour l'entraînement accéléré
  constructor(roster, training, wave = 1, visual = true, boss = false) {
    this.training = training;
    this.visual = visual;
    // lieu traversé (couleurs, style des obstacles), cf. biomes.js : le
    // voyage (il change toutes les 3 vagues) ou un monde choisi au menu
    let chosen = BIOMES.find((biome) => biome.key === Arena.config.world);
    this.biome = chosen === undefined ? biomeFor(wave) : chosen;
    this.wave = wave;
    // l'arène est plus grande que l'écran : la caméra suit le joueur
    this.field = { x: 0, y: 0, w: Arena.config.worldW, h: Arena.config.worldH };
    this.frame = 0;
    this.duration = Arena.config.waveSeconds * 60;
    this.events = [];          // { type, x, y } lus par le sketch (sons...)
    this.collected = 0;
    this.nearCrystal = null;
    this.nearCrystalFrame = -1;

    this.rocks = this.placeRocks(Arena.config.rocks);
    this.player = training ? new BotPlayer(this.field.w / 2, this.field.h / 2) : Arena.makeHero(this.field.w / 2, this.field.h / 2);
    this.player.onFlash = (player, scale) => this.playerFlashed(player, scale);

    // les ombres sont lentes à la vague 1 puis accélèrent (jusqu'à × 1,3)
    // vitesse selon la vague, et selon le niveau d'adversaires choisi
    Shade.config.maxSpeed = Arena.config.shadeSpeed * Math.min(1.3, 0.8 + (0.035 * wave)) * Arena.config.opponentSpeed;
    this.shades = [];

    roster.forEach((entry) => {
      // un essaim apparaît groupé autour d'un même point du bord
      let anchor = this.edgeSpot();

      entry.brains.forEach((brain) => {
        let p = entry.spec.grouped ? p5.Vector.add(anchor, p5.Vector.random2D().mult(random(10, 45))) : this.edgeSpot();
        this.shades.push(entry.spec.make(p.x, p.y, brain));
      });
    });

    // membres de l'essaim (pour align / cohesion), calculé une fois
    this.swarm = this.shades.filter((shade) => shade instanceof SwarmShade);

    // la Reine des ombres (vague de boss) : elle surgit d'une faille
    // devant le joueur, en haut de l'écran
    this.queen = null;

    if (boss === true) {
      this.queen = new QueenShade(this.player.pos.x, Math.max(120, this.player.pos.y - 330));
      this.shades.push(this.queen);
    }

    this.decoys = [];          // leurres lâchés par le joueur

    this.effects = [];         // FlashWave, Spark, Rift, SmokePuff, CrystalShard...

    // chaque ombre sort d'une faille qui s'ouvre dans le sol
    if (visual === true) {
      this.shades.forEach((shade) => {
        let rim = shade.rimColor;
        this.effects.push(new Rift(shade.pos.x, shade.pos.y, shade.r, color(red(rim), green(rim), blue(rim))));
      });
    }

    this.crystals = [];

    for (let i = 0; i < Arena.config.crystals; i += 1) {
      this.crystals.push(this.newCrystal());
    }

  }

  // Héros joué (choisi au menu) : fabrique un Player, Scout ou Guardian
  static makeHero = (x, y) => new Player(x, y);

  // Réglages reliés aux curseurs
  static config = {
    waveSeconds: 40,
    world: 'journey',     // 'journey' (le voyage) ou la clé d'un lieu
    worldW: 1700,         // taille de l'arène (fixée par le sketch)
    worldH: 1250,
    rocks: 6,
    crystals: 4,
    shadeSpeed: 3.6,
    opponentSpeed: 1,     // puissance du niveau d'adversaires (cf. OPPONENTS)
  };

  // ------------------------------------------------------------------
  // Placement
  // ------------------------------------------------------------------

  placeRocks(count) {
    let rocks = [];
    let w = this.field.w;
    let h = this.field.h;
    let center = createVector(w / 2, h / 2);

    for (let tries = 0; tries < 1000 && rocks.length < count; tries += 1) {
      let r = random(24, 46);
      let p = createVector(random(r + 80, w - r - 80), random(r + 80, h - r - 80));
      let clear = p.dist(center) > r + 120 && rocks.every((o) => p.dist(o.pos) > o.r + r + 90);

      if (clear) {
        rocks.push(new Rock(p.x, p.y, r, this.biome.rock));
      }
    }

    return rocks;
  }

  // Point sur un bord de l'écran, loin du joueur
  edgeSpot() {
    for (let tries = 0; tries < 50; tries += 1) {
      let side = Math.floor(random(4));
      let p = createVector(random(40, this.field.w - 40), random(40, this.field.h - 40));

      if (side === 0) {
        p.x = 40;
      } else if (side === 1) {
        p.x = this.field.w - 40;
      } else if (side === 2) {
        p.y = 40;
      } else {
        p.y = this.field.h - 40;
      }

      if (this.player === undefined || p.dist(this.player.pos) > 300) {
        return p;
      }
    }

    return createVector(40, 40);
  }

  // Cristal dans un endroit libre, pas trop près du joueur
  newCrystal() {
    for (let tries = 0; tries < 100; tries += 1) {
      let p = createVector(random(80, this.field.w - 80), random(80, this.field.h - 80));
      let clear = this.rocks.every((o) => p.dist(o.pos) > o.r + 30);
      let far = this.player === undefined || p.dist(this.player.pos) > 180;

      if (clear && far) {
        return new Crystal(p.x, p.y);
      }
    }

    return new Crystal(this.field.w / 2, 80);
  }

  // Cristal le plus proche du joueur (calculé une fois par pas)
  crystalNearPlayer() {
    if (this.nearCrystalFrame === this.frame) {
      return this.nearCrystal;
    }

    let best = null;
    let bestSq = Infinity;

    for (let i = 0; i < this.crystals.length; i += 1) {
      let c = this.crystals[i];
      let dx = c.pos.x - this.player.pos.x;
      let dy = c.pos.y - this.player.pos.y;
      let dSq = (dx * dx) + (dy * dy);

      if (dSq < bestSq) {
        bestSq = dSq;
        best = c;
      }
    }

    this.nearCrystal = best;
    this.nearCrystalFrame = this.frame;
    return best;
  }

  // ------------------------------------------------------------------
  // Simulation
  // ------------------------------------------------------------------

  // Un pas de simulation. target : position de la souris (ignorée par le bot)
  step(target) {
    this.frame += 1;
    let player = this.player;

    // rochers : Vehicle fixes (maxSpeed = 0), même boucle que les autres
    for (let i = 0; i < this.rocks.length; i += 1) {
      this.rocks[i].applyBehaviors();
      this.rocks[i].update();
    }

    player.applyBehaviors(target, this);
    player.update();

    for (let i = 0; i < this.shades.length; i += 1) {
      this.shades[i].applyBehaviors(this);
      this.shades[i].update();

      if (this.visual === true) {
        this.shades[i].updateTentacles();
      }
    }

    // traînée lumineuse pendant le bond de Vive
    if (this.visual === true && typeof player.isDashing === 'function' && player.isDashing()) {
      for (let k = 0; k < 3; k += 1) {
        this.effects.push(new Spark(player.pos.x, player.pos.y, color(player.glow[0], player.glow[1], player.glow[2]), 1.5));
      }
    }

    // braises qui s'échappent de la flamme du joueur
    if (this.visual === true && this.frame % 3 === 0) {
      this.effects.push(new Ember(player.pos.x + random(-6, 6), player.pos.y + random(-6, 6), player.glow));
    }

    for (let i = 0; i < this.crystals.length; i += 1) {
      this.crystals[i].applyBehaviors(this);
      this.crystals[i].update();
    }

    for (let i = 0; i < this.decoys.length; i += 1) {
      this.decoys[i].applyBehaviors(this.field);
      this.decoys[i].update();
    }

    this.decoys = this.decoys.filter((decoy) => decoy.done === false);

    for (let i = 0; i < this.effects.length; i += 1) {
      this.effects[i].applyBehaviors();
      this.effects[i].update();
    }

    this.effects = this.effects.filter((effect) => effect.done === false);
    this.updateQueen();
    this.checkHits();
    this.checkDarkWaves();
    this.removeGoneMinions();
    this.checkCrystals();
  }

  // Brasiers en cours (les ombres les fuient)
  braziers() {
    return this.effects.filter((effect) => effect instanceof Brazier);
  }

  // Cible perçue par une ombre : le joueur, ou le leurre le plus proche
  // s'il est plus près d'elle que le joueur
  targetFor(shade) {
    let target = this.player;

    if (this.decoys.length === 0) {
      return target;
    }

    let dx = this.player.pos.x - shade.pos.x;
    let dy = this.player.pos.y - shade.pos.y;
    let best = (dx * dx) + (dy * dy);

    for (let i = 0; i < this.decoys.length; i += 1) {
      let decoy = this.decoys[i];
      let ex = decoy.pos.x - shade.pos.x;
      let ey = decoy.pos.y - shade.pos.y;
      let d = (ex * ex) + (ey * ey);

      if (d < best) {
        best = d;
        target = decoy;
      }
    }

    return target;
  }

  // Le joueur lâche un leurre (s'il lui en reste)
  dropDecoy() {
    if (this.player.decoys <= 0) {
      return false;
    }

    this.player.decoys -= 1;
    this.decoys.push(new Decoy(this.player.pos.x, this.player.pos.y));
    this.events.push({ type: 'decoy', x: this.player.pos.x, y: this.player.pos.y });
    return true;
  }

  // Le joueur est touché par `source` (une ombre, ou la Reine via son onde) :
  // le bouclier absorbe le coup s'il en reste, sinon une vie est perdue.
  // Renvoie true si une vie a été perdue.
  damagePlayer(source) {
    let player = this.player;

    if (player.invulnerable > 0) {
      return false;
    }

    if (player.shield > 0) {
      player.shield -= 1;
      player.invulnerable = 60;
      this.events.push({ type: 'shield', x: player.pos.x, y: player.pos.y });
      this.burst(player.pos.x, player.pos.y, color(255, 220, 120), 24, 5);
      return false;
    }

    player.lives -= 1;
    player.invulnerable = 100;
    player.hitThisWave = true;
    source.fitness += 600;
    source.hits += 1;
    this.events.push({ type: 'hit', x: player.pos.x, y: player.pos.y, species: source.species, shade: source });
    this.burst(player.pos.x, player.pos.y, color(255, 80, 110), 26, 6);
    return true;
  }

  // Contact ombre / joueur : distance < somme des rayons
  checkHits() {
    let player = this.player;

    for (let i = 0; i < this.shades.length; i += 1) {
      let shade = this.shades[i];

      if (shade.spawnFrames > 0 || shade.stunned > 0 || player.invulnerable > 0) {
        continue;
      }

      let reach = shade.r + player.r;
      let dx = shade.pos.x - player.pos.x;
      let dy = shade.pos.y - player.pos.y;

      if ((dx * dx) + (dy * dy) < reach * reach) {
        this.damagePlayer(shade);
        shade.stunned = 60;

        // une larve se sacrifie en touchant
        if (shade instanceof MinionShade) {
          shade.dead = true;
        }
      }
    }
  }

  // Pouvoirs de la Reine : invocations, ondes d'obscurité, rage
  updateQueen() {
    let queen = this.queen;

    if (queen === null || queen.isDefeated()) {
      return;
    }

    if (queen.justEnraged === true) {
      queen.justEnraged = false;
      this.events.push({ type: 'queenEnrage', x: queen.pos.x, y: queen.pos.y });
    }

    if (queen.wantsSummon === true) {
      queen.wantsSummon = false;
      let count = queen.enraged ? 4 : 3;

      for (let k = 0; k < count; k += 1) {
        let a = (TWO_PI * k / count) + random(-0.3, 0.3);
        let x = constrain(queen.pos.x + (Math.cos(a) * 110), 60, this.field.w - 60);
        let y = constrain(queen.pos.y + (Math.sin(a) * 110), 60, this.field.h - 60);
        let minion = new MinionShade(x, y);
        this.shades.push(minion);

        if (this.visual === true) {
          this.effects.push(new Rift(x, y, 12, color(255, 130, 50)));
        }
      }

      this.events.push({ type: 'summon', x: queen.pos.x, y: queen.pos.y });
    }

    if (queen.wantsWave === true) {
      queen.wantsWave = false;
      this.effects.push(new DarkWave(queen.pos.x, queen.pos.y, queen.enraged ? 340 : 280));
      this.events.push({ type: 'darkWave', x: queen.pos.x, y: queen.pos.y });
    }
  }

  // Onde d'obscurité : le joueur est touché si l'anneau passe sur lui
  checkDarkWaves() {
    let player = this.player;

    this.effects.forEach((effect) => {
      if (!(effect instanceof DarkWave) || effect.hit === true || effect.age > effect.duration) {
        return;
      }

      let dx = player.pos.x - effect.pos.x;
      let dy = player.pos.y - effect.pos.y;
      let d = Math.sqrt((dx * dx) + (dy * dy));

      if (Math.abs(d - effect.radius()) < (effect.thickness / 2) + player.r) {
        effect.hit = true;
        this.damagePlayer(this.queen);
      }
    });
  }

  // Les larves détruites ou expirées disparaissent en fumée
  removeGoneMinions() {
    let kept = [];

    this.shades.forEach((shade) => {
      if (shade instanceof MinionShade && shade.isGone()) {
        if (this.visual === true) {
          for (let k = 0; k < 5; k += 1) {
            this.effects.push(new SmokePuff(shade.pos.x, shade.pos.y, color(60, 20, 10), shade.hover()));
          }
        }
      } else {
        kept.push(shade);
      }
    });

    this.shades = kept;
  }

  checkCrystals() {
    let player = this.player;

    for (let i = 0; i < this.crystals.length; i += 1) {
      let crystal = this.crystals[i];
      let reach = crystal.r + player.r + 4;
      let dx = crystal.pos.x - player.pos.x;
      let dy = crystal.pos.y - player.pos.y;

      if ((dx * dx) + (dy * dy) < reach * reach) {
        this.collected += 1;
        player.pulse = 0.7;
        // un cristal recharge une partie du flash
        player.flashTimer = Math.max(0, player.flashTimer - 50);
        this.events.push({ type: 'crystal', x: crystal.pos.x, y: crystal.pos.y });
        this.burst(crystal.pos.x, crystal.pos.y, color(120, 235, 255), 6, 3);

        // ses éclats sont aspirés par la lanterne (seek vers le joueur)
        if (this.visual === true) {
          for (let k = 0; k < 10; k += 1) {
            this.effects.push(new CrystalShard(crystal.pos.x, crystal.pos.y, player));
          }
        }
        this.crystals[i] = this.newCrystal();
      }
    }
  }

  // Le flash éblouit les ombres dans le rayon : elles fuient (pénalité)
  // scale : 1 pour le flash, 0,7 pour l'écho de Lueur
  playerFlashed(player, scale = 1) {
    let radius = player.flashRadius() * scale;

    // Brasier (Braise) : le flash laisse un feu au sol
    if (player.ability === 'brazier' && scale === 1) {
      this.effects.push(new Brazier(player.pos.x, player.pos.y));
    }
    let stunnedCount = 0;

    for (let i = 0; i < this.shades.length; i += 1) {
      let shade = this.shades[i];
      let dx = shade.pos.x - player.pos.x;
      let dy = shade.pos.y - player.pos.y;

      if ((dx * dx) + (dy * dy) < radius * radius && shade === this.queen) {
        // la Reine perd un point de vie
        shade.hitByFlash();
        shade.stunned = 40;
        this.events.push({ type: shade.isDefeated() ? 'queenDown' : 'queenHit', x: shade.pos.x, y: shade.pos.y });
        this.burst(shade.pos.x, shade.pos.y, color(255, 210, 90), shade.isDefeated() ? 80 : 20, shade.isDefeated() ? 9 : 4);
        continue;
      }

      if ((dx * dx) + (dy * dy) < radius * radius && shade instanceof MinionShade) {
        shade.dead = true;
        stunnedCount += 1;
        this.burst(shade.pos.x, shade.pos.y, color(255, 150, 60), 8, 3);
        continue;
      }

      if ((dx * dx) + (dy * dy) < radius * radius) {
        shade.stunned = Math.round(70 * shade.flashResistance);
        shade.knockback = player.nova ? 25 : 0;
        shade.fitness -= 5;
        stunnedCount += 1;
        this.burst(shade.pos.x, shade.pos.y, color(190, 140, 255), 6, 3);

        // l'ombre se disloque en fumée
        if (this.visual === true) {
          for (let k = 0; k < 8; k += 1) {
            this.effects.push(new SmokePuff(shade.pos.x, shade.pos.y, color(45, 20, 70), shade.hover()));
          }
        }
      }
    }

    this.events.push({ type: 'flash', x: player.pos.x, y: player.pos.y, count: stunnedCount });

    if (this.visual === true) {
      this.effects.push(new FlashWave(player, scale));

      if (stunnedCount > 0) {
        this.effects.push(new FloatingText(player.pos.x, player.pos.y - 30, stunnedCount > 1 ? `${stunnedCount} éblouies !` : 'Éblouie !', color(200, 255, 240), 16));
      }
    }
  }

  // Gerbe d'étincelles (seulement si l'arène est affichée normalement)
  burst(x, y, sparkColor, count, speed) {
    if (this.visual === false) {
      return;
    }

    for (let i = 0; i < count; i += 1) {
      this.effects.push(new Spark(x, y, color(red(sparkColor), green(sparkColor), blue(sparkColor)), speed));
    }
  }

  isOver() {
    let queenDown = this.queen !== null && this.queen.isDefeated();
    return this.frame >= this.duration || queenDown || (this.training === false && this.player.lives <= 0);
  }

  // Tactique apprise : poids moyens des comportements sur la vague (toutes
  // les ombres, ou seulement une espèce)
  tacticSummary(species = null) {
    // la Reine n'a pas de cerveau : elle n'entre pas dans la tactique apprise
    let brainy = this.shades.filter((shade) => shade.brain !== null);
    let shades = species === null ? brainy : brainy.filter((shade) => shade.species === species);
    let sums = new Array(Shade.BEHAVIORS.length).fill(0);

    shades.forEach((shade) => {
      shade.meanWeights().forEach((w, i) => {
        sums[i] += w / shades.length;
      });
    });

    return sums;
  }

  // ------------------------------------------------------------------
  // Affichage
  // ------------------------------------------------------------------

  // Ombres portées par les rochers, depuis la lumière du joueur : pour
  // chaque rocher, les deux tangentes issues de la lumière délimitent une
  // zone sombre derrière lui (les ombres-ennemies peuvent s'y cacher : on
  // ne voit plus que leurs yeux). Effet de rendu, pas un objet du jeu.
  showRockShadows() {
    let light = this.player.pos;
    let ctx = drawingContext;
    let reach = 900;
    let fade = ctx.createRadialGradient(light.x, light.y, 40, light.x, light.y, 520);
    fade.addColorStop(0, 'rgba(4, 2, 12, 0.85)');
    fade.addColorStop(1, 'rgba(4, 2, 12, 0)');
    ctx.save();
    ctx.fillStyle = fade;

    for (let i = 0; i < this.rocks.length; i += 1) {
      let rock = this.rocks[i];
      let dx = rock.pos.x - light.x;
      let dy = rock.pos.y - light.y;
      let d = Math.sqrt((dx * dx) + (dy * dy));
      let r = rock.r * 0.9;

      if (d <= r + 2) {
        continue;
      }

      let base = Math.atan2(dy, dx);
      let half = Math.asin(r / d);
      let tangent = Math.sqrt((d * d) - (r * r));
      let a1 = base - half;
      let a2 = base + half;
      ctx.beginPath();
      ctx.moveTo(light.x + (Math.cos(a1) * tangent), light.y + (Math.sin(a1) * tangent));
      ctx.lineTo(light.x + (Math.cos(a1) * (tangent + reach)), light.y + (Math.sin(a1) * (tangent + reach)));
      ctx.lineTo(light.x + (Math.cos(a2) * (tangent + reach)), light.y + (Math.sin(a2) * (tangent + reach)));
      ctx.lineTo(light.x + (Math.cos(a2) * tangent), light.y + (Math.sin(a2) * tangent));
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // 1. SOL (repère de la caméra) : reflets, ombres au sol, debug, puis
  //    ombres portées des rochers depuis la lanterne
  showGround(view) {
    view.beginGround();
    this.rocks.forEach((rock) => rock.showGround());
    this.crystals.forEach((crystal) => crystal.showGround());
    this.shades.forEach((shade) => shade.showGround(this.player.pos));
    this.player.showGround();
    this.decoys.forEach((decoy) => decoy.showGround());
    this.showRockShadows();
    view.endGround();
  }

  // 2. PERSONNAGES ET MONOLITHES debout, triés de l'arrière (petit y) vers
  //    l'avant : ce qui est devant cache ce qui est derrière
  showSprites(view, generation) {
    let sprites = [...this.rocks, ...this.crystals, ...this.shades, this.player];
    let lantern = this.player.lanternScreen(view);
    sprites.sort((a, b) => a.pos.y - b.pos.y);
    sprites.forEach((sprite) => sprite.show(view, generation, lantern, this.player.pos));
  }

  // 3. LUMIÈRES (après le voile d'obscurité) : ondes du flash au sol,
  //    halos des cristaux, yeux des ombres, lanterne, étincelles et textes
  showLights(view, generation) {
    view.beginGround();
    // ligne de visée de la Reine pendant son élan
    if (this.queen !== null && this.queen.isDefeated() === false) {
      this.queen.showAim();
    }

    // effets posés au sol qui luisent (onde du flash, failles)
    this.effects.forEach((effect) => {
      if (typeof effect.showGround === 'function') {
        effect.showGround();
      }
    });
    view.endGround();

    this.crystals.forEach((crystal) => crystal.showLight(view));
    this.shades.forEach((shade) => shade.showEyes(view, generation));
    this.player.showLight(view);
    this.decoys.forEach((decoy) => decoy.show(view));
    this.effects.forEach((effect) => effect.show(view));
  }
}
