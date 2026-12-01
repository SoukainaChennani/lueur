// Cristal de lumière à ramasser : un Vehicle qui dérive lentement
// (wanderPerlin), évite les rochers et reste dans l'arène. Il flotte au-
// dessus du sol en tournant sur lui-même.
class Crystal extends Vehicle {
  constructor(x, y) {
    super(x, y);
    this.r = 9;
    this.maxSpeed = 0.35;
    this.maxForce = 0.02;
    this.noiseStep = 0.003;
    this.spin = random(TWO_PI);
    this.age = 0;
    this.collected = false;
  }

  applyBehaviors(arena) {
    let field = arena.field;
    this.age += 1;
    this.spin += 0.04;
    this.maxSpeed = 0.35;
    this.maxForce = 0.02;
    this.applyForce(this.wanderPerlin());

    // pouvoir « aimant » : le cristal file vers le joueur (seek)
    let player = arena.player;

    if (player.magnet > 0) {
      let reach = 160 + (90 * player.magnet);
      let dx = player.pos.x - this.pos.x;
      let dy = player.pos.y - this.pos.y;

      if ((dx * dx) + (dy * dy) < reach * reach) {
        this.maxSpeed = 2 + player.magnet;
        this.maxForce = 0.2;
        this.applyForce(this.seek(player.pos).mult(2));
      }
    }

    this.applyForce(this.avoid(arena.rocks).mult(2));
    this.applyForce(this.boundaries(field.x, field.y, field.w, field.h, 60).mult(2));
  }

  // hauteur de flottement (monte et descend doucement)
  lift() {
    return 20 + (Math.sin(this.age * 0.05) * 4);
  }

  // Dans le repère du SOL : reflet lumineux au sol
  showGround() {
    let glow = 0.75 + (0.25 * Math.sin(this.age * 0.08));

    push();
    noStroke();
    blendMode(ADD);
    fill(60, 200, 255, 26 * glow);
    circle(this.pos.x, this.pos.y, this.r * 7);
    fill(60, 200, 255, 40 * glow);
    circle(this.pos.x, this.pos.y, this.r * 3);
    pop();
  }

  // Gemme debout qui tourne (sa largeur varie avec la rotation)
  show(view) {
    let appear = Math.min(1, this.age / 30);
    let p = view.toScreen(this.pos.x, this.pos.y, this.lift());
    let r = this.r * appear * view.zoom;
    let turn = Math.cos(this.spin);

    push();
    translate(p.x, p.y);
    noStroke();
    fill(40, 140, 200);
    quad(0, -r * 1.8, r * 0.9 * turn, 0, 0, r * 1.2, -r * 0.9 * turn, 0);
    fill(150, 240, 255);
    quad(0, -r * 1.8, r * 0.9 * Math.max(0, turn), 0, 0, r * 1.2, 0, 0);
    fill(230, 255, 255);
    quad(0, -r * 1.4, r * 0.3 * turn, -r * 0.3, 0, 0, -r * 0.3 * turn, -r * 0.3);
    pop();
  }

  // Halo (dessiné APRÈS l'obscurité : un cristal brille dans le noir)
  showLight(view) {
    let p = view.toScreen(this.pos.x, this.pos.y, this.lift());
    let glow = 0.75 + (0.25 * Math.sin(this.age * 0.08));
    let r = this.r * view.zoom * Math.min(1, this.age / 30);

    push();
    blendMode(ADD);
    noStroke();
    fill(80, 220, 255, 24 * glow);
    circle(p.x, p.y - (r * 0.3), r * 7);
    fill(120, 235, 255, 70 * glow);
    circle(p.x, p.y - (r * 0.3), r * 2.6);
    pop();
  }
}
