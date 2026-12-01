# HANDOFF — LUEUR

## 2026-12-01 — Version 1 jouable

**Contexte.** L'utilisateur voulait un jeu original, pas un TP amélioré. Idées déjà écartées :
- le chien de berger (`ma-version/10-LeBerger`), le voleur, « Incognito » ;
- le modèle de Strömbom (pas dans le cours).

Choix retenu : des ombres à steering behaviors dont un réseau de neurones choisit les poids, avec une évolution par algorithme génétique (TP 9). Le dossier `lueur/` est autonome, prêt à devenir un dépôt GitHub hébergé sur GitHub Pages.

**Fait :**
- Base reprise de `ma-version/common` : `vehicle.js`, `obstacle.js`, `controlPanel.js`/`.css` ; plus `libraries/p5.min.js`.
- Cerveau et évolution : `neuralNetwork.js` (perceptron en JS pur), `geneticAlgorithm.js` (élitisme, roulette sur fitness², croisement uniforme, mutation gaussienne), `brainStore.js` (localStorage, JSON).
- Entités, toutes des `Vehicle` :
  - `player.js`, `botPlayer.js`, `shade.js` ;
  - `crystal.js`, `rock.js` ;
  - `mote.js`, `flashWave.js`, `spark.js`, `floatingText.js`.
- `arena.js` : la simulation, avec `step()` séparé de l'affichage pour l'entraînement accéléré.
- Son et affichage : `soundEngine.js` (nappe, battement de cœur selon le danger, sons du jeu), `progressChart.js`.
- `sketch.js` : écrans titre, partie, évolution, fin de partie, entraînement ; obscurité ; HUD ; panneau ; touches D, T, M, Espace.
- Difficulté : 4 ombres à la vague 1, puis +1 par vague jusqu'à 10 ; vitesse de ×0,8 à ×1,3.
- Tests : `node --test tests/*.test.mjs`, 15 sur 15 (`Vehicle`, réseau de neurones, algorithme génétique).
- Headless, sans erreur JS :
  - tout est `Vehicle` ;
  - l'entraînement tourne à 60 FPS, génération 1 → 26 en 25 s, score moyen de 404 à 701, tactique « pursue » apparue seule ;
  - la sauvegarde fonctionne.
