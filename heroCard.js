// Carte de héros de l'écran « Préparer l'expédition ». Élément d'INTERFACE
// fixe (pas un Vehicle) ; elle montre un aperçu ANIMÉ du héros (le héros
// lui-même, un Player, dessiné par sa propre méthode show() à travers une
// petite « caméra » d'aperçu).
class HeroCard {
  // hero : instance de Player / Scout / Guardian ; traits : lignes de texte
  constructor(key, hero, traits) {
    this.key = key;
    this.hero = hero;
    this.traits = traits;
    this.x = 0;
    this.y = 0;
    this.w = 210;
    this.h = 250;
    this.hover = 0;
  }

  place(cx, cy) {
    this.x = cx - (this.w / 2);
    this.y = cy - (this.h / 2);
  }

  contains(px, py) {
    return px > this.x && px < this.x + this.w && py > this.y && py < this.y + this.h;
  }

  show(selected) {
    // souris dans l'espace d'interface (mis à l'échelle de la fenêtre)
    let scaleUi = typeof uiScale === 'number' ? uiScale : 1;
    let over = this.contains(mouseX / scaleUi, mouseY / scaleUi);
    this.hover += (((over || selected) ? 1 : 0) - this.hover) * 0.2;
    let [r, g, b] = this.hero.glow;
    let cx = this.x + (this.w / 2);

    push();
    noStroke();
    fill(12, 8, 28, 230);
    rect(this.x, this.y, this.w, this.h, 16);
    drawingContext.shadowBlur = selected ? 30 : 12 * this.hover;
    drawingContext.shadowColor = `rgba(${r}, ${g}, ${b}, 0.9)`;
    noFill();
    stroke(r, g, b, selected ? 255 : 90 + (120 * this.hover));
    strokeWeight(selected ? 3 : 1.5);
    rect(this.x, this.y, this.w, this.h, 16);
    drawingContext.shadowBlur = 0;
    pop();

    // aperçu animé : le héros « marche » (une force matchVelocity lui donne
    // une vitesse qui anime ses pas ; l'aperçu le dessine toujours au même
    // endroit, sa position ne sert pas)
    let preview = {
      zoom: 1.5,
      toScreen: (x, y, z = 0) => ({ x: cx, y: this.y + 130 - (z * 1.5) }),
    };
    let pace = createVector(Math.sin(frameCount * 0.02) > 0 ? 1.2 : -1.2, 0);
    this.hero.applyForce(this.hero.matchVelocity(pace));
    this.hero.update();
    this.hero.show(preview);
    this.hero.showLight(preview);

    push();
    textAlign(CENTER, CENTER);
    textFont('Orbitron, Trebuchet MS, sans-serif');
    textStyle(BOLD);
    textSize(18);
    noStroke();
    fill(255);
    text(this.hero.heroName, cx, this.y + 160);
    textStyle(NORMAL);
    textSize(11);
    this.traits.forEach((line, i) => {
      fill(i === 0 ? color(r, g, b) : color(210, 200, 240));
      text(line, cx, this.y + 186 + (i * 17));
    });
    pop();
  }
}
