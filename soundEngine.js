// Moteur sonore Web Audio : tout est SYNTHÉTISÉ (aucun fichier son).
// Pas un élément graphique, donc pas un Vehicle. Les entités ne connaissent
// pas le son : le sketch lit les événements de l'arène et joue les sons.
//
// Ambiance : nappe grave (deux oscillateurs désaccordés, filtre qui respire)
// + battement de cœur dont le rythme dépend de la distance de l'ombre la
// plus proche + MUSIQUE DYNAMIQUE (basse et arpège en la mineur dont le
// tempo et le volume suivent l'intensité du jeu ; plus dure face à la
// Reine). Les navigateurs exigent un clic avant de jouer : unlock().
class SoundEngine {
  constructor() {
    this.context = null;
    this.volume = 0.6;
    this.muted = false;
    this.nextBeat = 0;
    this.danger = 0;          // 0 (rien) à 1 (ombre au contact)
    this.droneOn = false;

    // musique : intensité 0 (silence) à 1 (combat intense)
    this.intensity = 0;
    this.boss = false;
    this.nextStep = 0;
    this.step = 0;
  }

  // Intensité de la musique (0 à 1) et mode « boss »
  setMusic(intensity, boss = false) {
    this.intensity += (intensity - this.intensity) * 0.02;
    this.boss = boss;
  }

  unlock() {
    if (this.context === null) {
      let AudioContextClass = window.AudioContext || window.webkitAudioContext;

      if (AudioContextClass === undefined) {
        return;
      }

      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.context.destination);
      this.compressor = this.context.createDynamicsCompressor();
      this.compressor.connect(this.master);
      this.noise = this.createNoiseBuffer(1);
      this.startDrone();
    }