- Documents :
  - `SPECIFICATION.md` (règles + tableau de conformité), `AGENTS.md`, `CLAUDE.md` ;
  - `README.md` (questions seulement, à rédiger par l'étudiant) et `JOURNAL.md` (vide) ;
  - `docs/traces/` : 8 captures, dont des défauts corrigés.

**Pièges :**
- `Shade.config.maxSpeed` est recalculé à chaque création d'arène (selon la vague) à partir de `Arena.config.shadeSpeed`.
- En jeu, seules les ombres actives (`population.slice(0, activeShades())`) sont notées. Elles engendrent toute la population (`settings.shades`).
- Les comportements dessinent leur debug pendant `step()` : le fond doit donc être dessiné AVANT `step()`, ce qui est le cas.
- La police Orbitron vient de Google Fonts. Hors ligne, c'est Trebuchet MS.
- `node --test tests/` (un dossier) ne marche pas avec cette version de Node : utiliser le glob.

**Prochaines étapes possibles :**
- l'utilisateur teste et règle la difficulté ;
- pré-entraîner des cerveaux et les livrer (démo « génération 1 contre génération 50 ») ;
- mettre en ligne sur GitHub Pages ;
- enregistrer la vidéo.

## 2026-12-01 — Ajouts 1 + 3 + 4 (choisis par l'utilisateur)

**Fait :**
- **Espèces** : `species.js` (données), `swarmShade.js` (`SwarmShade extends Shade`, align + cohesion fixes), `colossus.js` (`Colossus extends Shade`, résiste au flash). Chacune a sa population et son algorithme génétique (`populations[clé]`, `gas[clé]`).
  - Composition des vagues : 4 rôdeuses en vague 1 (jusqu'à 6) ; essaim à partir de la vague 3 (3, 6, puis 9) ; colosses à partir de la vague 4 (1, puis 2).
  - `Shade` est devenu paramétrable : `speedFactor`, `flashResistance`, couleurs, `species`, `selected`.
- **Panneau « cerveau »** : `brainView.js`, un `<canvas>` HTML dans un panneau du DOM. Visible en debug ; il montre l'ombre la plus proche de la souris et se redessine une frame sur trois.
- **Générations livrées** : `pretrainedBrains.js` (`PRETRAINED.gen30` et `gen100`, capturés aux générations 31 et 102, environ 99 Ko). Choix des adversaires sur l'écran titre (touches 1 à 4) ou dans le panneau. Seuls les adversaires « mine » sont sauvegardés (`saveIfMine`).
- `BrainStore` passe au format **version 2** (par espèce). Les anciennes sauvegardes v1 sont ignorées : on repart de zéro.
- **Bug corrigé** : quand une espèce n'avait qu'une ombre notée, l'élitisme de 2 plantait la boucle p5. Corrigé dans `GeneticAlgorithm`, avec un test de non-régression (16/16).
- Headless, sans erreur :
  - 100 générations en 68 s à ×200 ;
  - score moyen des rôdeuses de 250 à 541 ;
  - les 3 espèces évoluent ;
  - les modes d'adversaires fonctionnent.
- Traces `docs/traces/v3-*` : 6 captures, dont l'étiquette coupée du panneau, corrigée ensuite.

**Pièges :**
- `mainGa()` = l'algorithme génétique des rôdeuses : c'est lui qui donne la génération affichée et le graphique.
- Les générations livrées ont été produites contre `BotPlayer` : si le comportement des ombres change, il faut les **ré-entraîner** : `node tools/train-headless.mjs` (il faut `npm i puppeteer-core` dans le dossier ; Chrome doit être installé).

## 2026-12-01 — Graphismes « vrai jeu » (validé par l'utilisateur)

**Fait :**
- `postFx.js` (`PostFx`, pas un `Vehicle`) : filtre WebGL. Le canvas 2D du jeu (`_renderer`) sert de texture.
  - Bloom : extraction des zones lumineuses et flou en 4 passes (H, V, H×2, V×2) sur deux `createGraphics(w/4, h/4, WEBGL)`.
  - Composition finale (aberration, vignettage, grain) dans un canvas WebGL posé par-dessus (`pointer-events: none`, `z-index: 1`).
- `tentacleSegment.js` (Vehicle, `arrive`) et `Shade.updateTentacles()` / `showTentacles()`. Ils ne sont mis à jour que si l'arène est « visuelle » : `Arena(roster, training, wave, visual = true)` ; l'entraînement passe `visual = false`.
- `ember.js` (`Ember extends Spark`) ; `Player.showFlame()` avec des couleurs pré-calculées (`flameLayers`).
- `Arena.showRockShadows()` : polygone d'ombre derrière chaque rocher (tangentes depuis la lumière), rempli d'un dégradé radial.
- Panneau : « Qualité graphique ». `checkQuality()` passe en basse sous 25 images/s pendant 120 frames, sauf en entraînement.
- Traces `docs/traces/v4-*` : après filtre, coup reçu, qualité basse, titre.

**Pièges :**
- La première version du bloom (une seule passe, 36 échantillons espacés) donnait un motif en pointillés, puis la version à 2 passes larges des rayures. La solution : des passes rapprochées (pas = 1 puis 2 pixels de la petite image).
- En headless (WebGL calculé par le processeur), les FPS sont d'environ 6 : ça ne dit rien d'un vrai PC. Il faut tester dans un vrai navigateur. Les tests headless doivent mettre `settings.autoQuality = false` s'ils veulent garder le filtre.
- La texture lue depuis le canvas 2D doit être retournée verticalement (`flipY = 1`). Celle lue depuis un canvas WebGL ne l'est pas (`glowFlipY = 0`, vérifié visuellement).

## 2026-12-01 — Vue inclinée 2.5D et interface de « vrai jeu »

L'utilisateur a demandé de choisir lui-même l'option la plus « wow » (cf. la mémoire « feedback-choose-best-wow »).

**Fait :**
- Nouvelles classes :
  - `viewCamera.js` (`ViewCamera extends Vehicle`) : arrive vers le héros, zoom, tremblement ; `toScreen`, `toWorld`, `beginGround` et `endGround` (transformation du sol : `scale(zoom, zoom × TILT)`) ;
  - `menuButton.js` (interface) et `logoParticle.js` (Vehicle, arrive et flee).
- Redessinés pour la vue inclinée, avec trois méthodes : `showGround()` dans le repère du sol, `show(view)` debout, `showLight` / `showEyes` après l'obscurité :
  - `player.js` : héros à lanterne, `Player.SIZE` = 1,35 ;
  - `shade.js` : fantôme debout, tentacules projetés, yeux ;
  - `colossus.js` (cornes), `crystal.js`, `rock.js` (monolithe pré-rendu) ;
  - `mote.js` (`wrap(field)`), `spark.js`, `floatingText.js`, `flashWave.js` (anneau au sol).
- `arena.js` :
  - monde `Arena.config.worldW` × `worldH` (fixé dans `setup` : environ 1,35 × la largeur et 1,8 × la hauteur de l'écran) ;
  - rendu `showGround` → `showSprites` (tri par y) → obscurité → `showLights` ;
  - l'événement « touché » contient l'espèce.
- `sketch.js` réécrit :
  - états title / play / pause / evolve / gameover / training ;
  - la simulation avance dans le repère du sol (le debug des comportements y est donc bien placé) ;
  - obscurité posée sur le sol ;
  - menus, HUD, annonce de vague, conseils, statistiques, succès (`lueur.achievements`) ;
  - laboratoire = `ControlPanel` caché (`setVisible` ajouté) ;
  - souris → monde par `view.toWorld`.
- `index.html` : `viewCamera.js` est chargé avant `rock.js` (qui utilise `ViewCamera.TILT`).
- Tests 16/16. Headless sans erreur : tout est `Vehicle`, y compris la caméra, les particules du logo et les morceaux de tentacules.
- Traces : `v5-*` (premier essai : trop sombre, note qui chevauche) et `v6-*` (corrigé).

**Pièges :**
- En headless, le logo met du temps à se former (6 images/s). Les tests simulent 240 images des particules.
- Pour viser à la souris, il faut toujours passer par `view.toWorld(mouseX, mouseY)`, jamais `mouseX` directement.
- Les cerveaux livrés (gen30 et gen100) ont été entraînés dans une arène de la taille de l'écran ; l'arène est maintenant plus grande. Les entrées sont normalisées, donc ils restent efficaces, mais on peut les ré-entraîner (`tools/train-headless.mjs`).

## 2026-12-01 — Lumière dynamique, animations et lieux (1 + 2 + 4 validés)

**Fait :**
- Nouveaux fichiers :
  - données : `biomes.js` (`BIOMES`, `biomeFor(wave)` ; changement toutes les 3 vagues) ;
  - `Vehicle` : `rift.js`, `smokePuff.js`, `crystalShard.js`.
- `rock.js` : style selon le lieu (`obsidian`, `tree`, `ice`, `obsidianRed`). Les couleurs des arbres ont été éclaircies après la trace v7-03.
- `shade.js` :
  - `showGround(light)` : ombre allongée à l'opposé de la lanterne ;
  - `show(view, generation, light, lightWorld)` : sortie de terre pendant `spawnFrames`, élan avant de bondir (`crouch`), dislocation quand elle est éblouie, liseré chaud vers la lanterne.
- `arena.js` :
  - `this.biome` ;
  - une faille par ombre (si `visual`) ;
  - 10 éclats par cristal ;
  - 8 fumées par ombre éblouie ;
  - `showSprites` passe la lanterne aux sprites ;
  - `showLights` appelle `showGround()` de tous les effets au sol.
- `sketch.js` :
  - `drawDarkness(arena, alpha)` peint `darkLayer` (`createGraphics`) puis perce des trous en `destination-out` dans le repère du sol (`lightHole`) ;
  - `game.flashLight` pour l'éclair ;
  - un sol par lieu (`floorFor`, construit à la première visite) ;
  - `Mote.tint` ;
  - nom du lieu dans la bannière.
- Tests 16/16. Headless sans erreur ; tout est `Vehicle`.
- Traces `v7-*`.

**Pièges :**
- `darkLayer` doit être redimensionné dans `windowResized` (c'est fait).
- Le flou du filtre (`PostFx`) lit le canvas APRÈS l'obscurité : les trous de lumière profitent donc aussi du halo.

## 2026-12-01 — Plus amusant : pouvoirs, leurres, Reine, musique

L'utilisateur voulait plus d'amusement et d'effet wow, dans les règles. J'ai choisi moi-même (cf. la mémoire « feedback-choose-best-wow »).

**Fait :**
- Nouveaux fichiers :
  - données : `upgrades.js` ;
  - interface : `upgradeCard.js` ;
  - `Vehicle` : `decoy.js`, `queenShade.js` (`QueenShade extends Shade`, `brain = null`).
- `shade.js` :
  - cible = `arena.targetFor(this)` (joueur ou leurre) dans `sense` et `applyBehaviors` ;
  - escorte `followLeader(queen)` pour les rôdeuses ;
  - `knockback` (onde de choc) ;
  - `eyeColor`.
- `player.js` : `flashRadius()`, `cooldown()`, `flashMult`, `cooldownMult`, `speedMult`, `magnet`, `shield`, `decoys`, `nova`, anneau du bouclier. Aimant dans `crystal.js` ; `maxForce` remis à zéro à chaque frame.
- `arena.js` :
  - paramètre `boss` : la Reine apparaît en haut ;
  - `decoys`, `targetFor`, `dropDecoy` ;
  - bouclier dans `checkHits` ;
  - flash sur la Reine (`hitByFlash`, événements `queenHit` et `queenDown`) ;
  - `isOver` vrai si la Reine est vaincue ;
  - `tacticSummary` ignore la Reine.
- `sketch.js` :
  - nouvel état `upgrade`, après `evolve` (`showUpgrades`, `pickUpgrade`, `applyUpgrades` au début de chaque vague) ;
  - `isBossWave` (toutes les 5 vagues) ;
  - HUD : barre de vie de la Reine, leurres, bouclier ;
  - touche E et clic droit (menu contextuel du canvas désactivé) ;
  - succès « regicide » ;
  - `sound.setMusic(intensité, boss)`.
- `soundEngine.js` : séquenceur (`updateMusic`, `playStep`, `note`, `kick`), `roar`, `shieldHit`, `decoy`.
- Headless sans erreur :
  - 3 cartes proposées, les pouvoirs s'appliquent ;
  - le leurre attire 3 ombres ;
  - le bouclier absorbe un coup ;
  - la Reine est vaincue en 5 flashs (vague terminée, +1000).

  Tests 16/16. Traces `v8-*`.

**Pièges :**
- `sound.victory` et `noiseBurst` n'existent PAS dans ce `SoundEngine` (ils venaient de 10-LeBerger). Une erreur dans `draw()` arrête la boucle p5 : il faut toujours tester les fins de vague.
- `BrainView` ignore les ombres sans cerveau (la Reine).

## 2026-12-01 — Retour de l'utilisateur : vide noir au bord, « où est la Reine ? »

- **Vide noir** : la caméra suivait le héros jusqu'au bord et montrait le vide au-delà du monde.
  - Correction : `ViewCamera.keepInside(x, y, field)` ramène le point visé pour que l'écran reste dans l'arène (l'arène est centrée si elle est plus petite que l'écran).
  - `applyBehaviors(target, field)` et `jumpTo(x, y, field)` prennent maintenant l'arène. La caméra reste un `Vehicle` qui suit avec `arrive`.
- **La Reine** :
  - elle n'apparaît qu'aux vagues 5, 10, 15… ;
  - le HUD annonce « 👑 La Reine des ombres : vague N » ;
  - le Laboratoire a un curseur « Vague de départ » (`settings.startWave`) ;
  - elle surgit d'une faille DEVANT le joueur (`player.y - 330`), et non plus hors écran.
- Traces : `v9-01` (capture de l'utilisateur), `v9-02`, `v9-03`. Tests 16/16.

## 2026-12-01 — Choix du héros, du monde et de la caméra

**Fait :**
- Nouveaux fichiers :
  - `scout.js` (`Scout extends Player`, Vive) ;
  - `guardian.js` (`Guardian extends Player`, Braise) ;
  - `heroCard.js` (interface, aperçu animé par `matchVelocity` + `update`).
- `player.js` : `heroName`, `heroSpeed`, `heroFlash`, `heroCooldown`, `heroShield`, `size` (au lieu de `Player.SIZE`), `glow`, crochet `showCostume()`. `applyUpgrades` multiplie les caractéristiques du héros par les pouvoirs choisis.
- `viewCamera.js` : `ViewCamera.tilt` est modifiable (il remplace `TILT`) ; `baseZoom`.
- `arena.js` : `Arena.makeHero` (fabrique du héros), `Arena.config.world` ('journey' ou la clé d'un lieu).
- `ember.js` : les braises prennent la couleur de la flamme du héros.
- `sketch.js` :
  - `HEROES`, `CAMERAS`, `WORLDS` ; état `select` (`drawSelect`, `showSelect`, `rebuildDemo`, `cycleChoice`, `chooseHero`, `applyChoices`) ;
  - préférences `lueur.prefs` ;
  - le menu titre devient JOUER / ENTRAÎNER / LABORATOIRE (les adversaires sont choisis sur l'écran de préparation) ;
  - bannière « nouveau lieu » calculée avec `game.lastPlace`.
- Headless sans erreur : Braise est un `Guardian` (bouclier 1, flash 230), Vive est un `Scout` (vitesse ×1,22) ; la caméra et le monde s'appliquent. Tests 16/16. Traces `v10-*`.

**Piège :** les sprites des rochers sont pré-rendus avec l'inclinaison du moment ; `rebuildDemo()` les recrée quand on change de caméra (et chaque vague crée une nouvelle arène).

## 2026-12-01 — Kill-cam

**Fait :**
- `sketch.js` : état `killcam`. Au coup fatal, `startKillcam(shade)` démarre la séquence :
  - ralenti de 0,9 s, puis le temps se fige ;
  - la caméra vise `killcamFocus()` (milieu du héros et du tueur), avec un zoom de ×1,9 ;
  - `drawKillcam()` et `drawKillerCard()` affichent la fiche du tueur ;
  - la lanterne s'éteint en 1,2 à 3,6 s ;
  - après 5,2 s (ou un clic, ou Espace), `finishKillcam()` appelle `endWave()`.
- `postFx.js` : uniform `desat`. `player.js` : `dim`. `arena.js` : l'événement « touché » transmet l'ombre (`shade`).
- Défaut corrigé : le texte de la fiche se dédoublait (aberration de `game.hurt`), elle est limitée à 0,12 pendant la kill-cam.
- Tests 16/16, headless sans erreur. Traces `v11-*`.

**Piège (outils) :** ne jamais mettre de texte Markdown avec des accents graves dans une commande bash entre guillemets doubles (substitution de commande). Écrire un script dans un fichier, puis `node` dessus.

## 2026-12-01 — Vue troisième personne (caméra derrière le héros)

**Fait :**
- `viewCamera.js` réécrit :
  - `rotating`, `angle` (suit le cap du héros à 3,5 % par frame), `anchorY` (héros à 68 % de la hauteur), `rot()` ;
  - `toScreen` et `toWorld` avec rotation (aller-retour vérifié) ;
  - `applyGroundTransform(ctx)` (utilisé pour l'obscurité) ; `beginGround` avec rotation ;
  - pas de `keepInside` en troisième personne.
- `arena.js` : tri des sprites selon la position y À L'ÉCRAN.
- `shade.js` (yeux) et `player.js` (côté du regard) : tiennent compte de `view.rot()` (l'aperçu de `HeroCard` n'en a pas : test `typeof`).
- `sketch.js` :
  - caméra `chase` dans `CAMERAS` ; `applyChoices` règle `rotating` et `anchorY` ;
  - `drawRadar()` ;
  - sol sombre aux couleurs du lieu au-delà de l'arène.
- Tests 16/16, headless sans erreur. Traces `v12-*`.

## 2026-12-01 — Vue troisième personne RETIRÉE (demande de l'utilisateur)

- L'utilisateur a essayé la vue troisième personne (caméra qui pivote derrière le héros) : « ça fonctionne pas comme je voulais, on l'enlève ».
- Retiré :
  - la rotation de `ViewCamera` (`rotating`, `angle`, `anchorY`, `rot()`) ;
  - la caméra `chase` ;
  - `drawRadar()` ;
  - le tri de profondeur par position à l'écran (retour au tri par y du monde) ;
  - les ajustements `view.rot()` dans `shade.js` et `player.js`.
- `applyChoices()` remet les choix inconnus par défaut : une ancienne préférence `camera: 'chase'` donne la caméra classique (vérifié en headless).
- Conservé : `applyGroundTransform(ctx)` (sans rotation) et le sol sombre au-delà de l'arène.
- Les traces `v12-*` restent dans `docs/traces/` : c'est une piste essayée puis abandonnée, utile pour le README.
- Tests 16/16.

## 2026-12-01 — Interface adaptée à la taille de l'écran

**Problème signalé :** sur l'écran de l'utilisateur (Windows à 125-150 %), il fallait mettre le navigateur à 70 % pour voir le menu en entier. Les boutons du bas étaient coupés (trace `v13-01`).

**Cause :** l'interface était placée en pixels fixes pour un écran d'environ 1280 × 800.

**Correction :**
- `sketch.js` : `updateUiScale()` calcule `uiScale` = min(largeur / 1280, hauteur / 820), borné entre 0,45 et 1,5 ; `uiW` et `uiH` sont la taille de l'espace virtuel.
- Les fonctions d'interface utilisent `uiW`/`uiH` : `drawTitle`, `drawSelect`, `drawHud`, `drawPause`, `drawUpgrades`, `drawEvolve`, `drawGameOver`, `drawTraining`, `drawKillcam`, `drawKillerCard`, `drawToast`, `drawHurt`, `drawLowLife`, `drawDebugOverlay`, `letterbox`, `buildLogo`.
- Elles sont dessinées entre `push(); scale(uiScale);` et `pop();` dans `draw()`.
- Clics et survols convertis : `mouseX / uiScale`. C'est aussi le cas dans `MenuButton`, `UpgradeCard` et `HeroCard`.
- `screenZoom()` adapte le zoom du monde ; `applyChoices()` est rappelée dans `windowResized()`.

**Vérifié en headless :**
- petit écran (920 × 600, DPR 1,5) : `uiScale` = 0,72, menu entier, clics corrects ;
- grand écran (1920 × 1000) : `uiScale` = 1,22.

Tests 16/16. Traces `v13-*`.

**Piège :** tout nouvel élément d'interface doit utiliser `uiW`/`uiH` (et non `width`/`height`) et être dessiné dans le bloc mis à l'échelle. Les positions venant de `view.toScreen()` doivent être divisées par `uiScale`.

## 2026-12-01 — Reine des ombres plus puissante

**Demande :** « elle fait rien de plus », il faut qu'elle soit plus puissante.

**Fait :**
- `queenShade.js` réécrit :
  - visée (`aim` = position future du joueur) pendant l'élan, puis charge en `seek` vers ce point ;
  - `endCharge` demande une onde (`wantsWave`) ;
  - `summonTimer` demande des larves (`wantsSummon`) ;
  - rage à 2 points de vie (`enraged`, `justEnraged`, `chargesLeft` = charges enchaînées) ;
  - `showAim()` (ligne rouge dessinée avec les lumières).
- Nouveaux fichiers : `minionShade.js` (`MinionShade extends Shade`, `brain = null`, vie de 10 s, `dead`) et `darkWave.js` (`DarkWave`, anneau, `hit` une seule fois).
- `arena.js` :
  - `damagePlayer(source)` : point d'entrée unique des coups, bouclier compris ;
  - `updateQueen()` (larves, ondes, annonce de la rage) ;
  - `checkDarkWaves()`, `removeGoneMinions()` ;
  - le flash détruit les larves ;
  - `tacticSummary` ne garde que les ombres qui ont un cerveau.
- `sketch.js` : événements `queenEnrage`, `summon` et `darkWave` (son, tremblement, annonces) ; fiche de la kill-cam pour les larves et pour la phase de la Reine.
- Headless :
  - cycle complet traque → élan → charge → récupération ;
  - 3 larves, onde créée ;
  - un héros immobile perd 4 vies en 2 cycles ;
  - rage à 2 points de vie ; le flash détruit une larve ; tout est `Vehicle`.

  Tests 16/16. Traces `v14-*`.

## 2026-12-01 — Trois caméras vraiment différentes

- **Retour de l'utilisateur :** « les 3 vues me semblent les mêmes ». Les écarts d'inclinaison et de zoom étaient trop faibles.
- **Nouveaux réglages :**
  - classique : 0,62 / 1 ;
  - cinématique : 0,4 / 1,55, avec des bandes noires de cinéma en jeu (`letterbox` dans `draw()`, état `play`) ;
  - vue de dessus : 1 / 0,62.
- Vérifié en headless sur la même scène, sans erreur. Traces `v15-*`.

## 2026-12-01 — Héros et adversaires vraiment différents

**Demande :** « les différents joueurs ? et les adversaires, sois sûr qu'ils sont vraiment différents ».

**Mesures avant correction** (scripts headless, joueur simulé « humain ») :
- héros : environ 4,8 / 5 / 5,8 coups par minute ; ils se jouaient presque pareil ;
- adversaires : les ombres entraînées contre l'ancien `BotPlayer` (esquive parfaite) avaient appris à rester à distance.

**Fait :**
- `botPlayer.js` : joue comme un humain (cristaux d'abord, esquive tardive, flash imparfait).
- `shade.js` : nouvelle note (contact + encerclement, cf. SPECIFICATION) ; ré-entraînement, `pretrainedBrains.js` régénéré.
- `OPPONENTS` (sketch.js) : `speed` et `count` par niveau ; `Arena.config.opponentSpeed`.
- Pouvoirs uniques :
  - `player.js` : `ability`, `abilityName`, Écho (`echoTimer`, `onFlash(this, 0.7)`), `useAbility()`, `abilityReadiness()` ;
  - `scout.js` : Bond (`dashFrames`, `dashCooldown` = 180, invulnérable 12 frames) ;
  - `guardian.js` + nouveau `brazier.js` (`Brazier extends Vehicle`, fixe, r = 105, 4 s) ;
  - `arena.js` : `playerFlashed(player, scale)`, `braziers()`, traînée de `Spark` pendant le bond ;
  - `flashWave.js` : paramètre `scale` ; `shade.js` : `flee` des brasiers ;
  - `sketch.js` : touche Maj, jauge du pouvoir dans le HUD, trou de lumière du brasier, cartes des héros.
- `BotPlayer` n'a pas de pouvoir (`ability = 'none'`).

**Mesures après** (vague 4, adversaires Aguerries, 8 parties de 40 s, coups par minute ; bruit important) :

| Héros | sans pouvoir | avec pouvoir |
|---|---|---|
| Lueur | 6,9 | 4,9 |
| Vive | 9,2 | 1,9 (le bot bondit dès qu'une ombre est collée ; un humain sera moins rapide) |
| Braise | 8,1 | 5,1 |

- Brasier : une ombre posée à 40 px s'en éloigne à 84 px en 1 s. Bond : 158 px en 12 frames contre 62 sans.
- Adversaires (vague 4) : Débutantes 3,9 < Aguerries 4,65 < Cauchemar 7,05 coups par minute. À la vague 2, les écarts sont dans le bruit.
- Tests 16/16, headless sans erreur. Traces `v16-power-*`.

**Piège :** `flash()` lance l'écho avec `onFlash(this, 0.7)` ; un pouvoir qui ne doit pas se répéter doit tester `scale === 1` (le brasier le fait).

## 2026-12-01 — Vérification du mode debug (capture de l'utilisateur)

- Le mode debug est conforme : barres des comportements pondérés, rayons, limites de l'arène (lignes rouges = `boundaries`), FPS, graphique, panneau « cerveau ».
- Deux défauts d'affichage corrigés :
  - `progressChart.js` : la légende (meilleure / moyenne) chevauchait le titre « Évolution des rôdeuses ». Elle est maintenant mesurée et passe sous le titre si la place manque.
  - `viewCamera.js` : marges `padTop` / `padBottom` dans `keepInside` (réglées dans `applyChoices`). Au bord nord de l'arène, le héros, dessiné debout, sortait de l'écran ou passait sous les bandes noires de la vue cinéma.
- Vérifié en headless (1920 × 900, cinéma, héros collé au bord nord) : héros entier, sans erreur. Tests 16/16. Trace `v17-debug-cinema-bord.png`.

## 2026-12-01 — README écrit

- `README.md` écrit à partir du texte validé par l'utilisateur, avec deux précisions acceptées : « la part de pursue augmente » (sans chiffre, mesure antérieure au réentraînement) et les contrôles Maj (Vive) / E (si le pouvoir est choisi).
- Sans espaces réservés, à la demande de l'utilisateur : les liens GitHub Pages et YouTube seront ajoutés après la mise en ligne.
- `AGENTS.md` règle 7 : README court, validé par l'étudiant avant écriture.

## 2026-12-01 — Vidéo d'une minute + bug du logo

- **Bug trouvé en filmant** : `buildLogo()` utilisait `g.uiW` / `g.uiH` au lieu de `g.width` / `g.height`. C'était un effet du remplacement width → uiW lors de l'adaptation de l'interface : le logo en particules ne s'affichait plus du tout sur l'écran titre. Corrigé (428 particules). Aucune autre occurrence de `.uiW` / `.uiH` sur un objet.
- **Vidéo** : `../lueur-video-1min.mp4`, hors du dépôt (45 Mo, 1280 × 720, 30 images/s, 60 s, sans son).
  - Filmée image par image en headless : `millis()` est remplacé par une horloge simulée, deux étapes de simulation par image, la souris est pilotée par script, et les légendes sont en HTML ajouté par-dessus la page (pas dans le jeu).
  - Scènes : titre → préparation (3 héros) → jeu (vague 3, Aguerries) → debug + cerveau → entraînement accéléré → Cauchemar (Braise, caméra cinéma, cœur des ténèbres) → la Reine (Vive) → kill-cam → carte de fin avec le lien GitHub Pages.
  - Le script est dans le dossier temporaire de la session (`pup/record-trailer.mjs`). Il n'est pas dans le dépôt.
- Tests 16/16.
