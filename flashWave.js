// Onde du flash : un anneau de lumière qui s'étale SUR LE SOL autour du
// joueur. Vehicle qui reste collé au joueur par arrive (pas d'écriture de
// pos). Dessiné dans le repère du sol (il apparaît en ellipse).
class FlashWave extends Vehicle {
  constructor(player, scale = 1) {
    super(player.pos.x, player.pos.y);
    this.player = player;
    this.maxSpeed = 14;
    this.maxForce = 5;
    this.slowingDistance = 20;
    this.life = 1;
    this.maxRadius = player.flashRadius() * scale;
    this.done = false;
  }

  applyBehaviors() {
    this.applyForce(this.arrive(this.player.pos));
    this.life -= 0.04;
    this.done = this.life <= 0;
  }

  radius() {
    return this.maxRadius * Math.sqrt(1 - this.life);
  }

  // Dans le repère du SOL, après l'obscurité (c'est de la lumière)
  showGround() {
    let radius = this.radius();

    push();
    blendMode(ADD);
    noStroke();
    fill(200, 255, 240, 70 * this.life);
    circle(this.pos.x, this.pos.y, radius * 2);
    noFill();
    stroke(220, 255, 245, 255 * this.life);
    strokeWeight(2 + (8 * this.life));
    circle(this.pos.x, this.pos.y, radius * 2);
    pop();
  }

  // rien de debout : tout est au sol (cf. showGround)
  show() {
    // volontairement vide
  }
}