    if (this.context.state !== 'running') {
      this.context.resume();
    }
  }

  ready() {
    return this.context !== null && this.context.state === 'running';
  }

  createNoiseBuffer(seconds) {
    let length = Math.floor(this.context.sampleRate * seconds);
    let buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    let data = buffer.getChannelData(0);

    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2) - 1;
    }

    return buffer;
  }

  setVolume(volume) {
    this.volume = volume;
    this.applyMaster();
  }

  setMuted(muted) {
    this.muted = muted;
    this.applyMaster();
  }

  applyMaster() {
    if (this.context !== null) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.context.currentTime, 0.05);
    }
  }

  output(xRatio = 0.5, gain = 1) {
    let pan = this.context.createStereoPanner();
    pan.pan.value = constrain((xRatio * 2) - 1, -1, 1) * 0.7;
    let g = this.context.createGain();
    g.gain.value = gain;
    g.connect(pan);
    pan.connect(this.compressor);
    return g;
  }

  // Nappe sombre continue
  startDrone() {
    let now = this.context.currentTime;
    this.droneGain = this.context.createGain();
    this.droneGain.gain.value = 0;
    let filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 6;

    // le filtre « respire » lentement
    let lfo = this.context.createOscillator();
    lfo.frequency.value = 0.07;
    let lfoGain = this.context.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    [55, 55.6, 82.4].forEach((f) => {
      let osc = this.context.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.connect(filter);
      osc.start(now);
    });

    filter.connect(this.droneGain);
    this.droneGain.connect(this.compressor);
  }

  // Nappe audible pendant le jeu, plus discrète dans les menus
  setDrone(level) {
    if (this.context !== null) {
      this.droneGain.gain.setTargetAtTime(level, this.context.currentTime, 0.8);
    }
  }

  // À appeler à chaque frame : musique, et battement de cœur selon le danger
  update(danger) {
    this.danger = danger;

    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;
    this.updateMusic(now);

    if (danger < 0.15) {
      return;
    }

    if (now >= this.nextBeat) {
      this.heartbeat(now, danger);
      // de 1,1 s (loin) à 0,35 s (tout près) entre deux battements
      this.nextBeat = now + lerp(1.1, 0.35, danger);
    }
  }

  // Séquenceur : une double-croche à la fois, programmée juste avant son
  // heure. Tempo de 84 à 128 battements/min selon l'intensité.
  updateMusic(now) {
    if (this.intensity < 0.05) {
      this.nextStep = now + 0.1;
      return;
    }

    let bpm = lerp(84, 128, this.intensity) + (this.boss ? 12 : 0);
    let stepTime = 60 / bpm / 4;

    while (this.nextStep < now + 0.1) {
      this.playStep(Math.max(this.nextStep, now), this.step);
      this.nextStep = Math.max(this.nextStep, now) + stepTime;
      this.step = (this.step + 1) % 32;
    }
  }

  playStep(t, step) {
    let level = this.intensity;
    // la mineur (pentatonique) ; grille La - Fa - Do - Sol (mesures de 8 pas)
    let roots = this.boss ? [55, 51.9, 49, 46.2] : [55, 43.65, 65.4, 49];
    let root = roots[Math.floor(step / 8) % 4];
    let scale = [1, 1.189, 1.335, 1.498, 1.782, 2, 2.378, 2.67];

    // basse sur les temps
    if (step % 4 === 0) {
      this.note(t, root, 'triangle', 0.22 * level, 0.35);
    }

    // grosse caisse synthétique (plus présente en combat et face au boss)
    if (step % 8 === 0 || (this.boss && step % 4 === 2)) {
      this.kick(t, 0.35 * level);
    }

    // arpège en double-croches, audible quand l'intensité monte
    if (level > 0.3) {
      let pattern = [0, 2, 4, 5, 4, 2, 3, 1];
      let f = root * 4 * scale[pattern[step % 8]];
      this.note(t, f, this.boss ? 'sawtooth' : 'square', 0.035 * (level - 0.2), 0.12, 1800);
    }
  }

  note(t, freq, type, gain, duration, cutoff = 900) {
    let osc = this.context.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    let filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    let env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.output(0.5));
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  kick(t, gain) {
    let osc = this.context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    let env = this.context.createGain();
    env.gain.setValueAtTime(Math.max(0.0002, gain), t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(env);
    env.connect(this.output(0.5));
    osc.start(t);
    osc.stop(t + 0.2);
  }

  // Rugissement de la Reine : bruit grave filtré qui descend
  roar() {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;
    let source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    let filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 1.4);
    let env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.6, now + 0.1);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    source.connect(filter);
    filter.connect(env);
    env.connect(this.output(0.5));
    source.start(now);
    source.stop(now + 1.6);
    this.note(now, 41, 'sawtooth', 0.3, 1.4, 300);
  }

  // Bouclier qui absorbe un coup : tintement cristallin
  shieldHit(xRatio) {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;
    [1320, 1760, 2640].forEach((f, i) => this.note(now + (i * 0.04), f, 'sine', 0.15 * (0.5 + xRatio * 0.5), 0.5, 6000));
  }

  // Leurre lâché : petit glissando
  decoy(xRatio) {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;
    let osc = this.context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.25);
    let env = this.context.createGain();
    env.gain.setValueAtTime(0.2, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(env);
    env.connect(this.output(xRatio));
    osc.start(now);
    osc.stop(now + 0.35);
  }

  // « Boum-boum » grave
  heartbeat(t, danger) {
    [0, 0.16].forEach((delay, i) => {
      let s = t + delay;
      let osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 70 : 60, s);
      osc.frequency.exponentialRampToValueAtTime(38, s + 0.15);
      let env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, s);
      env.gain.exponentialRampToValueAtTime(0.25 + (0.45 * danger), s + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, s + 0.2);
      osc.connect(env);
      env.connect(this.output(0.5));
      osc.start(s);
      osc.stop(s + 0.25);
    });
  }

  // Cristal : note cristalline, de plus en plus aiguë avec la série
  crystal(xRatio, streak) {
    if (this.ready() === false) {
      return;
    }

    let scale = [659, 784, 880, 988, 1175, 1319, 1568];
    let f = scale[Math.min(streak, scale.length - 1)];
    let now = this.context.currentTime;

    [1, 2.01].forEach((ratio, i) => {
      let osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f * ratio;
      let env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.22 / (i + 1), now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(env);
      env.connect(this.output(xRatio));
      osc.start(now);
      osc.stop(now + 0.65);
    });
  }

  // Flash : souffle qui monte (bruit filtré balayé)
  flash(xRatio) {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;
    let source = this.context.createBufferSource();
    source.buffer = this.noise;
    let filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3;
    filter.frequency.setValueAtTime(400, now);
    filter.frequency.exponentialRampToValueAtTime(5000, now + 0.35);
    let env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.5, now + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    source.connect(filter);
    filter.connect(env);
    env.connect(this.output(xRatio));
    source.start(now);
    source.stop(now + 0.55);
  }

  // Coup reçu : choc grave saturé
  hit(xRatio) {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;
    let osc = this.context.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.4);
    let env = this.context.createGain();
    env.gain.setValueAtTime(0.5, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(env);
    env.connect(this.output(xRatio));
    osc.start(now);
    osc.stop(now + 0.5);
  }

  // Début de vague : gong grave
  waveStart() {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;

    [73, 110, 146.8].forEach((f, i) => {
      let osc = this.context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      let env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.3 / (i + 1), now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      osc.connect(env);
      env.connect(this.output(0.5));
      osc.start(now);
      osc.stop(now + 2.3);
    });
  }

  // Évolution : arpège mystérieux qui monte
  evolve() {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;

    [220, 261.6, 329.6, 415.3, 523.3, 659.3].forEach((f, i) => {
      let t = now + (i * 0.12);
      let osc = this.context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      let env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(env);
      env.connect(this.output(0.5));
      osc.start(t);
      osc.stop(t + 1);
    });
  }

  // Fin de partie : descente sombre
  gameOver() {
    if (this.ready() === false) {
      return;
    }

    let now = this.context.currentTime;
    let osc = this.context.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 2);
    let filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 800;
    let env = this.context.createGain();
    env.gain.setValueAtTime(0.3, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.output(0.5));
    osc.start(now);
    osc.stop(now + 2.3);
  }
}
