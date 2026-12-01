// Le héros : un petit esprit encapuchonné qui porte une LANTERNE (c'est elle
// qui éclaire le monde). Un Vehicle qui suit la souris avec arrive (inertie :
// on ne se téléporte pas), évite les rochers (avoid) et reste dans l'arène
// (boundaries). Son arme : le flash de la lanterne, qui éblouit les ombres
// proches (elles fuient), avec un temps de recharge.
class Player extends Vehicle {
  // Réglages reliés aux curseurs
  static config = {
    maxSpeed: 5.2,
    flashRadius: 170,
    flashCooldown: 240,   // frames (4 s)
  };

  constructor(x, y) {
    super(x, y);
    this.r = 11;
    this.maxSpeed = Player.config.maxSpeed;
    this.maxForce = 0.7;
    this.slowingDistance = 70;
    this.avoidLookAhead = 10;
    this.avoidZoneWidth = this.r * 0.5;

    this.lives = 3;
    this.invulnerable = 0;     // frames d'invincibilité après un coup
    this.flashTimer = 0;       // recharge restante
    this.pulse = 0;            // la lanterne s'avive quand on ramasse un cristal
    this.hitThisWave = false;
    // crochet relié par l'arène : appelé quand le flash part
    this.onFlash = null;

    // pouvoirs (cartes choisies entre les vagues, cf. upgrades.js)
    this.flashMult = 1;       // rayon du flash
    this.cooldownMult = 1;    // durée de recharge
    this.speedMult = 1;
    this.magnet = 0;          // niveau d'aimant à cristaux
    this.shield = 0;          // coups absorbés restants
    this.decoys = 0;          // leurres disponibles
    this.nova = false;        // onde de choc

    // caractéristiques du héros (redéfinies par les sous-classes Scout et
    // Guardian) ; les pouvoirs choisis s'y ajoutent
    this.heroName = 'Lueur';
    this.heroSpeed = 1;
    this.heroFlash = 1;
    this.heroCooldown = 1;
    this.heroShield = 0;
    this.size = 1.35;          // échelle du dessin
    this.glow = [255, 180, 80];   // couleur de la flamme et de la lumière

    // pouvoir unique du héros : 'echo' (Lueur), 'dash' (Vive), 'brazier'
    // (Braise) ; aucun pour le joueur automatique
    this.ability = 'echo';
    this.abilityName = 'Écho';
    this.echoTimer = 0;          // écho du flash en attente (frames)
    this.dim = 1;                 // 1 : lanterne allumée ; 0 : éteinte (kill-cam)

    // animation (affichage seulement)
    this.walk = 0;
    this.side = 1;             // 1 : regarde à droite, -1 : à gauche

    // couleurs calculées une fois (bonnes pratiques p5)
    this.cloak = color(38, 46, 92);
    this.cloakLight = color(70, 84, 150);
    this.trim = color(230, 190, 110);
  }

  flashRadius() {
    return Player.config.flashRadius * this.flashMult;
  }

  cooldown() {
    return Player.config.flashCooldown * this.cooldownMult;
  }

  flashReadiness() {
    return 1 - (this.flashTimer / this.cooldown());
  }

  // Renvoie true si le flash part (false pendant la recharge)
  flash() {
    if (this.flashTimer > 0) {
      return false;
    }

    this.flashTimer = this.cooldown();

    if (this.onFlash !== null) {
      this.onFlash(this, 1);
    }

    // Écho (Lueur) : le flash se répète 0,6 s plus tard, plus petit
    if (this.ability === 'echo') {
      this.echoTimer = 36;
    }

    return true;
  }

  // Pouvoir actif (touche Maj) : seulement pour Vive (cf. Scout)
  useAbility() {
    return false;
  }

  // Recharge du pouvoir actif (1 = prêt) ; les pouvoirs passifs sont prêts
  abilityReadiness() {
    return 1;
  }

  // Minuteries (état, pas déplacement)
  tick() {
    this.flashTimer = Math.max(0, this.flashTimer - 1);
    this.invulnerable = Math.max(0, this.invulnerable - 1);
    this.pulse *= 0.9;

    if (this.echoTimer > 0) {
      this.echoTimer -= 1;

      if (this.echoTimer === 0 && this.onFlash !== null) {
        this.onFlash(this, 0.7);
      }
    }
  }

  // target : point du sol visé (souris)
  applyBehaviors(target, arena) {
    this.tick();
    let field = arena.field;
    this.maxSpeed = Player.config.maxSpeed * this.speedMult;
    this.applyForce(this.arrive(target));
    this.applyForce(this.avoid(arena.rocks).mult(2));
    this.applyForce(this.boundaries(field.x, field.y, field.w, field.h, 20).mult(2));
  }

  // Position de la lanterne à l'écran (source de lumière du monde)
  lanternScreen(view) {
    let base = view.toScreen(this.pos.x, this.pos.y, 0);
    let swing = Math.sin(this.walk * 0.5) * 2;
    let s = view.zoom * this.size;
    return { x: base.x + (this.side * 15 * s), y: base.y - ((22 + swing) * s) };
  }

