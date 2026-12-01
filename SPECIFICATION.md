# LUEUR — ils apprennent : spécification

Projet final du cours M2 IA « IA réactives » (steering behaviors de Craig Reynolds). C'est un jeu original qui **n'améliore aucun TP** : il combine les deux parties du cours, les **steering behaviors** (catalogue de Reynolds) et l'**algorithme génétique** du TP 9.

## Le jeu

- **Le joueur** est une lueur, guidée à la souris (`arrive`, donc avec de l'inertie). Il ramasse des cristaux. Son flash (clic ou Espace) éblouit les ombres proches, qui fuient. Le flash a un temps de recharge, et chaque cristal en recharge une partie.
- **Les ombres** se déplacent **uniquement par steering behaviors**. À chaque frame, leur cerveau, un petit réseau de neurones, choisit les **poids** de 6 comportements et leur vitesse :

  | Sortie du cerveau | Comportement du cours |
  |---|---|
  | 1 | `pursue` (vise la position future du joueur) |
  | 2 | `seek` (fonce sur le joueur) |
  | 3 | `arrive` vers le cristal le plus proche du joueur (embuscade) |
  | 4 | `separate` (s'écarter des autres ombres, ce qui permet d'encercler) |
  | 5 | `wander` (rôder) |
  | 6 | `flee` (garder ses distances, éviter le flash) |
  | 7 | vitesse (entre 55 % et 100 % du maximum) |

  `avoid` (les rochers) et `boundaries` sont toujours actifs : ils ont la priorité.
- **Les capteurs** (14 entrées) :
  - position et distance du joueur, vitesse du joueur ;
  - vitesse de l'ombre ;
  - alliée la plus proche et nombre d'alliées autour ;
  - cristal le plus proche du joueur ;
  - recharge du flash du joueur ;
  - un biais.
- **L'évolution** : à la fin d'une vague (40 s), chaque ombre est notée :
  - un point par frame selon sa proximité au joueur ;
  - +300 si elle le touche ;
  - −15 si elle est éblouie.

  La génération suivante garde les 2 meilleures (élitisme). Les autres sont des enfants de parents tirés à la roulette, avec croisement uniforme et mutation gaussienne.
- **La progression** : 4 ombres à la vague 1, puis une de plus par vague (jusqu'à 10). Leur vitesse augmente un peu à chaque vague. On gagne une vie pour une vague passée sans être touché.
- **La mémoire** : les cerveaux sont sauvegardés dans le navigateur (« elles se souviendront de vous »). On peut aussi les exporter et les importer en JSON.
- **Les espèces** (`species.js`). Chaque espèce a sa propre population de cerveaux et son propre algorithme génétique :
  - **Rôdeuses** (`Shade`) : présentes dès la vague 1.
  - **Essaim** (`SwarmShade extends Shade`) : petites, rapides, elles arrivent en groupe à partir de la vague 3. Elles gardent **toujours** leur vol groupé avec `align` et `cohesion` (n° 14 et 15 du catalogue du cours). C'est une règle fixe ; le cerveau dose le reste.
  - **Colosses** (`Colossus extends Shade`) : gros et lents, ils résistent au flash. Ils arrivent à partir de la vague 4.
- **Le panneau « cerveau »** (mode debug D). Il montre en direct le réseau de l'ombre la plus proche de la souris : 14 capteurs → 10 neurones → 7 sorties. On y voit les poids (bleu positif, rouge négatif) et les activations. C'est un `<canvas>` HTML dans un panneau du DOM, en dehors de l'arène du jeu.
- **Le choix des adversaires** (écran de préparation) :
  - **Vos ombres** : elles évoluent et sont sauvegardées.
  - **Débutantes** : génération 1, cerveaux au hasard ; ×0,75 en nombre, ×0,8 en vitesse.
  - **Aguerries** : génération 31 livrée avec le jeu ; force normale.
  - **Cauchemar** : génération 102 livrée ; ×1,3 en nombre, ×1,25 en vitesse.

  Les générations livrées (`pretrainedBrains.js`) viennent de l'entraînement accéléré. Elles évoluent pendant la partie sans toucher à votre sauvegarde. Les multiplicateurs (`Arena.config.opponentSpeed`, `count` dans `OPPONENTS`) ont été ajoutés après une mesure : les cerveaux seuls donnaient des écarts trop faibles pour être sentis.
- **Note de l'évolution (version actuelle)** : par frame, proximité (jusqu'à 500 px) + attaque (moins de 150 px) + contact (moins de 50 px) + **encerclement** (bonus si l'alliée la plus proche est loin quand l'ombre est près du joueur) ; +600 par coup porté ; −5 si éblouie. Une première note (proximité seulement) avait appris aux ombres à rester à distance.
- **L'entraînement accéléré (T)** : les ombres s'entraînent contre un joueur automatique (`BotPlayer`, lui aussi en steering : evade, seek, wander), sans limite d'images. Résultat mesuré : le score moyen passe de 404 à 701 en 25 générations, et la tactique « pursue » apparaît toute seule.

## Présentation « vrai jeu » (vue inclinée 2.5D)

- **Caméra inclinée**, comme dans Hades : le sol est vu en biais (`ViewCamera.TILT` = 0,62), les personnages sont dessinés debout et triés de l'arrière vers l'avant, et les monolithes cachent ce qui passe derrière eux. **La simulation ne change pas** : tout se déplace au sol en (x, y) avec les steering behaviors ; seule la projection à l'écran passe par la caméra.
- **La caméra est un `Vehicle`** (`ViewCamera`) : elle suit le héros avec `arrive`, en anticipant sa direction. Elle zoome légèrement quand le danger approche et tremble aux impacts. L'arène est plus grande que l'écran.
- **Le héros** : un petit esprit encapuchonné qui porte une lanterne. Il marche, se tourne et clignote quand il est touché. C'est la lanterne qui éclaire le monde, avec un trou de lumière dans l'obscurité, posé sur le sol.
- **Les ombres** : des fantômes debout qui flottent, avec des tentacules qui traînent derrière eux et des yeux qui clignent ; le colosse a des cornes. **Les cristaux** sont des gemmes qui tournent en flottant. **Les rochers** sont des monolithes d'obsidienne.
- **Le sol** : dalles de pierre, fissures lumineuses, cercle de runes au centre, bord lumineux.
- **L'interface** :
  - un logo « LUEUR » fait de particules (`LogoParticle`, des `Vehicle` qui rejoignent leur place avec `arrive` et fuient la souris avec `flee`) ;
  - des boutons (`MenuButton`, interface fixe) ;
  - un menu pause (Échap) ;
  - une annonce cinématique de chaque vague ;
  - un HUD : score qui défile, cœurs, jauge de flash, espèces présentes ;
  - des conseils pendant la vague 1 ;
  - un écran de fin avec statistiques et des succès sauvegardés.

  Le panneau de curseurs du cours est rangé dans le **« Laboratoire »** (touche L ou bouton du menu).

## Affichage adapté à tous les écrans

L'interface (menus, cartes, HUD, kill-cam) est dessinée dans un espace virtuel d'environ 1280 × 820, mis à l'échelle de la fenêtre (`uiScale`, entre 0,45 et 1,5). Elle tient donc à l'écran quel que soit le zoom du navigateur ou la mise à l'échelle de Windows. Les clics sont convertis dans cet espace. Le zoom du monde suit aussi la taille de l'écran (`screenZoom()`).

## Kill-cam

Au coup fatal, le temps ralentit (une étape de simulation sur 4 pendant 0,9 s), puis se fige. Ensuite :
- la caméra cadre le héros et l'ombre qui l'a eu ;
- les couleurs pâlissent (désaturation dans `PostFx`) et un projecteur éclaire le tueur ;
- une fiche affiche son espèce, sa génération et la **décision de son cerveau** à l'instant du coup (les poids des 6 comportements ; pour la Reine, l'état de sa machine à états) ;
- la lanterne s'éteint (`Player.dim`), puis l'écran de fin apparaît (clic pour passer).

