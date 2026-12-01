// Post-traitement « cinéma » en WebGL, appliqué à toute l'image du jeu,
// comme dans un moteur de jeu :
//  1. bloom : on extrait les zones très lumineuses dans une petite image
//     (1/4 de la taille), on la floute en quatre passes rapprochées
//     (horizontale, verticale, puis encore une fois plus large), puis on
//     l'ajoute à l'image : lueur, cristaux et yeux « débordent » en halo ;
//  2. aberration chromatique : rouge et bleu se décalent (fort quand on est
//     touché) ;
//  3. vignettage et grain de film.
// Le jeu est dessiné normalement sur le canvas 2D de p5 ; ce canvas sert de
// TEXTURE aux shaders ; le résultat s'affiche dans un canvas WebGL posé
// par-dessus (il laisse passer les clics). Ce n'est pas un objet du jeu
// mais un effet de rendu : ce n'est donc pas un Vehicle.
class PostFx {
  static VERT = `
    attribute vec3 aPosition;
    attribute vec2 aTexCoord;
    varying vec2 vTexCoord;
    void main() {
      vTexCoord = aTexCoord;
      vec4 position = vec4(aPosition, 1.0);
      position.xy = position.xy * 2.0 - 1.0;
      gl_Position = position;
    }`;

  // Flou gaussien à 9 échantillons dans une direction (step), avec, au
  // besoin, extraction des zones lumineuses (threshold > 0)
  static BLUR = `
    precision mediump float;
    varying vec2 vTexCoord;
    uniform sampler2D tex;
    uniform vec2 step;
    uniform float flipY;
    uniform float threshold;

    vec3 sample(vec2 uv) {
      vec3 c = texture2D(tex, uv).rgb;

      if (threshold > 0.0) {
        float l = max(c.r, max(c.g, c.b));
        c *= smoothstep(threshold, 1.0, l);
      }

      return c;
    }

    void main() {
      vec2 uv = vTexCoord;

      if (flipY > 0.5) {
        uv.y = 1.0 - uv.y;
      }

      vec3 s = sample(uv) * 0.227027;
      s += (sample(uv + step * 1.0) + sample(uv - step * 1.0)) * 0.1945946;
      s += (sample(uv + step * 2.0) + sample(uv - step * 2.0)) * 0.1216216;
      s += (sample(uv + step * 3.0) + sample(uv - step * 3.0)) * 0.054054;
      s += (sample(uv + step * 4.0) + sample(uv - step * 4.0)) * 0.016216;
      gl_FragColor = vec4(s, 1.0);
    }`;

  // Image finale : jeu (avec aberration) + halo + vignettage + grain
  static COMPOSE = `
    precision mediump float;
    varying vec2 vTexCoord;
    uniform sampler2D tex;
    uniform sampler2D glowTex;
    uniform float glowFlipY;
    uniform float time;
    uniform float aberration;
    uniform float bloom;
    uniform float desat;

    void main() {
      vec2 uv = vec2(vTexCoord.x, 1.0 - vTexCoord.y);
      vec2 dir = uv - 0.5;

      float shift = 0.001 + (aberration * 0.012);
      vec3 col;
      col.r = texture2D(tex, uv + dir * shift).r;
      col.g = texture2D(tex, uv).g;
      col.b = texture2D(tex, uv - dir * shift).b;

      vec2 glowUv = vTexCoord;

      if (glowFlipY > 0.5) {
        glowUv.y = 1.0 - glowUv.y;
      }

      col += texture2D(glowTex, glowUv).rgb * bloom;

      float v = smoothstep(0.95, 0.35, length(dir));
      col *= mix(0.7, 1.0, v);

      // désaturation (kill-cam) : les couleurs pâlissent
      float grey = dot(col, vec3(0.3, 0.59, 0.11));
      col = mix(col, vec3(grey) * vec3(0.95, 0.95, 1.05), desat);

      float n = fract(sin(dot(uv * 500.0 + time, vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * 0.025;

      gl_FragColor = vec4(col, 1.0);
    }`;

