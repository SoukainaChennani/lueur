// Ombre : l'ennemi. Un Vehicle qui se déplace UNIQUEMENT par steering
// behaviors du cours. Sa particularité : sa SÉLECTION D'ACTION (couche 1 de
// Reynolds) n'est pas écrite à la main, elle est choisie à chaque frame par
// son cerveau (NeuralNetwork), qui évolue de vague en vague.
//
//   capteurs (14 entrées) → cerveau → poids de 6 comportements + vitesse
//   force = Σ poids_i × comportement_i  (+ avoid et boundaries, toujours)
//
// Comportements pilotés par le cerveau :
//   pursue (vise la position future du joueur), seek (fonce sur lui),
//   arrive vers le cristal le plus proche du joueur (embuscade),
//   separate (s'écarter des autres ombres : permet d'encercler),
//   wander (rôder), flee (garder ses distances, éviter le flash).
class Shade extends Vehicle {
  static INPUTS = 14;
  static HIDDEN = 10;
  static OUTPUTS = 7;
  // noms affichés en debug, dans l'ordre des sorties du cerveau
  static BEHAVIORS = ['pursue', 'seek', 'embuscade', 'separate', 'wander', 'flee'];
  static COLORS = ['#ff4d6d', '#ff9f1c', '#ffd60a', '#4cc9f0', '#b5179e', '#80ffdb'];

  // Réglages reliés aux curseurs
  static config = {
    maxSpeed: 3.6,
    forceScale: 2,        // les poids (0 à 1) sont multipliés par ce facteur
  };

  constructor(x, y, brain) {
    super(x, y);
    this.brain = brain;
    this.r = 13;
    this.maxForce = 0.18;
    this.maxSpeed = Shade.config.maxSpeed;
    this.perceptionRadius = 120;
    this.separationRadius = 70;
    this.slowingDistance = 60;
    this.predictionFrames = 25;
    this.avoidLookAhead = 20;
    this.avoidZoneWidth = this.r * 0.6;
    this.wanderJitter = 0.3;
    this.trailLength = 10;

    // Paramètres d'espèce (redéfinis par les sous-classes SwarmShade, Colossus)
    this.species = 'prowler';
    this.speedFactor = 1;        // vitesse relative
    this.flashResistance = 1;    // 1 = éblouie 70 frames ; 0,35 = 25 frames
    this.hazeColor = color(120, 40, 200, 40);
    this.rimColor = color(150, 70, 255);
    this.bodyColor = color(15, 5, 25);
    this.selected = false;       // ombre inspectée dans le panneau « cerveau »

    // Tentacules de fumée (visuels) : créés au premier affichage
    this.tentacleCount = 3;
    this.tentacleLength = 6;
    this.tentacleSize = 0.5;     // rayon du premier morceau / r
    this.tentacles = null;

    this.inputs = new Float32Array(Shade.INPUTS);
    this.weights = new Float32Array(Shade.OUTPUTS);
    // somme des poids sur la vague (pour décrire la tactique apprise)
    this.weightSums = new Float32Array(Shade.OUTPUTS);
    this.frames = 0;

    this.fitness = 0;
    this.hits = 0;
    this.stunned = 0;       // frames d'étourdissement après un flash
    this.knockback = 0;     // frames de recul (pouvoir « onde de choc »)
    this.eyeColor = null;   // couleur fixe des yeux (la Reine), sinon selon la génération
    this.spawnFrames = 40;  // apparition progressive
    this.facing = 0;
    this.lastForces = [];   // debug : forces pondérées de la frame
  }

