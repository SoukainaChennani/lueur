// La Reine des ombres : boss qui apparaît toutes les 5 vagues.
// Elle n'a pas de cerveau évolué : sa SÉLECTION D'ACTION est une machine à
// états écrite à la main (couche 1 de Reynolds), avec les comportements du
// cours :
//   'stalk'   (traque)       : arrive vers le joueur ;
//   'windup'  (élan)         : elle s'arrête, tremble et VISE (une ligne
//                              rouge au sol montre où elle va charger) ;
//   'charge'  (charge)       : seek du point visé à grande vitesse ; à la
//                              fin, elle libère une ONDE D'OBSCURITÉ ;
//   'recover' (récupération) : wander lent (le moment de l'éblouir).
// Toutes les 6 s, elle INVOQUE des larves (MinionShade) par des failles.
// À 2 points de vie, elle entre en RAGE : plus rapide, elle enchaîne deux
// charges et invoque plus de larves.
// Son ESCORTE (les rôdeuses) la suit avec followLeader (n° 17 du catalogue
// du cours, cf. Shade.applyBehaviors). Chaque flash qui l'atteint lui
// enlève un point de vie ; à 0, elle est vaincue et la vague se termine.
// Les invocations et les ondes sont DEMANDÉES par la Reine (wantsSummon,
// wantsWave) et créées par l'arène.
class QueenShade extends Shade {
  constructor(x, y) {
    super(x, y, null);
    this.species = 'queen';
    this.r = 30;
    this.maxForce = 0.3;
    this.speedFactor = 1;
    this.flashResistance = 0.5;
    this.slowingDistance = 160;
    this.tentacleCount = 6;
    this.tentacleLength = 9;
    this.tentacleSize = 0.4;
    this.hazeColor = color(255, 190, 80, 40);
    this.rimColor = color(255, 200, 90);
    this.bodyColor = color(26, 6, 34);
    this.eyeColor = [255, 210, 90];
    this.maxHp = 5;
    this.hp = this.maxHp;
    this.state = 'stalk';
    this.stateTimer = 150;
    this.hurt = 0;              // clignote quand elle est touchée
    this.enraged = false;       // phase de rage (2 points de vie ou moins)
    this.chargesLeft = 0;       // charges encore à enchaîner (rage)
    this.aim = createVector(x, y);   // point visé par la charge
    this.summonTimer = 240;
    this.wantsSummon = false;   // l'arène invoque les larves
    this.wantsWave = false;     // l'arène crée l'onde d'obscurité
    this.justEnraged = false;   // l'arène annonce la rage (une fois)
  }

  setState(state, frames) {
    this.state = state;
    this.stateTimer = frames;
  }

  // Sélection d'action par états (pas de cerveau ni de fitness)
  applyBehaviors(arena) {
    let player = arena.player;
    let field = arena.field;
    let rage = this.enraged ? 1.3 : 1;
    let base = Shade.config.maxSpeed * rage;
    this.frames += 1;
    this.hurt = Math.max(0, this.hurt - 1);
    this.stateTimer -= 1;

    if (this.spawnFrames > 0) {
      this.spawnFrames -= 1;
    }

    // invocation périodique (pas pendant une charge ni ébloui)
    this.summonTimer -= 1;

    if (this.summonTimer <= 0 && this.state !== 'charge' && this.stunned === 0) {
      this.wantsSummon = true;
      this.summonTimer = this.enraged ? 270 : 360;
    }

    if (this.stunned > 0) {
      this.stunned -= 1;
      this.maxSpeed = base * 0.6;
      this.applyForce(this.flee(player.pos).mult(2));
    } else if (this.state === 'stalk') {
      this.maxSpeed = base * 0.65;
      this.applyForce(this.arrive(player.pos));

      if (this.stateTimer <= 0) {
        this.startWindup(player);
      }
    } else if (this.state === 'windup') {
      // elle freine sur place et garde la visée sur la position future
      this.maxSpeed = base * 0.15;
      this.applyForce(this.arrive(this.pos.copy()));
      this.aim = this.predictAim(player);

      if (this.stateTimer <= 0) {
        this.setState('charge', 60);
      }
    } else if (this.state === 'charge') {
      // ruée vers le point visé (seek à pleine vitesse), sans se raviser
      this.maxSpeed = base * 2.1;
      this.maxForce = 0.6;
      this.applyForce(this.seek(this.aim).mult(1.5));
      let dx = this.aim.x - this.pos.x;
      let dy = this.aim.y - this.pos.y;

      if (this.stateTimer <= 0 || (dx * dx) + (dy * dy) < 400) {
        this.endCharge(player);
      }
    } else {
      this.maxSpeed = base * 0.4;
      this.applyForce(this.wander());

      if (this.stateTimer <= 0) {
        this.setState('stalk', this.enraged ? 90 : 140);
      }
    }

    this.applyForce(this.avoid(arena.rocks).mult(3));
    this.applyForce(this.boundaries(field.x, field.y, field.w, field.h, 60).mult(3));
  }

