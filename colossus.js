// Colosse : grosse ombre lente qui bloque le passage. Elle résiste au flash
// (éblouie 2,5 fois moins longtemps). Même cerveau et mêmes comportements
// que les autres ombres : seuls son corps et ses réglages changent.
class Colossus extends Shade {
  constructor(x, y, brain) {
    super(x, y, brain);
    this.species = 'colossus';
    this.r = 22;
    this.speedFactor = 0.65;
    this.maxForce = 0.12;
    this.flashResistance = 0.35;
    this.separationRadius = 110;
    this.avoidZoneWidth = this.r * 0.5;
    this.trailLength = 14;
    this.tentacleCount = 5;
    this.tentacleLength = 8;
    this.tentacleSize = 0.42;
    this.hazeColor = color(200, 30, 60, 40);
    this.rimColor = color(255, 70, 100);
    this.bodyColor = color(22, 4, 10);
  }

  // Cornes recourbées sur la tête (la tête est centrée en (x, y), rayon r)
  showHead(x, y, r) {
    fill(this.bodyColor);
    stroke(this.rimColor);
    triangle(x - (r * 0.7), y - (r * 0.55), x - (r * 1.25), y - (r * 1.55), x - (r * 0.25), y - (r * 0.85));
    triangle(x + (r * 0.7), y - (r * 0.55), x + (r * 1.25), y - (r * 1.55), x + (r * 0.25), y - (r * 0.85));
  }
}