  // CAPTEURS : la situation vue par l'ombre, normalisée (environ -1 à 1)
  sense(arena) {
    let player = arena.player;
    // la cible perçue : le joueur, ou un leurre s'il est plus proche
    let target = arena.targetFor(this);
    let input = this.inputs;
    let dx = target.pos.x - this.pos.x;
    let dy = target.pos.y - this.pos.y;
    input[0] = constrain(dx / 400, -2, 2);
    input[1] = constrain(dy / 400, -2, 2);
    input[2] = Math.min(1.5, Math.sqrt((dx * dx) + (dy * dy)) / 600);
    input[3] = target.vel.x / player.maxSpeed;
    input[4] = target.vel.y / player.maxSpeed;
    input[5] = this.vel.x / this.maxSpeed;
    input[6] = this.vel.y / this.maxSpeed;

    // alliée la plus proche et nombre d'alliées autour (distances au carré)
    let nearest = null;
    let nearestSq = Infinity;
    let around = 0;

    for (let i = 0; i < arena.shades.length; i += 1) {
      let other = arena.shades[i];

      if (other === this) {
        continue;
      }

      let ox = other.pos.x - this.pos.x;
      let oy = other.pos.y - this.pos.y;
      let dSq = (ox * ox) + (oy * oy);

      if (dSq < nearestSq) {
        nearestSq = dSq;
        nearest = other;
      }

      if (dSq < 120 * 120) {
        around += 1;
      }
    }

    input[7] = nearest === null ? 0 : constrain((nearest.pos.x - this.pos.x) / 200, -2, 2);
    input[8] = nearest === null ? 0 : constrain((nearest.pos.y - this.pos.y) / 200, -2, 2);
    input[9] = Math.min(1, around / 4);

    // cristal le plus proche DU JOUEUR (là où il va probablement aller)
    let crystal = arena.crystalNearPlayer();
    input[10] = crystal === null ? 0 : constrain((crystal.pos.x - this.pos.x) / 400, -2, 2);
    input[11] = crystal === null ? 0 : constrain((crystal.pos.y - this.pos.y) / 400, -2, 2);
    input[12] = player.flashReadiness();
    input[13] = 1; // biais
    return input;
  }

  // SÉLECTION D'ACTION apprise + combinaison pondérée des comportements
  applyBehaviors(arena) {
    let player = arena.player;
    let field = arena.field;
    this.frames += 1;

    if (this.spawnFrames > 0) {
      this.spawnFrames -= 1;
    }

    // Couche 1 : le cerveau choisit les poids
    let out = this.brain.predict(this.sense(arena));

    for (let i = 0; i < Shade.OUTPUTS; i += 1) {
      this.weights[i] = out[i];
      this.weightSums[i] += out[i];
    }

    // vitesse choisie entre 55 % et 100 % du maximum (de l'espèce)
    let topSpeed = Shade.config.maxSpeed * this.speedFactor;
    this.maxSpeed = topSpeed * (0.55 + (0.45 * out[6]));

    // Couche 2 : steering behaviors du cours, chacun limité à maxForce.
    // La cible est le joueur, ou un leurre s'il est plus proche.
    let target = arena.targetFor(this);
    let crystal = arena.crystalNearPlayer();
    let forces = [
      this.pursue(target),
      this.seek(target.pos),
      crystal === null ? createVector(0, 0) : this.arrive(crystal.pos),
      this.separate(arena.shades),
      this.wander(),
      this.flee(target.pos),
    ];

    if (this.stunned > 0) {
      // ébloui par le flash : il fuit, quoi que dise le cerveau ; avec
      // l'onde de choc (knockback), il est repoussé bien plus fort
      this.stunned -= 1;
      this.knockback = Math.max(0, this.knockback - 1);
      this.maxSpeed = topSpeed * (this.knockback > 0 ? 1.8 : 0.7);
      this.applyForce(this.flee(player.pos).mult(this.knockback > 0 ? 8 : 3));
    } else {
      for (let i = 0; i < forces.length; i += 1) {
        forces[i].mult(this.weights[i] * Shade.config.forceScale);
        this.applyForce(forces[i]);
      }
    }

    this.lastForces = forces;

    // Escorte : tant que la Reine est là (et pas éblouie), les rôdeuses la
    // suivent avec followLeader (règle fixe, comme le vol de l'essaim)
    let queen = arena.queen;

    if (queen !== null && this.species === 'prowler' && queen.stunned === 0 && queen.isDefeated() === false) {
      this.applyForce(this.followLeader(queen, arena.shades).mult(0.8));
    }

    // toujours actifs (priorité) : fuir le feu de Braise, éviter les
    // rochers, rester dans l'arène
    arena.braziers().forEach((brazier) => {
      this.applyForce(this.flee(brazier.pos, brazier.r + this.r).mult(4));
    });

    this.applyForce(this.avoid(arena.rocks).mult(3));
    this.applyForce(this.boundaries(field.x, field.y, field.w, field.h, 40).mult(3));

    // FITNESS : récompense d'être près du joueur, avec un gros bonus tout
    // près (moins de 150 px) pour pousser à ATTAQUER plutôt qu'à rôder à
    // distance ; toucher le joueur rapporte encore plus (Arena.damagePlayer)
    let dx = player.pos.x - this.pos.x;
    let dy = player.pos.y - this.pos.y;
    let d = Math.sqrt((dx * dx) + (dy * dy));
    let closeness = Math.max(0, 1 - (d / 500));
    let attack = d < 150 ? 2 * (1 - (d / 150)) : 0;
    let contact = d < 50 ? 4 : 0;
    // ENCERCLEMENT : près du joueur, bonus si l'alliée la plus proche est
    // loin (capteurs 7-8) : arriver de plusieurs côtés plutôt qu'en meute
    let flank = 0;

    if (d < 220) {
      let allyDistance = Math.sqrt((this.inputs[7] * this.inputs[7]) + (this.inputs[8] * this.inputs[8])) * 200;
      flank = 1.5 * Math.min(1, allyDistance / 140);
    }

    this.fitness += closeness + attack + contact + flank;
  }

