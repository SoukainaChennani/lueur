// Carte de pouvoir (écran de choix entre les vagues). Élément d'INTERFACE
// fixe qui s'illumine au survol : ce n'est pas un objet du jeu, donc pas un
// Vehicle.
class UpgradeCard {
  constructor(upgrade, level) {
    this.upgrade = upgrade;   // entrée de UPGRADES
    this.level = level;       // niveau actuel (avant de la choisir)
    this.x = 0;
    this.y = 0;
    this.w = 220;
    this.h = 280;
    this.hover = 0;
  }

  place(cx, cy) {
    this.x = cx - (this.w / 2);
    this.y = cy - (this.h / 2);
  }

  contains(px, py) {
    return px > this.x && px < this.x + this.w && py > this.y && py < this.y + this.h;
  }

  show() {
    // souris dans l'espace d'interface (mis à l'échelle de la fenêtre)
    let scaleUi = typeof uiScale === 'number' ? uiScale : 1;
    let over = this.contains(mouseX / scaleUi, mouseY / scaleUi);
    this.hover += ((over ? 1 : 0) - this.hover) * 0.2;
    let lift = this.hover * 10;
    let cx = this.x + (this.w / 2);

    push();
    noStroke();
    fill(14, 8, 32, 235);
    rect(this.x, this.y - lift, this.w, this.h, 16);

    drawingContext.shadowBlur = 10 + (25 * this.hover);
    drawingContext.shadowColor = 'rgba(255, 200, 120, 0.8)';
    noFill();
    stroke(255, 200, 120, 120 + (135 * this.hover));
    strokeWeight(1.5 + this.hover);
    rect(this.x, this.y - lift, this.w, this.h, 16);
    drawingContext.shadowBlur = 0;

    // icône
    noStroke();
    fill(255, 220, 150, 40);
    circle(cx, this.y + 80 - lift, 96);
    fill(255, 230, 170);
    textAlign(CENTER, CENTER);
    textFont('Segoe UI Symbol, Trebuchet MS, sans-serif');
    textSize(50);
    text(this.upgrade.icon, cx, this.y + 80 - lift);

    // nom, description, niveau
    textFont('Orbitron, Trebuchet MS, sans-serif');
    textStyle(BOLD);
    textSize(15);
    fill(255);
    text(this.upgrade.name, cx, this.y + 158 - lift);
    textStyle(NORMAL);
    textSize(12);
    fill(210, 200, 240);
    text(this.upgrade.desc, this.x + 18, this.y + 178 - lift, this.w - 36, 60);

    let levelText = this.upgrade.max >= 99 ? '' : `niveau ${this.level} → ${this.level + 1}  (max ${this.upgrade.max})`;
    textSize(10);
    fill(255, 200, 120);
    text(levelText, cx, this.y + this.h - 22 - lift);
    pop();
  }
}
