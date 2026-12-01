// Panneau de réglages DOM : bandeau semi-transparent en haut de l'écran,
// repliable comme un accordéon (élément HTML <details>/<summary>).
// C'est de l'interface HTML et non un élément graphique du canvas : ce n'est
// donc pas un Vehicle (cf. ARCHITECTURE.md, « Ce qui n'est pas un Vehicle »).
class ControlPanel {
  // startOpen : panneau déplié au démarrage (true par défaut)
  constructor(title, startOpen = true) {
    this.details = createElement('details');
    this.details.addClass('control-panel');

    if (startOpen === true) {
      this.details.attribute('open', '');
    }

    let summary = createElement('summary', title);
    summary.parent(this.details);

    this.body = createDiv();
    this.body.addClass('control-panel-body');
    this.body.parent(this.details);

    this.currentSection = this.body;
  }

  // Affiche ou cache tout le panneau (le jeu le range dans le « Laboratoire »)
  setVisible(visible) {
    this.visible = visible;
    this.details.style('display', visible ? 'block' : 'none');
  }

  // Démarre un groupe de réglages avec un titre. Les contrôles ajoutés
  // ensuite vont dans ce groupe.
  addSection(title) {
    let section = createDiv();
    section.addClass('control-section');
    section.parent(this.body);

    let heading = createElement('h3', title);
    heading.parent(section);

    this.currentSection = section;
    return section;
  }

  // Curseur avec libellé et valeur affichée. onChange(valeur) est appelé
  // à chaque mouvement du curseur.
  addSlider(label, min, max, value, step, onChange) {
    let row = createDiv();
    row.addClass('control-row');
    row.parent(this.currentSection);

    let name = createSpan(label);
    name.addClass('control-label');
    name.parent(row);

    let slider = createSlider(min, max, value, step);
    slider.parent(row);

    let output = createSpan(this.formatValue(value, step));
    output.addClass('control-value');
    output.parent(row);

    slider.input(() => {
      let current = Number(slider.value());
      output.html(this.formatValue(current, step));
      onChange(current);
    });

    // gardés pour setSlider()
    slider.outputSpan = output;
    slider.stepValue = step;

    return slider;
  }

  // Place un curseur sur une valeur depuis le code (ex. rechargement d'une
  // configuration) et met à jour la valeur affichée, SANS appeler onChange
  setSlider(slider, value) {
    slider.value(value);
    slider.outputSpan.html(this.formatValue(value, slider.stepValue));
  }

  // Case à cocher. onChange(booléen) est appelé à chaque changement.
  // Pour la synchroniser depuis le code : checkbox.checked(true/false).
  addCheckbox(label, checked, onChange) {
    let checkbox = createCheckbox(label, checked);
    checkbox.addClass('control-checkbox');
    checkbox.parent(this.currentSection);

    checkbox.changed(() => {
      onChange(checkbox.checked());
    });

    return checkbox;
  }

  // Menu déroulant. options : [{ value, label }, ...].
  // onChange(valeur) est appelé à chaque changement de sélection.
  addSelect(label, options, selected, onChange) {
    let row = createDiv();
    row.addClass('control-row');
    row.addClass('control-select');
    row.parent(this.currentSection);

    let name = createSpan(label);
    name.addClass('control-label');
    name.parent(row);

    let select = createSelect();
    select.parent(row);
    options.forEach((option) => {
      select.option(option.label, option.value);
    });
    select.selected(selected);

    select.changed(() => {
      onChange(select.value());
    });

    return select;
  }

  // Champ texte. onChange(texte) est appelé à chaque frappe.
  addTextInput(label, value, onChange) {
    let row = createDiv();
    row.addClass('control-row');
    row.addClass('control-select');
    row.parent(this.currentSection);

    let name = createSpan(label);
    name.addClass('control-label');
    name.parent(row);

    let input = createInput(value);
    input.addClass('control-input');
    input.parent(row);

    input.input(() => {
      onChange(input.value());
    });

    return input;
  }

  // Sélecteur de fichiers. onFiles(tableau de File) est appelé après le
  // choix ; accept filtre les extensions (ex. '.json,.bin').
  addFileInput(label, accept, onFiles) {
    let row = createDiv();
    row.addClass('control-row');
    row.addClass('control-select');
    row.parent(this.currentSection);

    let name = createSpan(label);
    name.addClass('control-label');
    name.parent(row);

    let input = createElement('input');
    input.attribute('type', 'file');
    input.attribute('multiple', '');
    input.attribute('accept', accept);
    input.addClass('control-input');
    input.parent(row);

    input.elt.addEventListener('change', () => {
      onFiles(Array.from(input.elt.files));
      // on vide le champ pour pouvoir recharger les mêmes fichiers
      input.elt.value = '';
    });

    return input;
  }

  // Bouton. onClick(bouton) est appelé à chaque clic (le bouton est passé
  // pour pouvoir changer son libellé avec bouton.html(...)).
  addButton(label, onClick) {
    let button = createButton(label);
    button.addClass('control-button');
    button.parent(this.currentSection);

    button.mousePressed(() => {
      onClick(button);
    });

    return button;
  }

  // Nombre de décimales affichées déduit du pas du curseur
  formatValue(value, step) {
    let decimals = 0;

    if (step < 1) {
      decimals = String(step).split('.')[1].length;
    }

    return Number(value).toFixed(decimals);
  }
}