  // Tentacules : chaque morceau (TentacleSegment, un Vehicle) rejoint par
  // arrive un point situé juste derrière le morceau précédent ; le point
  // d'attache oscille, ce qui fait onduler toute la chaîne.
  updateTentacles() {
    if (this.tentacles === null) {
      this.tentacles = [];

      for (let k = 0; k < this.tentacleCount; k += 1) {
        let chain = [];

        for (let i = 0; i < this.tentacleLength; i += 1) {
          let size = this.r * this.tentacleSize * (1 - (i / (this.tentacleLength + 1)));
          chain.push(new TentacleSegment(this.pos.x, this.pos.y, size));
        }

        this.tentacles.push(chain);
      }
    }

    let spacing = this.r * 0.55;
    let time = frameCount * 0.12;

    for (let k = 0; k < this.tentacles.length; k += 1) {
      let chain = this.tentacles[k];
      let spread = (k - ((this.tentacles.length - 1) / 2)) * 0.55;
      let angle = this.facing + PI + spread + (Math.sin(time + (k * 1.7)) * 0.35);
      let leader = createVector(this.pos.x + (Math.cos(angle) * this.r * 0.6), this.pos.y + (Math.sin(angle) * this.r * 0.6));

      for (let i = 0; i < chain.length; i += 1) {
        let segment = chain[i];
        let away = p5.Vector.sub(segment.pos, leader);

        if (away.magSq() < 0.01) {
          away = p5.Vector.fromAngle(angle);
        }

        // un peu de houle perpendiculaire, plus marquée au bout du tentacule
        away.setMag(spacing).rotate(Math.sin((time * 1.3) + (i * 0.7) + k) * 0.25);
        segment.applyBehaviors(p5.Vector.add(leader, away));
        segment.update();
        leader = segment.pos;
      }
    }
  }

  // Poids moyens sur la vague (description de la tactique apprise)
  meanWeights() {
    let means = [];

    for (let i = 0; i < Shade.BEHAVIORS.length; i += 1) {
      means.push(this.frames === 0 ? 0 : this.weightSums[i] / this.frames);
    }

    return means;
  }

  // ===================================================================
  // AFFICHAGE EN VUE INCLINÉE (2.5D). La simulation reste au sol (x, y) ;
  // la caméra (ViewCamera) projette les positions à l'écran.
  // ===================================================================

  // Rayon affiché : apparition progressive, et les ombres grandissent un
  // peu avec les générations (elles deviennent plus inquiétantes)
  displayRadius(generation) {
    let grow = 1 - (this.spawnFrames / 40);
    return this.r * grow * (1 + Math.min(0.35, generation * 0.01));
  }

  // Hauteur de vol (l'ombre flotte au-dessus du sol en ondulant)
  hover() {
    return (this.r * 0.9) + (Math.sin((frameCount * 0.06) + (this.pos.x * 0.02)) * this.r * 0.25);
  }