  constructor() {
    this.enabled = true;
    this.bloom = 1.4;
    // orientation de la texture issue d'un canvas WebGL (cf. build)
    this.glowFlipY = 0;
    this.build();
  }

  build() {
    let w = Math.max(1, Math.floor(width / 4));
    let h = Math.max(1, Math.floor(height / 4));

    // petites images pour le halo (cachées)
    this.blurA = createGraphics(w, h, WEBGL);
    this.blurB = createGraphics(w, h, WEBGL);
    [this.blurA, this.blurB].forEach((g) => {
      g.pixelDensity(1);
      g.noStroke();
    });
    this.blurShaderA = this.blurA.createShader(PostFx.VERT, PostFx.BLUR);
    this.blurShaderB = this.blurB.createShader(PostFx.VERT, PostFx.BLUR);

    // image finale, posée sur le canvas du jeu, transparente aux clics
    this.layer = createGraphics(width, height, WEBGL);
    this.layer.pixelDensity(1);
    this.layer.noStroke();
    this.composeShader = this.layer.createShader(PostFx.VERT, PostFx.COMPOSE);
    let elt = this.layer.elt;
    elt.style.position = 'fixed';
    elt.style.left = '0';
    elt.style.top = '0';
    elt.style.width = `${width}px`;
    elt.style.height = `${height}px`;
    elt.style.pointerEvents = 'none';
    elt.style.zIndex = '1';
    this.layer.show();
    this.applyVisibility();
  }

  // À appeler après resizeCanvas()
  resize() {
    [this.blurA, this.blurB, this.layer].forEach((g) => g.remove());
    this.build();
  }

  setEnabled(enabled) {
    if (enabled !== this.enabled) {
      this.enabled = enabled;
      this.applyVisibility();
    }
  }

  applyVisibility() {
    this.layer.elt.style.display = this.enabled ? 'block' : 'none';
  }

  // Une passe de flou : dessine dans target en lisant source
  pass(target, blurShader, source, step, flipY, threshold) {
    target.shader(blurShader);
    blurShader.setUniform('tex', source);
    blurShader.setUniform('step', step);
    blurShader.setUniform('flipY', flipY);
    blurShader.setUniform('threshold', threshold);
    target.rect(0, 0, target.width, target.height);
  }

  // hurt : 0 à 1 (aberration plus forte quand on vient d'être touché) ;
  // desat : 0 à 1 (couleurs pâlies pendant la kill-cam)
  render(hurt, desat = 0) {
    if (this.enabled === false) {
      return;
    }

    let w = this.blurA.width;
    let h = this.blurA.height;

    // 1a. zones lumineuses + flou horizontal (lit le canvas 2D du jeu ;
    //     pas d'un pixel de la petite image = 4 pixels de l'image du jeu)
    this.pass(this.blurA, this.blurShaderA, _renderer, [1 / w, 0], 1, 0.45);
    // 1b. flou vertical
    this.pass(this.blurB, this.blurShaderB, this.blurA, [0, 1 / h], this.glowFlipY, 0);
    // 1c-d. seconde paire de passes, plus large (halo plus doux et plus grand)
    this.pass(this.blurA, this.blurShaderA, this.blurB, [2 / w, 0], this.glowFlipY, 0);
    this.pass(this.blurB, this.blurShaderB, this.blurA, [0, 2 / h], this.glowFlipY, 0);

    // 2-3. image finale
    this.layer.shader(this.composeShader);
    this.composeShader.setUniform('tex', _renderer);
    this.composeShader.setUniform('glowTex', this.blurB);
    this.composeShader.setUniform('glowFlipY', this.glowFlipY);
    this.composeShader.setUniform('time', (millis() / 1000) % 100);
    this.composeShader.setUniform('aberration', hurt);
    this.composeShader.setUniform('bloom', this.bloom);
    this.composeShader.setUniform('desat', desat);
    this.layer.rect(0, 0, this.layer.width, this.layer.height);
  }
}
