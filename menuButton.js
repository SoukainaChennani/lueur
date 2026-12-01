// Bouton de menu dessiné dans le canvas (menu principal, pause, fin de
// partie). Élément d'INTERFACE fixe (il ne se déplace pas dans le monde) :
// ce n'est donc pas un Vehicle. Il s'illumine au survol de la souris.
class MenuButton {
  // onClick : fonction appelée au clic ; label : texte (ou fonction qui
  // renvoie le texte, pour les boutons dont le libellé change)
  constructor(label, onClick, accent = [140, 255, 220]) {
    this.label = label;
    this.onClick = onClick;
    this.accent = accent;
    this.x = 0;
    this.y = 0;
    this.w = 300;
    this.h = 46;
    this.hover = 0;          // 0 à 1 (animation de survol)
  }

  // Place le bouton (centre cx, cy) avant de le dessiner
  place(cx, cy, w = 300, h = 46) {
    this.x = cx - (w / 2);
    this.y = cy - (h / 2);
    this.w = w;
    this.h = h;
  }

  contains(px, py) {
    return px > this.x && px < this.x + this.w && py > this.y && py < this.y + this.h;
  }

  text() {
    return typeof this.label === 'function' ? this.label() : this.label;
  }

  show() {
    // souris dans l'espace d'interface (mis à l'échelle de la fenêtre)
    let scaleUi = typeof uiScale === 'number' ? uiScale : 1;
    let over = this.contains(mouseX / scaleUi, mouseY / scaleUi);
    this.hover += ((over ? 1 : 0) - this.hover) * 0.2;
    let [r, g, b] = this.accent;

    push();
    rectMode(CORNER);
    noStroke();
    fill(10, 6, 24, 200 + (40 * this.hover));
    rect(this.x, this.y, this.w, this.h, 10);

    // liseré qui s'allume au survol
    drawingContext.shadowBlur = 18 * this.hover;
    drawingContext.shadowColor = `rgba(${r}, ${g}, ${b}, 0.9)`;
    noFill();
    stroke(r, g, b, 90 + (165 * this.hover));
    strokeWeight(1.5 + this.hover);
    rect(this.x, this.y, this.w, this.h, 10);
    drawingContext.shadowBlur = 0;

    noStroke();
    fill(lerp(210, 255, this.hover));
    textFont('Orbitron, Trebuchet MS, sans-serif');
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(15);
    text(this.text(), this.x + (this.w / 2), this.y + (this.h / 2) + 1);
    pop();
  }
}
