// Régénère les générations livrées (pretrainedBrains.js) en lançant
// l'entraînement accéléré du jeu dans Chrome sans fenêtre.
// Prérequis : Google Chrome installé, puis dans ce dossier : npm i puppeteer-core
// Lancer depuis le dossier lueur : node tools/train-headless.mjs
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 850 });
await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
await page.evaluate(() => localStorage.clear());
await page.reload();
await sleep(1500);
await page.evaluate(() => { settings.trainSpeed = 200; toggleTraining(); });

const snapshots = {};
const capture = () => page.evaluate(() => store.serialize(populations, gas));

while (snapshots.gen100 === undefined) {
  await sleep(2000);
  const generation = await page.evaluate(() => mainGa().generation);
  process.stdout.write(`\rgénération ${generation}   `);

  if (snapshots.gen30 === undefined && generation >= 31) {
    snapshots.gen30 = await capture();
  }

  if (generation >= 101) {
    snapshots.gen100 = await capture();
  }
}

await browser.close();

// arrondi des poids (fichier plus léger)
Object.values(snapshots).forEach((data) => {
  Object.values(data.species).forEach((sp) => {
    sp.brains.forEach((b) => {
      b.genes = b.genes.map((g) => Math.round(g * 10000) / 10000);
    });
    sp.history = sp.history.map((h) => ({ best: Math.round(h.best), mean: Math.round(h.mean) }));
  });
});

const header = '// Générations d\'ombres livrées avec le jeu (données, pas de classe).\n'
  + '// Produites par l\'entraînement accéléré du jeu lui-même (touche T, contre le\n'
  + '// joueur automatique BotPlayer) : tools/train-headless.mjs.\n'
  + '// Format : celui de BrainStore.serialize (version 2).\n';
writeFileSync(path.join(root, 'pretrainedBrains.js'), `${header}const PRETRAINED = {\n  gen30: ${JSON.stringify(snapshots.gen30)},\n  gen100: ${JSON.stringify(snapshots.gen100)},\n};\n`);
process.stdout.write('\npretrainedBrains.js réécrit.\n');