  // Dans le repère du SOL (transformation de la caméra active) : ombre
  // portée à l'OPPOSÉ de la lanterne (light), d'autant plus longue qu'on en
  // est loin, et aides de debug
  showGround(light) {
    let dx = this.pos.x - light.x;
    let dy = this.pos.y - light.y;
    let d = Math.sqrt((dx * dx) + (dy * dy)) + 0.001;
    let length = this.r * (1.2 + Math.min(2.2, d / 160));
    let fade = constrain(1 - (d / 700), 0.25, 1);

    push();
    noStroke();
    translate(this.pos.x, this.pos.y);
    rotate(Math.atan2(dy, dx));
    fill(0, 0, 0, 110 * fade);
    ellipse(length * 0.45, 0, length * 1.6, this.r * 1.8);
    pop();

    if (Vehicle.debug === true) {
      this.showDebug();
    }
  }

  // Corps debout : tentacules qui traînent derrière, puis tête et « jupe »
  // de fumée ondulée, liseré de la couleur de l'espèce
  // light : position de la lanterne à l'écran ({ x, y }) ; lightWorld : au sol
  show(view, generation = 1, light = null, lightWorld = null) {
    let speed = this.vel.mag();

    if (speed > 0.2) {
      let delta = Math.atan2(Math.sin(this.vel.heading() - this.facing), Math.cos(this.vel.heading() - this.facing));
      this.facing += delta * 0.2;
    }

    let r = this.displayRadius(generation) * view.zoom;
    // apparition : l'ombre sort de terre (elle monte depuis sous le sol)
    let rise = 1 - (this.spawnFrames / 40);
    let lift = (this.hover() * rise) - ((1 - rise) * this.r * 1.5);
    let base = view.toScreen(this.pos.x, this.pos.y, lift);

    // élan avant d'attaquer : tout près du joueur, le corps se ramasse
    let crouch = 0;

    if (lightWorld !== null && this.stunned === 0) {
      let dx = this.pos.x - lightWorld.x;
      let dy = this.pos.y - lightWorld.y;
      crouch = constrain(1 - (Math.sqrt((dx * dx) + (dy * dy)) / 110), 0, 1);
    }

    this.showTentacles(view, lift);

    push();
    noStroke();

    // halo de fumée
    fill(this.hazeColor);
    ellipse(base.x, base.y - (r * 0.9), r * 3.4, r * 3.8);

    // silhouette : tête ronde, corps qui descend en jupe ondulée ; ramassé
    // (plus large, plus bas) juste avant de bondir
    let t = frameCount * 0.15;
    translate(base.x, base.y);
    scale(1 + (0.18 * crouch), 1 - (0.2 * crouch));
    translate(-base.x, -base.y);

    // ébloui : le corps se disloque (il tremble et devient translucide)
    if (this.stunned > 0) {
      translate(random(-2, 2), random(-2, 2));
      this.bodyColor.setAlpha(110);
    }

    let headY = base.y - (r * 1.15);
    this.rimColor.setAlpha(this.stunned > 0 ? 70 : 170);
    stroke(this.rimColor);
    strokeWeight(Math.max(1, 1.6 * view.zoom));
    fill(this.bodyColor);
    beginShape();
    vertex(base.x - r, headY);
    bezierVertex(base.x - r, headY - (r * 1.35), base.x + r, headY - (r * 1.35), base.x + r, headY);
    vertex(base.x + (r * 0.95), base.y);

    // bas ondulé (4 festons qui bougent)
    for (let k = 0; k < 4; k += 1) {
      let x0 = base.x + (r * 0.95) - ((k + 1) * (r * 1.9) / 4);
      let xm = x0 + (r * 1.9 / 8);
      let dip = (Math.sin(t + k) * 0.25 + 0.35) * r;
      quadraticVertex(xm, base.y + dip, x0, base.y);
    }

    endShape(CLOSE);
    this.bodyColor.setAlpha(255);
    this.showHead(base.x, headY, r);

    // liseré chaud du côté tourné vers la lanterne (plus fort de près)
    if (light !== null && lightWorld !== null) {
      let dx = this.pos.x - lightWorld.x;
      let dy = this.pos.y - lightWorld.y;
      let near = constrain(1 - (Math.sqrt((dx * dx) + (dy * dy)) / 520), 0, 1);

      if (near > 0) {
        let a = Math.atan2(light.y - headY, light.x - base.x);
        noFill();
        stroke(255, 200, 120, 220 * near);
        strokeWeight(Math.max(1.5, 2.2 * view.zoom));
        arc(base.x, headY - (r * 0.15), r * 2.05, r * 2.2, a - 0.9, a + 0.9);
      }
    }

    pop();
  }

