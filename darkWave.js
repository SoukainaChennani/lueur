// Onde d'obscurité : à la fin de chaque charge, la Reine libère un anneau
// noir qui s'étend sur le sol depuis l'endroit où elle s'est arrêtée. Un
// Vehicle fixe (maxSpeed = 0) dont seul le rayon grandit. Si l'anneau
// passe sur le joueur, il perd une vie (cf. Arena.checkDarkWaves) : il faut
// s'éloigner avant qu'il n'arrive.
class DarkWave extends Vehicle {
  constructor(x, y, maxRadius) {
    super(x, y);
    this.maxSpeed = 0;
    this.startRadius = 30;
    this.maxRadius = maxRadius;
    this.age = 0;
    this.duration = 80;      // frames pour atteindre maxRadius
    this.thickness = 22;     // épaisseur dangereuse de l'anneau
    this.hit = false;        // le joueur n'est touché qu'une fois
    this.done = false;
  }

  applyBehaviors() {
    this.age += 1;
    this.done = this.age > this.duration + 15;
  }

  radius() {
    let t = Math.min(1, this.age / this.duration);
    return lerp(this.startRadius, this.maxRadius, t);
  }

  fade() {
    return this.age <= this.duration ? 1 : 1 - ((this.age - this.duration) / 15);
  }

  // Dans le repère du SOL, après l'obscurité : anneau sombre bordé de rouge
  showGround() {
    let r = this.radius();
    let a = this.fade();

    push();
    noFill();
    stroke(20, 0, 30, 200 * a);
    strokeWeight(this.thickness);
    circle(this.pos.x, this.pos.y, r * 2);
    blendMode(ADD);
    stroke(255, 60, 90, 180 * a);
    strokeWeight(3);
    circle(this.pos.x, this.pos.y, (r + (this.thickness / 2)) * 2);
    circle(this.pos.x, this.pos.y, (r - (this.thickness / 2)) * 2);
    pop();
  }

  show() {
    // rien de debout : tout est au sol (cf. showGround)
  }
}