Aucune position n'est rejouée ni modifiée à la main : la simulation est seulement ralentie puis arrêtée.

## Préparer l'expédition : héros, monde, caméra

Le bouton JOUER ouvre l'écran « Préparer l'expédition ». Les choix sont mémorisés dans le navigateur, et la démo de fond change aussitôt.

- **3 héros**, des **sous-classes de `Player`** (règle 3 du cours : objets spécialisés = sous-classes) :
  - **Lueur** (`Player`) : équilibrée ;
  - **Vive** (`Scout`) : vitesse +22 %, recharge rapide, flash -15 %, flamme turquoise, oreilles et écharpe ;
  - **Braise** (`Guardian`) : flash +35 %, bouclier à chaque vague, vitesse -14 %, flamme rouge, casque à cornes.

  Chaque héros a un **pouvoir unique** qui change la façon de jouer :
  - **Lueur — Écho** : le flash se répète tout seul 0,6 s plus tard, à 70 % de sa taille (il touche les ombres qui revenaient) ;
  - **Vive — Bond** (touche Maj) : ruée éclair (`seek` très fort, vitesse max ×2,8 pendant 0,2 s), invulnérable pendant le bond, recharge de 3 s ;
  - **Braise — Brasier** : chaque flash laisse un feu au sol pendant 4 s (`Brazier`, `Vehicle` fixe). Les ombres le fuient (`flee`, règle fixe comme `avoid`) et il éclaire l'obscurité.

  Chaque carte montre le héros animé : il marche grâce à une force `matchVelocity`, sans écriture directe de sa vitesse. Les pouvoirs choisis entre les vagues s'ajoutent aux caractéristiques du héros.
