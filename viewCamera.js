// Caméra du jeu, en vue INCLINÉE (2.5D, comme Hades ou Diablo) : le sol est
// vu en biais (écrasé verticalement par tilt), les personnages sont dessinés
// debout, et tout est trié de l'arrière vers l'avant (à l'écran).
//
// La caméra est elle-même un Vehicle : elle suit le héros avec arrive (elle
// accélère quand il s'éloigne et ralentit en douceur en arrivant), avec un
// peu d'avance dans la direction où il va. La simulation ne change pas :
// tout le monde se déplace au sol en (x, y) ; seule la projection à l'écran
// passe par la caméra.
class ViewCamera extends Vehicle {
  // 1 = vue de dessus ; plus petit = caméra plus penchée (choix du joueur)
  static tilt = 0.62;

  constructor(x, y) {
    super(x, y);
    this.r = 0;
    this.maxSpeed = 16;
    this.maxForce = 1.1;
    this.slowingDistance = 260;
    this.zoom = 1;
    this.targetZoom = 1;
    this.baseZoom = 1;      // zoom propre au mode de caméra choisi
    // marges en pixels d'écran : le haut garde la place d'un personnage
    // debout ; le bas et le haut celle des bandes noires (vue cinéma)
    this.padTop = 90;
    this.padBottom = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  // target : le joueur (Vehicle) suivi ; field : l'arène { x, y, w, h }
  applyBehaviors(target, field) {
    let lead = p5.Vector.mult(target.vel, 18);
    let aim = p5.Vector.add(target.pos, lead);
    this.applyForce(this.arrive(this.keepInside(aim.x, aim.y, field)));

    // zoom et tremblement (réglages de prise de vue, pas des déplacements)
    this.zoom += (this.targetZoom - this.zoom) * 0.04;
    this.shake *= 0.86;
    this.shakeX = (Math.random() - 0.5) * 2 * this.shake;
    this.shakeY = (Math.random() - 0.5) * 2 * this.shake;
  }

  // Point visé ramené de sorte que l'écran reste DANS l'arène : on ne voit
  // jamais le vide au-delà du bord (si l'arène est plus petite que l'écran
  // dans une direction, on la centre)
  keepInside(x, y, field) {
    let halfW = width / (2 * this.zoom);
    let scaleY = this.zoom * ViewCamera.tilt;
    let upper = ((height / 2) - this.padTop) / scaleY;      // du centre au haut utile
    let lower = ((height / 2) - this.padBottom) / scaleY;   // du centre au bas utile
    let cx = field.w <= halfW * 2 ? field.x + (field.w / 2) : constrain(x, field.x + halfW, field.x + field.w - halfW);
    let cy = field.h <= upper + lower ? field.y + (field.h / 2) : constrain(y, field.y + upper, field.y + field.h - lower);
    return createVector(cx, cy);
  }

  // Place la caméra directement sur un point (début de vague : téléportation
  // explicite), sans sortir de l'arène
  jumpTo(x, y, field) {
    let p = this.keepInside(x, y, field);
    this.pos.set(p.x, p.y);
    this.vel.set(0, 0);
  }

  // Monde (x, y au sol, z = hauteur) → écran
  toScreen(x, y, z = 0) {
    return {
      x: ((x - this.pos.x) * this.zoom) + (width / 2) + this.shakeX,
      y: ((y - this.pos.y) * ViewCamera.tilt * this.zoom) + (height / 2) + this.shakeY - (z * this.zoom),
    };
  }

  // Écran → point du sol (pour viser avec la souris)
  toWorld(sx, sy) {
    return createVector(
      ((sx - (width / 2) - this.shakeX) / this.zoom) + this.pos.x,
      ((sy - (height / 2) - this.shakeY) / (ViewCamera.tilt * this.zoom)) + this.pos.y,
    );
  }

  // Applique la transformation du SOL à un contexte de dessin 2D (canvas)
  applyGroundTransform(ctx) {
    ctx.translate((width / 2) + this.shakeX, (height / 2) + this.shakeY);
    ctx.scale(this.zoom, this.zoom * ViewCamera.tilt);
    ctx.translate(-this.pos.x, -this.pos.y);
  }

  // Tout ce qui est dessiné entre beginGround() et endGround() est dessiné
  // « sur le sol » en coordonnées du monde (sol, ombres portées, debug)
  beginGround() {
    push();
    translate((width / 2) + this.shakeX, (height / 2) + this.shakeY);
    scale(this.zoom, this.zoom * ViewCamera.tilt);
    translate(-this.pos.x, -this.pos.y);
  }

  endGround() {
    pop();
  }

  // La caméra ne se dessine pas
  show() {
  }
}
