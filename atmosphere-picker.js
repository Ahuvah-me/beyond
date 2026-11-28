// atmosphere-picker.js - the panel where a person chooses an atmosphere.
// It only shows buttons and reacts to clicks. Choosing and saving is done by apply-atmosphere.js.

// Bring in the recipe lists and the apply tools
import { PALETTES } from './atmospheres.js';
import { loadChoice, setAtmosphere } from './apply-atmosphere.js';

// ---- 1. Grab the elements we need, once ----
const panel = document.getElementById('atmosphere-panel');          // the whole panel
const panelBody = document.getElementById('atmosphere-body');       // the scrolling area where the buttons go
const openButton = document.getElementById('atmosphere-toggle');    // the palette button in the top bar
const closeButton = document.getElementById('atmosphere-close');    // the X inside the panel
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');   // true if the person turned animations off

// ---- 2. What is chosen right now ----
let choice = loadChoice();                                          // the saved choice (or the default)
let fadeTimer = null;                                               // remembers the timer that ends the colour fade

// ---- 3. The groups of buttons in the panel (step 5b adds more groups to this list) ----
const GROUPS = [
  {
    key: 'set',                                                     // a short code for this group
    title: 'Matched sets',                                          // the heading people see
    hint: 'Sets the look around you and your page together.',       // a quiet line under the heading
    options: PALETTES.map(function (palette) {                      // one button for each palette
      return {
        id: palette.id,
        name: palette.name,
        colours: [palette.surround.page, palette.surround.sidebar, palette.paper.background, palette.paper.text, palette.surround.accent]
      };
    })
  }
];

// ---- 4. Is this button the one currently chosen? ----
function isChosen(groupKey, id) {
  if (groupKey === 'set') {
    return choice.surround.palette === id && choice.page.palette === id;   // both layers use this palette
  }
  return false;
}

// ---- 5. Build the buttons (done once, when the page loads) ----
function buildPanel() {
  GROUPS.forEach(function (group) {
    const section = document.createElement('section');              // one block per group
    section.className = 'option-group';

    const title = document.createElement('h3');
    title.className = 'option-group-title';
    title.textContent = group.title;                                // textContent (not innerHTML): text can never be treated as code
    section.append(title);

    if (group.hint) {
      const hint = document.createElement('p');
      hint.className = 'option-group-hint';
      hint.textContent = group.hint;
      section.append(hint);
    }

    const grid = document.createElement('div');                     // the buttons sit in a grid
    grid.className = 'option-grid';

    group.options.forEach(function (option) {
      const button = document.createElement('button');
      button.type = 'button';                                       // a plain button, not a form submit
      button.className = 'option';
      button.dataset.group = group.key;                             // data-group="set": which group this belongs to
      button.dataset.id = option.id;                                // data-id="lamplight": which option it is

      const strip = document.createElement('span');                 // a little bar of the palette's colours
      strip.className = 'option-strip';
      option.colours.forEach(function (colour) {
        const swatch = document.createElement('i');
        swatch.style.background = colour;                           // one stripe of colour
        strip.append(swatch);
      });

      const name = document.createElement('span');
      name.className = 'option-name';
      name.textContent = option.name;

      button.append(strip, name);
      grid.append(button);
    });

    section.append(grid);
    panelBody.append(section);
  });
}

// ---- 6. Mark the chosen buttons ----
function refreshPressed() {
  panelBody.querySelectorAll('.option').forEach(function (button) {
    // aria-pressed="true" is both what screen readers announce and what our CSS uses for the highlight
    button.setAttribute('aria-pressed', String(isChosen(button.dataset.group, button.dataset.id)));
  });
}

// ---- 7. A short colour fade while the atmosphere changes (skipped if animations are turned off) ----
function fadeColours() {
  if (reduceMotion.matches) {
    return;                                                         // respect the person's setting
  }
  const root = document.documentElement;
  root.classList.add('atmosphere-fading');                          // style.css adds a transition while this class is present
  clearTimeout(fadeTimer);                                          // cancel an earlier timer if the person clicks quickly
  fadeTimer = setTimeout(function () {
    root.classList.remove('atmosphere-fading');                     // switch the fade off again, so normal use is not slowed
  }, 400);
}

// ---- 8. A button was chosen ----
function chooseOption(groupKey, id) {
  const next = structuredClone(choice);                             // a full copy, so we never change the saved choice halfway
  if (groupKey === 'set') {
    next.surround.palette = id;                                     // both layers take the palette...
    next.page.palette = id;
    next.surround.image = 'none';                                   // ...and a matched set starts without pictures
    next.page.image = 'none';
  }
  fadeColours();
  choice = next;
  setAtmosphere(choice);                                            // apply it and save it
  refreshPressed();
}

// ---- 9. Open and close the panel ----
function openPanel() {
  panel.hidden = false;                                             // show it
  openButton.setAttribute('aria-expanded', 'true');                 // tell screen readers it is open
  closeButton.focus();                                              // move the keyboard focus into the panel
}

function closePanel() {
  panel.hidden = true;
  openButton.setAttribute('aria-expanded', 'false');
  openButton.focus();                                               // give the focus back to the button that opened it
}

openButton.addEventListener('click', function () {
  if (panel.hidden) {
    openPanel();
  } else {
    closePanel();                                                   // the same button closes it again
  }
});

closeButton.addEventListener('click', closePanel);

document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && !panel.hidden) {
    closePanel();                                                   // Escape closes it, like the other panels
  }
});

// ONE listener on the whole body of the panel (event delegation), instead of one per button
panelBody.addEventListener('click', function (event) {
  const button = event.target.closest('.option');                   // did the click land on (or inside) a button?
  if (!button) {
    return;                                                         // no: ignore it
  }
  chooseOption(button.dataset.group, button.dataset.id);
});

// ---- 10. Start up ----
buildPanel();
refreshPressed();