  // Ornement de tête propre à une espèce (cornes du colosse...)
  showHead() {
  }

  // Tentacules : leurs morceaux (TentacleSegment) sont au sol, derrière
  // l'ombre ; on les dessine en descendant de la hauteur du corps vers le sol
  showTentacles(view, lift) {
    if (this.tentacles === null) {
      return;
    }

    push();
    noStroke();

    for (let k = 0; k < this.tentacles.length; k += 1) {
      let chain = this.tentacles[k];

      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = chain.length - 1; i >= 0; i -= 1) {
          let segment = chain[i];
          let fade = 1 - (i / chain.length);
          let p = view.toScreen(segment.pos.x, segment.pos.y, lift * fade * 0.8);
          let size = segment.r * 2 * view.zoom;

          if (pass === 0) {
            this.rimColor.setAlpha(120 * fade);
            fill(this.rimColor);
            circle(p.x, p.y, size + 3);
          } else {
            this.bodyColor.setAlpha(240 * fade);
            fill(this.bodyColor);
            circle(p.x, p.y, size);
          }
        }
      }
    }

    this.bodyColor.setAlpha(255);
    this.rimColor.setAlpha(255);
    pop();
  }

  // Yeux lumineux : dessinés APRÈS l'obscurité (ils se voient dans le noir).
  // Ils regardent dans la direction du déplacement ; leur couleur passe du
  // rouge terne au magenta vif avec les générations.
  showEyes(view, generation = 1) {
    let r = this.displayRadius(generation) * view.zoom;
    let base = view.toScreen(this.pos.x, this.pos.y, this.hover());
    let lookX = Math.cos(this.facing) * r * 0.35;
    let lookY = Math.sin(this.facing) * r * 0.18;
    let ex = base.x + lookX;
    let ey = base.y - (r * 1.35) + lookY;
    let t = Math.min(1, generation / 30);
    let red = 255;
    let green = lerp(70, 40, t);
    let blue = lerp(60, 230, t);

    if (this.eyeColor !== null) {
      [red, green, blue] = this.eyeColor;
    }

    let alpha = this.stunned > 0 ? 80 : 255;
    let blink = (frameCount + Math.floor(this.pos.x)) % 240 < 6 ? 0.15 : 1;

    push();
    noStroke();
    blendMode(ADD);
    fill(red, green, blue, alpha * 0.28);
    circle(ex - (r * 0.32), ey, r * 0.95);
    circle(ex + (r * 0.32), ey, r * 0.95);
    fill(red, Math.min(255, green + 120), blue, alpha);
    ellipse(ex - (r * 0.32), ey, r * 0.34, r * 0.3 * blink);
    ellipse(ex + (r * 0.32), ey, r * 0.34, r * 0.3 * blink);
    pop();
  }

  // Debug : forces pondérées (une couleur par comportement) et barres des
  // poids choisis par le cerveau au-dessus de l'ombre
  showDebug() {
    if (this.selected === true) {
      push();
      noFill();
      stroke(255, 255, 255, 200);
      strokeWeight(2);
      drawingContext.setLineDash([4, 4]);
      circle(this.pos.x, this.pos.y, this.r * 4);
      pop();
    }

    for (let i = 0; i < this.lastForces.length; i += 1) {
      this.drawVector(this.pos, p5.Vector.mult(this.lastForces[i], 120), Shade.COLORS[i]);
    }

    push();
    noStroke();
    let x0 = this.pos.x - 21;
    let y0 = this.pos.y - this.r - 26;
    fill(0, 0, 0, 150);
    rect(x0 - 3, y0 - 3, 48, 22, 3);

    for (let i = 0; i < Shade.BEHAVIORS.length; i += 1) {
      fill(Shade.COLORS[i]);
      let h = 16 * this.weights[i];
      rect(x0 + (i * 7), y0 + 16 - h, 5, h);
    }

    pop();
  }
}