  // Point visé : là où le joueur sera (prédiction linéaire, comme pursue)
  predictAim(player) {
    let ahead = p5.Vector.mult(player.vel, 25);
    return p5.Vector.add(player.pos, ahead);
  }

  startWindup(player) {
    this.aim = this.predictAim(player);
    this.setState('windup', this.enraged ? 32 : 45);
  }

  // Fin de charge : onde d'obscurité, puis récupération (ou nouvelle charge
  // en rage)
  endCharge(player) {
    this.maxForce = 0.3;
    this.wantsWave = true;

    if (this.chargesLeft > 0) {
      this.chargesLeft -= 1;
      this.startWindup(player);
    } else {
      this.chargesLeft = this.enraged ? 1 : 0;
      this.setState('recover', this.enraged ? 45 : 65);
    }
  }

  // Touchée par un flash : un point de vie en moins ; rage à 2 points
  hitByFlash() {
    this.hp = Math.max(0, this.hp - 1);
    this.hurt = 20;
    this.maxForce = 0.3;
    this.setState('recover', 45);

    if (this.hp <= 2 && this.hp > 0 && this.enraged === false) {
      this.enraged = true;
      this.justEnraged = true;
      this.chargesLeft = 1;
      this.rimColor = color(255, 80, 70);
      this.hazeColor = color(255, 40, 40, 55);
      this.eyeColor = [255, 70, 60];
    }
  }

  isDefeated() {
    return this.hp <= 0;
  }

  // Ligne de visée rouge pendant l'élan (l'avertissement : il faut
  // s'écarter de la ligne). Dessinée dans le repère du SOL, APRÈS
  // l'obscurité (elle brille dans le noir), cf. Arena.showLights
  showAim() {
    if (this.state === 'windup' && this.stunned === 0) {
      let pulse = 0.5 + (0.5 * Math.sin(frameCount * 0.6));
      push();
      blendMode(ADD);
      stroke(255, 50, 70, 90 + (120 * pulse));
      strokeWeight(this.r * 0.9);
      strokeCap(ROUND);
      line(this.pos.x, this.pos.y, this.aim.x, this.aim.y);
      noFill();
      stroke(255, 80, 90, 200);
      strokeWeight(3);
      circle(this.aim.x, this.aim.y, this.r * 2.4);
      pop();
    }
  }

  // Élan : elle tremble sur place ; rage : aura rouge qui pulse
  show(view, generation, light, lightWorld) {
    push();

    if (this.state === 'windup') {
      translate(random(-3, 3), random(-2, 2));
    }

    if (this.enraged) {
      let p = view.toScreen(this.pos.x, this.pos.y, this.hover());
      let pulse = 0.5 + (0.5 * Math.sin(frameCount * 0.2));
      noStroke();
      fill(255, 40, 40, 40 + (40 * pulse));
      circle(p.x, p.y - (this.r * view.zoom), this.r * view.zoom * (4 + pulse));
    }

    if (this.hurt > 0 && this.hurt % 4 < 2) {
      this.bodyColor.setAlpha(120);
    }

    super.show(view, 1, light, lightWorld);
    this.bodyColor.setAlpha(255);
    pop();
  }

  // Couronne dorée à pointes
  showHead(x, y, r) {
    fill(this.enraged ? color(255, 120, 60) : color(255, 200, 90));
    noStroke();

    for (let i = -2; i <= 2; i += 1) {
      let cx = x + (i * r * 0.3);
      let tall = i === 0 ? 0.75 : 0.5;
      triangle(cx - (r * 0.13), y - (r * 0.75), cx + (r * 0.13), y - (r * 0.75), cx, y - (r * (0.75 + tall)));
    }

    rect(x - (r * 0.72), y - (r * 0.82), r * 1.44, r * 0.14, 2);
  }
}
