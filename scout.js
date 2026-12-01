// Vive, l'éclaireuse : un héros (sous-classe de Player) rapide et agile,
// mais dont le flash porte moins loin. Flamme turquoise, cape verte,
// oreilles de renard et écharpe qui flotte au vent de sa course.
// Pouvoir unique — BOND (touche Maj) : une ruée éclair (seek de la cible à
// très grande vitesse pendant 0,2 s), invulnérable pendant le bond,
// rechargée en 3 s. Pour sortir d'un encerclement.
class Scout extends Player {
  constructor(x, y) {
    super(x, y);
    this.heroName = 'Vive';
    this.heroSpeed = 1.22;
    this.heroFlash = 0.85;
    this.heroCooldown = 0.85;
    this.size = 1.25;
    this.glow = [90, 255, 200];
    this.cloak = color(30, 80, 70);
    this.cloakLight = color(60, 150, 120);
    this.trim = color(150, 255, 210);
    this.ability = 'dash';
    this.abilityName = 'Bond';
    this.dashFrames = 0;
    this.dashCooldown = 0;
    this.dashTarget = null;
  }

  useAbility() {
    if (this.dashCooldown > 0) {
      return false;
    }

    this.dashFrames = 12;
    this.dashCooldown = 180;
    this.invulnerable = Math.max(this.invulnerable, 12);
    return true;
  }

  abilityReadiness() {
    return 1 - (this.dashCooldown / 180);
  }

  isDashing() {
    return this.dashFrames > 0;
  }

  applyBehaviors(target, arena) {
    super.applyBehaviors(target, arena);
    this.dashCooldown = Math.max(0, this.dashCooldown - 1);

    if (this.dashFrames > 0) {
      // ruée : vitesse max très élevée et forte poussée vers la cible
      this.dashFrames -= 1;
      this.maxSpeed *= 2.8;
      let aim = this.vel.magSq() > 0.01 ? p5.Vector.add(this.pos, p5.Vector.mult(this.vel, 30)) : target;
      this.applyForce(this.seek(aim).mult(4));
    }
  }

  // Oreilles pointues sur la capuche et écharpe qui flotte derrière
  showCostume() {
    let flutter = Math.sin(this.walk * 0.8) * 3;
    noStroke();
    fill(this.cloak);
    triangle(-9, -38, -4, -41, -10, -50);
    triangle(9, -38, 4, -41, 10, -50);
    fill(this.trim);
    triangle(-8.5, -40, -6, -41, -9, -46);
    triangle(8.5, -40, 6, -41, 9, -46);

    // écharpe
    fill(220, 90, 70);
    rect(-9, -24, 18, 4, 2);
    beginShape();
    vertex(-this.side * 6, -22);
    vertex(-this.side * 18, -20 + flutter);
    vertex(-this.side * 20, -16 + flutter);
    vertex(-this.side * 6, -19);
    endShape(CLOSE);
  }
}
