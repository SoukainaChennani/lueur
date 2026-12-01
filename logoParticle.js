// Particule du logo « LUEUR » de l'écran titre : un Vehicle qui part d'un
// point au hasard et rejoint sa place dans les lettres avec ARRIVE (il
// ralentit en arrivant, cf. cours). Quand la souris passe tout près, il
// FUIT (flee) puis revient : les lettres se dispersent et se reforment.
class LogoParticle extends Vehicle {
  constructor(x, y, homeX, homeY) {
    super(x, y);
    this.home = createVector(homeX, homeY);
    this.maxSpeed = 9;
    this.maxForce = 0.5;
    this.slowingDistance = 120;
    this.r = random(1.5, 3);
    this.phase = random(TWO_PI);
  }

  applyBehaviors(mouse) {
    this.applyForce(this.arrive(this.home));
    this.applyForce(this.flee(mouse, 60).mult(3));
    this.phase += 0.05;
  }

  // Écran (le logo n'est pas dans le monde : pas de caméra)
  show() {
    let glow = 0.7 + (0.3 * Math.sin(this.phase));

    push();
    noStroke();
    blendMode(ADD);
    fill(255, 170, 70, 60 * glow);
    circle(this.pos.x, this.pos.y, this.r * 5);
    fill(255, 230, 180, 230 * glow);
    circle(this.pos.x, this.pos.y, this.r * 1.6);
    pop();
  }
}