  // Dans le repère du SOL : ombre au sol et anneau de recharge du flash
  showGround() {
    let ready = this.flashReadiness();

    push();
    noStroke();
    fill(0, 0, 0, 110);
    circle(this.pos.x, this.pos.y, this.r * 2.4);
    noFill();
    strokeWeight(3);
    stroke(255, 255, 255, 30);
    circle(this.pos.x, this.pos.y, this.r * 4.4);
    stroke(ready >= 1 ? color(140, 255, 220, 220) : color(255, 200, 120, 170));
    arc(this.pos.x, this.pos.y, this.r * 4.4, this.r * 4.4, -HALF_PI, -HALF_PI + (TWO_PI * ready));

    // bouclier de lumière : anneau doré qui pulse
    if (this.shield > 0) {
      stroke(255, 220, 120, 150 + (80 * Math.sin(frameCount * 0.15)));
      strokeWeight(2);
      circle(this.pos.x, this.pos.y, this.r * 6);
    }

    pop();

    if (Vehicle.debug === true) {
      this.drawVector(this.pos, p5.Vector.mult(this.vel, 10), 'white');
      push();
      noFill();
      stroke(140, 255, 220, 90);
      drawingContext.setLineDash([6, 6]);
      circle(this.pos.x, this.pos.y, this.flashRadius() * 2);
      pop();
    }
  }

  // Le petit esprit, debout : cape, capuche, yeux, lanterne tenue à bout de
  // bras ; il marche (balancement) et se tourne vers où il va
  show(view) {
    let speed = this.vel.mag();
    this.walk += speed * 0.18;

    if (Math.abs(this.vel.x) > 0.3) {
      this.side = this.vel.x > 0 ? 1 : -1;
    }

    let blink = this.invulnerable > 0 && Math.floor(this.invulnerable / 5) % 2 === 0;

    if (blink === true) {
      return;
    }

    let z = view.zoom * this.size;
    let base = view.toScreen(this.pos.x, this.pos.y, 0);
    let bob = Math.abs(Math.sin(this.walk)) * 3 * Math.min(1, speed);
    let lean = constrain(this.vel.x * 0.04, -0.25, 0.25);
    let lantern = this.lanternScreen(view);

    push();
    translate(base.x, base.y - (bob * z));
    rotate(lean);
    scale(z);
    noStroke();

    // pieds qui alternent
    let step = Math.sin(this.walk) * 3 * Math.min(1, speed);
    fill(25, 28, 55);
    ellipse(-4 + step, -1, 7, 4);
    ellipse(4 - step, -1, 7, 4);

    // cape (trapèze arrondi) et liseré doré
    fill(this.cloak);
    beginShape();
    vertex(-11, -2);
    bezierVertex(-12, -14, -9, -26, 0, -30);
    bezierVertex(9, -26, 12, -14, 11, -2);
    endShape(CLOSE);
    fill(this.cloakLight);
    ellipse(-this.side * 3, -14, 7, 18);
    stroke(this.trim);
    strokeWeight(1.5);
    line(-10, -3, 10, -3);
    noStroke();

    // capuche et visage dans l'ombre
    fill(this.cloak);
    circle(0, -32, 22);
    fill(this.cloakLight);
    arc(0, -32, 22, 22, PI + 0.4, TWO_PI - 0.4);
    fill(10, 10, 25);
    ellipse(this.side * 2, -30, 15, 13);

    // yeux qui brillent (regard dans la direction de marche)
    fill(255, 240, 200);
    ellipse((this.side * 2) - 3 + this.side, -30, 3, 4);
    ellipse((this.side * 2) + 3 + this.side, -30, 3, 4);

    // costume propre au héros (oreilles, casque...)
    this.showCostume();

    // bras qui tient la lanterne
    stroke(this.cloak);
    strokeWeight(4);
    line(this.side * 7, -18, this.side * 14, -20);
    pop();

    // lanterne : cadre sombre + flamme (le halo est dessiné avec les lumières)
    push();
    translate(lantern.x, lantern.y);
    scale(z);
    stroke(60, 45, 30);
    strokeWeight(1.5);
    line(0, -9, 0, -5);
    noStroke();
    fill(70, 50, 30);
    rect(-5, -5, 10, 2, 1);
    rect(-5, 6, 10, 2, 1);
    fill(this.glow[0], this.glow[1], this.glow[2], 220);
    rect(-4, -3, 8, 9, 2);
    let flicker = 0.85 + (0.15 * noise(frameCount * 0.2));
    fill(255, 250, 220);
    ellipse(0, 1.5, 4 * flicker, 6 * flicker);
    pop();
  }

  // Costume propre à chaque héros, dessiné dans son repère (pieds en 0,0,
  // tête vers -32) ; le héros de base n'en a pas
  showCostume() {
  }

  // Lumière de la lanterne (dessinée APRÈS l'obscurité, en mode additif)
  showLight(view) {
    if (this.invulnerable > 0 && Math.floor(this.invulnerable / 5) % 2 === 0) {
      return;
    }

    let lantern = this.lanternScreen(view);
    let z = view.zoom * this.size;
    let flicker = 0.9 + (0.1 * noise(frameCount * 0.1));
    let size = (1 + this.pulse) * flicker * z * this.dim;

    push();
    blendMode(ADD);
    noStroke();

    for (let k = 4; k >= 1; k -= 1) {
      fill(this.glow[0], this.glow[1], this.glow[2], 16);
      circle(lantern.x, lantern.y, k * 26 * size);
    }

    fill(255, 230, 160, 160);
    circle(lantern.x, lantern.y + (1.5 * z), 9 * size);
    pop();
  }
}
