// Texte animé (« +30 », « Ébloui ! »...) : un Vehicle qui monte (seek vers
// un point au-dessus de lui), grossit puis s'efface.
class FloatingText extends Vehicle {
  constructor(x, y, label, textColor, size = 18) {
    super(x, y);
    this.label = label;
    this.color = textColor;
    this.size = size;
    this.maxSpeed = 1.6;
    this.maxForce = 0.1;
    this.life = 1;
    this.done = false;
  }

  applyBehaviors() {
    this.applyForce(this.seek(createVector(this.pos.x, this.pos.y - 100)));
    this.life -= 0.016;
    this.done = this.life <= 0;
  }

  show(view) {
    let p = view.toScreen(this.pos.x, this.pos.y, 40);
    let grow = Math.min(1, (1 - this.life) * 10);

    push();
    textFont('Orbitron, Trebuchet MS, sans-serif');
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(this.size * (0.6 + (0.4 * grow)));
    this.color.setAlpha(255 * Math.min(1, this.life * 2));
    fill(this.color);
    noStroke();
    text(this.label, p.x, p.y);
    this.color.setAlpha(255);
    pop();
  }
}
