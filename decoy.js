// Leurre : une fausse lanterne lâchée par le joueur. Un Vehicle qui erre
// (wander) en restant dans l'arène (boundaries) pendant 6 s. Les ombres qui
// en sont plus proches que du joueur le prennent pour cible (cf.
// Arena.targetFor) : elles le poursuivent à sa place.
class Decoy extends Vehicle {
  constructor(x, y) {
    super(x, y);
    this.r = 9;
    this.maxSpeed = 2.4;
    this.maxForce = 0.12;
    this.vel = p5.Vector.random2D().mult(2);
    this.life = 360;
    this.done = false;
  }

  applyBehaviors(field) {
    this.life -= 1;
    this.done = this.life <= 0;
    this.applyForce(this.wander());
    this.applyForce(this.boundaries(field.x, field.y, field.w, field.h, 60).mult(3));
  }

  fade() {
    return Math.min(1, this.life / 60);
  }

  // Dans le repère du SOL : petite ombre
  showGround() {
    push();
    noStroke();
    fill(0, 0, 0, 80 * this.fade());
    circle(this.pos.x, this.pos.y, this.r * 2);
    pop();
  }

  // Fausse lanterne flottante qui clignote (dessinée avec les lumières)
  show(view) {
    let p = view.toScreen(this.pos.x, this.pos.y, 22 + (Math.sin(this.life * 0.1) * 3));
    let a = this.fade() * (0.75 + (0.25 * Math.sin(this.life * 0.3)));
    let z = view.zoom;

    push();
    blendMode(ADD);
    noStroke();

    for (let k = 4; k >= 1; k -= 1) {
      fill(255, 190, 110, 16 * a);
      circle(p.x, p.y, k * 24 * z);
    }

    fill(255, 230, 170, 220 * a);
    rect(p.x - (4 * z), p.y - (5 * z), 8 * z, 10 * z, 2 * z);
    pop();
  }
}
