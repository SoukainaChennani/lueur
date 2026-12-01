// Braise, le gardien : un héros (sous-classe de Player) lent mais robuste,
// au flash très large, protégé par un bouclier qui absorbe le premier coup
// de chaque vague. Flamme rouge, grande stature, casque à cornes et
// épaulières dorées.
// Pouvoir unique — BRASIER : chaque flash laisse au sol un feu de 4 s que
// les ombres fuient (cf. Brazier, Shade.applyBehaviors).
class Guardian extends Player {
  constructor(x, y) {
    super(x, y);
    this.heroName = 'Braise';
    this.heroSpeed = 0.86;
    this.heroFlash = 1.35;
    this.heroCooldown = 1.1;
    this.heroShield = 1;
    this.size = 1.55;
    this.glow = [255, 110, 60];
    this.cloak = color(110, 30, 40);
    this.cloakLight = color(170, 60, 60);
    this.trim = color(255, 200, 90);
    this.ability = 'brazier';
    this.abilityName = 'Brasier';
  }

  // Casque à cornes et épaulières
  showCostume() {
    noStroke();
    // épaulières
    fill(this.trim);
    ellipse(-9, -23, 9, 6);
    ellipse(9, -23, 9, 6);

    // casque et cornes recourbées
    fill(60, 50, 60);
    arc(0, -34, 23, 18, PI, TWO_PI);
    fill(235, 225, 200);
    triangle(-10, -38, -14, -44, -16, -52);
    triangle(-10, -38, -16, -52, -7, -42);
    triangle(10, -38, 14, -44, 16, -52);
    triangle(10, -38, 16, -52, 7, -42);
  }
}
