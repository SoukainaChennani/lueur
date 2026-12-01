// Graphique de l'évolution : score (fitness) du meilleur cerveau et moyenne
// de la génération, génération après génération. Élément d'interface (un
// graphique de données dans un cadre fixe), pas une entité du jeu : ce n'est
// donc pas un Vehicle.
class ProgressChart {
  // history : [{ best, mean }] (cf. GeneticAlgorithm.history)
  show(history, x, y, w, h, title = 'Évolution des ombres') {
    push();
    noStroke();
    fill(10, 6, 25, 210);
    rect(x, y, w, h, 10);
    stroke(150, 110, 255, 80);
    noFill();
    rect(x, y, w, h, 10);

    noStroke();
    fill(200, 190, 255);
    textFont('Orbitron, Trebuchet MS, sans-serif');
    textSize(12);
    textAlign(LEFT, TOP);
    text(title, x + 12, y + 10);
    let titleEnd = x + 12 + textWidth(title);

    // légende : à droite du titre s'il reste la place, sinon dessous
    textSize(10);
    let legendW = textWidth('meilleure') + textWidth('moyenne') + 14;
    let legendX = x + w - 14 - legendW;
    let legendY = y + 12;

    if (legendX < titleEnd + 12) {
      legendX = x + 12;
      legendY = y + 28;
    }

    let left = x + 40;
    let right = x + w - 14;
    let top = legendY > y + 12 ? y + 46 : y + 34;
    let bottom = y + h - 26;

    if (history.length < 2) {
      fill(160, 150, 200);
      textAlign(CENTER, CENTER);
      text('Pas encore assez de générations', x + (w / 2), y + (h / 2));
      pop();
      return;
    }

    let maxValue = Math.max(1, ...history.map((point) => point.best));

    // axes et graduations
    stroke(255, 255, 255, 30);
    line(left, bottom, right, bottom);
    line(left, top, left, bottom);
    noStroke();
    fill(160, 150, 200);
    textSize(10);
    textAlign(RIGHT, CENTER);
    text(Math.round(maxValue), left - 6, top);
    text('0', left - 6, bottom);
    textAlign(CENTER, TOP);
    text(`générations (${history.length})`, (left + right) / 2, bottom + 6);

    this.drawSeries(history.map((point) => point.mean), maxValue, left, right, top, bottom, color(120, 200, 255));
    this.drawSeries(history.map((point) => point.best), maxValue, left, right, top, bottom, color(255, 90, 170));

    // légende
    textAlign(LEFT, TOP);
    textSize(10);
    fill(255, 90, 170);
    text('meilleure', legendX, legendY);
    fill(120, 200, 255);
    text('moyenne', legendX + textWidth('meilleure') + 14, legendY);
    pop();
  }

  drawSeries(values, maxValue, left, right, top, bottom, lineColor) {
    noFill();
    stroke(lineColor);
    strokeWeight(2);
    beginShape();

    for (let i = 0; i < values.length; i += 1) {
      let px = map(i, 0, values.length - 1, left, right);
      let py = map(Math.max(0, values[i]), 0, maxValue, bottom, top);
      vertex(px, py);
    }

    endShape();
    noStroke();
  }
}