- **Monde** : le voyage (un lieu toutes les 3 vagues) ou un lieu fixe (`Arena.config.world`).
- **Caméra** (`ViewCamera.tilt`, `view.baseZoom`) :
  - **classique** : inclinaison 0,62, zoom 1 ;
  - **cinématique** : 0,4, zoom 1,55 (très penchée et proche), bandes noires de cinéma pendant la partie ;
  - **vue de dessus** : 1, zoom 0,62 (verticale et éloignée : presque toute l'arène).

  Seul l'affichage change : la simulation au sol est identique.

## Pouvoirs, leurres, Reine des ombres, musique

- **Pouvoirs** (`upgrades.js`, données ; cartes `UpgradeCard`, interface). Après chaque vague, le joueur choisit 1 carte parmi 3 :
  - flash élargi, recharge rapide, pas léger ;
  - cœur de cristal ;
  - **aimant** (les cristaux viennent au joueur avec `seek`) ;
  - bouclier de lumière (absorbe un coup par vague) ;
  - **leurre** ;
  - onde de choc (le flash repousse fort : `flee` renforcé).

  Pendant ce temps, les ombres évoluent contre ses nouveaux pouvoirs.
- **Leurre** (`Decoy`, un `Vehicle` : wander + boundaries, 6 s), touche E ou clic droit. Une ombre plus proche d'un leurre que du joueur le prend pour cible (`Arena.targetFor`) : pursue, seek et ses capteurs visent le leurre.
- **La Reine des ombres** (`QueenShade extends Shade`), toutes les 5 vagues. Elle surgit d'une faille devant le joueur. Sa sélection d'action est une **machine à états** écrite à la main :
  - **traque** : `arrive` ;
  - **élan** : elle s'arrête, tremble et vise la position future du joueur, montrée par une **ligne rouge au sol** ;
  - **charge** : `seek` du point visé, environ 2 fois plus vite ;
  - **récupération** : `wander`.

  Ses pouvoirs :
  - **Onde d'obscurité** (`DarkWave`, `Vehicle` fixe) : à la fin de chaque charge, un anneau noir s'étend sur le sol. S'il passe sur le joueur, celui-ci perd une vie.
  - **Invocation** : toutes les 6 s (4,5 s en rage), 3 **larves** (`MinionShade extends Shade` : `pursue` fixe, `separate`, `avoid`) sortent de failles. Un flash les détruit, et elles disparaissent seules au bout de 10 s.
  - **Rage** : à 2 points de vie, aura rouge, plus rapide, 2 charges d'affilée, 4 larves.
  - **Escorte** : les rôdeuses la suivent avec `followLeader` (n° 17 du catalogue du cours) et se dispersent quand elle est éblouie.

  5 points de vie, un par flash ; barre de vie dans le HUD. Vaincue : +1000 points, la vague se termine, succès « Régicide ». Elle et ses larves n'ont pas de cerveau : elles n'entrent pas dans l'algorithme génétique.
- **Musique dynamique** (`SoundEngine`) : basse, grosse caisse et arpège en la mineur, dont le tempo (84 à 128 battements par minute) et le volume suivent le danger ; plus dure pendant le boss. Plus le rugissement de la Reine, et les sons du bouclier et du leurre.

## Lumière dynamique, animations, lieux

- **Lumière dynamique** : l'obscurité est une image percée par chaque source de lumière :
  - la lanterne ;
  - chaque cristal ;
  - les ondes du flash.

  Au moment du flash, **toute l'arène s'illumine** un instant. Les ombres-ennemies projettent leur ombre au sol **à l'opposé de la lanterne**, et un liseré chaud éclaire leur côté tourné vers elle.
- **Animations** (des `Vehicle`) :
  - les ombres **sortent de failles** qui s'ouvrent dans le sol (`Rift`, fixe) ;
  - elles se **ramassent avant de bondir** quand elles sont tout près du joueur ;
  - éblouies, elles **se disloquent en fumée** (`SmokePuff`, wanderPerlin + seek) ;
  - les éclats d'un cristal ramassé sont **aspirés par la lanterne** (`CrystalShard`, seek vers le joueur).
- **Lieux** (`biomes.js`, données), qui changent toutes les 3 vagues :
  - **la crypte** (vagues 1 à 3, monolithes d'obsidienne) ;
  - **la forêt morte** (vagues 4 à 6, arbres morts) ;
  - **la caverne de glace** (vagues 7 à 9, cristaux de glace) ;
  - **le cœur des ténèbres** (à partir de la vague 10, obsidienne veinée de lave).

  Chaque lieu a son sol, ses obstacles, la teinte de son obscurité et de ses poussières, et son nom est annoncé dans la bannière de vague. Le gameplay ne change pas.

## Graphismes

Le gameplay et l'IA ne changent pas ; seul le rendu est enrichi.

- **Flamme vivante** : le joueur est une flamme qui vacille (bruit de Perlin) et s'étire à l'opposé de son mouvement. Il laisse échapper des braises (`Ember`, des `Vehicle`).
- **Tentacules de fumée** sur les ombres. Chaque morceau (`TentacleSegment`) suit le précédent avec `arrive`, comme les anneaux du serpent du cours. Leur nombre dépend de l'espèce (3, 2 ou 5).
- **Ombres portées** : chaque rocher projette une ombre à partir de la lumière du joueur (les deux tangentes au rocher). Les ombres-ennemies peuvent s'y cacher : on ne voit plus que leurs yeux.
- **Filtre cinéma** (`PostFx`, WebGL) :
  - bloom en 4 passes de flou sur une image réduite au quart ;
  - aberration chromatique, forte quand on est touché ;
  - vignettage et grain.

  Le filtre est coupé en mode debug. Réglage « Qualité graphique » (haute / basse), avec un passage automatique en basse si l'ordinateur tombe sous 25 images/s pendant 2 s.

## Conformité aux consignes du prof

| Consigne (version-prof/ARCHITECTURE.md, AGENTS.md, notes) | Dans Lueur |
|---|---|
| Une classe maximum par fichier, aucune dans `sketch.js` | ✅ une classe par fichier ; `species.js` et `pretrainedBrains.js` ne contiennent que des données |
| Tout élément graphique animé ou mobile est un `Vehicle` | ✅ `Player`, `BotPlayer`, `Shade`, `SwarmShade`, `Colossus`, `Crystal`, `Rock` (fixe, maxSpeed 0), `Mote`, `FlashWave`, `Spark`, `Ember` (braise), `FloatingText`, `TentacleSegment` (chaque morceau de tentacule suit le précédent avec `arrive`), `LogoParticle` (logo du titre), `ViewCamera` (la caméra suit le héros avec `arrive`), `Rift` (faille, fixe), `SmokePuff`, `CrystalShard` (aspiré avec `seek`), `Decoy` (leurre : wander), `Brazier` (feu de Braise, fixe), `QueenShade` (boss : machine à états), `MinionShade` (larve : pursue), `DarkWave` (onde, fixe) |
| Objets spécialisés = sous-classes | ✅ `SwarmShade`, `Colossus` et `QueenShade` étendent `Shade`, qui étend `Vehicle` ; `Scout`, `Guardian` et `BotPlayer` étendent `Player` ; `Rock` étend `Obstacle` ; `Ember` étend `Spark` |
| Ce qui n'est pas un `Vehicle` | Seulement ce qui n'est pas une entité affichée dans l'arène : `NeuralNetwork`, `GeneticAlgorithm`, `BrainStore`, `Arena` (conteneur de simulation), `ProgressChart` (graphique d'interface), `BrainView` et `ControlPanel` (panneaux HTML du DOM), `SoundEngine`, `PostFx` (filtre de rendu WebGL), `MenuButton`, `UpgradeCard` et `HeroCard` (interface) |
| Les comportements renvoient une force limitée à `maxForce` ; `applyBehaviors()` combine | ✅ somme pondérée (poids appris) + priorité (`avoid`, `boundaries`) |
| Pas d'écriture directe de `pos`/`vel` | ✅ seulement aux exceptions prévues : initialisation (vitesse de départ des étincelles, fumées, éclats), monde torique (`Mote.wrap`, comme `edges()`), téléportation explicite (caméra placée sur le héros au début d'une vague) |
| Mode debug | ✅ touche D : vecteur de chaque comportement pondéré, barres des poids du cerveau, rayons, FPS, graphique |
| Curseurs de réglage | ✅ ombres, durée, rochers, vitesses, flash, mutation, élitisme, vitesse d'entraînement, volume |
| Bonnes pratiques p5 | ✅ `push`/`pop`, distances au carré dans les boucles, rochers et fond pré-rendus, `p5.disableFriendlyErrors`, aucun `console.log`, références DOM gardées en mémoire |
| Steering behaviors ou réseaux de neurones | ✅ les deux, combinés |
| README écrit par l'étudiant | ⏳ trame de questions seulement (`README.md`) |
| Traces de versions intermédiaires ou ratées | ✅ `docs/traces/` |
| Jeu hébergé, vidéo d'une minute | ⏳ GitHub Pages (le dossier est autonome), vidéo à enregistrer |

## Lancer

Ouvrir `index.html` avec un serveur local (Live Server de VS Code, ou `npx serve .` dans ce dossier).

Tests : `node --test tests/*.test.mjs` (16 tests : `Vehicle`, réseau de neurones, algorithme génétique).

## Touches

| Touche | Action |
|---|---|
| Souris | Diriger la lueur |
| Clic / Espace | Flash ; démarrer ; continuer |
| 1 à 4 (écran titre) | Choisir les adversaires |
| D | Mode debug + panneau « cerveau » (approcher la souris d'une ombre) |
| T | Entraînement accéléré |
| M | Couper le son |
| Échap / P | Pause |
| L | Laboratoire (réglages du cours) |
| E / clic droit | Lâcher un leurre (si ce pouvoir a été choisi) |
| Maj | Bond (pouvoir de Vive) |
| 1 / 2 / 3 | Choisir une carte de pouvoir |
