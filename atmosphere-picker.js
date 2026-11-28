// atmosphere-picker.js - the panel where a person chooses an atmosphere.
// It only shows buttons and reacts to clicks. Choosing and saving is done by apply-atmosphere.js.

// Bring in the recipe lists and the apply tools
import { PALETTES, SURROUND_IMAGES, PAPER_IMAGES, resolveAtmosphere } from './atmospheres.js';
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

// ---- 3. The groups of buttons in the panel ----
// Which part of the saved choice each group changes: [layer, field]
const FIELDS = {
  'surround-palette': ['surround', 'palette'],
  'surround-image': ['surround', 'image'],
  'surround-strength': ['surround', 'strength'],
  'page-palette': ['page', 'palette'],
  'page-image': ['page', 'image'],
  'page-strength': ['page', 'strength']
};

// The three strengths a person can pick (the numbers live in atmospheres.js)
const STRENGTH_OPTIONS = [
  { id: 'soft', name: 'Soft' },
  { id: 'clear', name: 'Clear' },
  { id: 'bold', name: 'Bold' }
];

// How to draw a small preview of an image inside its button
function previewFor(image) {
  if (image.css === 'none') {
    return { background: '#e9e5dc' };                                             // "no image": a plain patch
  }
  if (image.id === 'ruled') {
    return { backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 7px, rgba(90, 90, 90, 0.5) 7px, rgba(90, 90, 90, 0.5) 8px)', backgroundSize: 'auto' };
  }
  if (image.css.startsWith('url(')) {                                             // a drawn picture
    if (image.repeat === 'repeat-x') {
      return { backgroundImage: image.css, backgroundSize: 'auto 100%', backgroundRepeat: 'repeat-x', backgroundPosition: 'bottom' };
    }
    if (image.repeat === 'no-repeat') {
      return { backgroundImage: image.css, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
    }
    return { backgroundImage: image.css, backgroundSize: image.size, backgroundRepeat: 'repeat' };   // a small tile
  }
  return { backgroundImage: image.css, backgroundSize: 'cover' };                 // a colour gradient
}

// Small helpers that turn the recipe lists into button descriptions
function paletteOptions(pickColours) {
  return PALETTES.map(function (palette) {
    return { id: palette.id, name: palette.name, colours: pickColours(palette) };
  });
}

function imageOptions(list) {
  return list.map(function (image) {
    return { id: image.id, name: image.name, preview: previewFor(image) };
  });
}

const GROUPS = [
  {
    key: 'set',
    title: 'Matched sets',
    hint: 'Sets the look around you and your page together.',
    options: paletteOptions(function (p) { return [p.surround.page, p.surround.sidebar, p.paper.background, p.paper.text, p.surround.accent]; })
  },
  {
    key: 'surround-palette',
    title: 'Around you',
    hint: 'The notes panel, the top bar and the background.',
    options: paletteOptions(function (p) { return [p.surround.page, p.surround.sidebar, p.surround.text, p.surround.accent]; })
  },
  {
    key: 'surround-image',
    title: 'Background image',
    options: imageOptions(SURROUND_IMAGES)
  },
  {
    key: 'surround-strength',
    title: 'Background image strength',
    chips: true,                                                    // small text buttons instead of big ones
    options: STRENGTH_OPTIONS
  },
  {
    key: 'page-palette',
    title: 'Your page',
    hint: 'The paper you write on.',
    options: paletteOptions(function (p) { return [p.paper.background, p.paper.line, p.paper.text, p.paper.error]; })
  },
  {
    key: 'page-image',
    title: 'Page image or texture',
    options: imageOptions(PAPER_IMAGES)
  },
  {
    key: 'page-strength',
    title: 'Page image strength',
    hint: 'Your words always stay readable: a strong image is weakened automatically.',
    chips: true,
    noteId: 'strength-note',                                        // a message appears here when an image had to be weakened
    options: STRENGTH_OPTIONS
  }
];
// ---- 4. Is this button the one currently chosen? ----
function isChosen(groupKey, id) {
  if (groupKey === 'set') {
    return choice.surround.palette === id && choice.page.palette === id;   // both layers use this palette
  }
  const field = FIELDS[groupKey];                                   // e.g. ['page', 'image']
  return choice[field[0]][field[1]] === id;                         // e.g. choice.page.image === 'quill'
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
    grid.className = group.chips ? 'option-grid option-chips' : 'option-grid';   // small chips are packed closer

    group.options.forEach(function (option) {
      const button = document.createElement('button');
      button.type = 'button';                                       // a plain button, not a form submit
      button.className = group.chips ? 'option option-chip' : 'option';
      button.dataset.group = group.key;                             // data-group="set": which group this belongs to
      button.dataset.id = option.id;                                // data-id="lamplight": which option it is

      const strip = document.createElement('span');                 // a little bar showing what the button does
      strip.className = 'option-strip';
      if (option.colours) {                                         // a palette: one stripe per colour
        option.colours.forEach(function (colour) {
          const swatch = document.createElement('i');
          swatch.style.background = colour;
          strip.append(swatch);
        });
      } else if (option.preview) {                                  // an image: one stripe showing the picture
        const swatch = document.createElement('i');
        swatch.style.backgroundColor = '#f4efe6';                   // a paper colour behind the picture
        Object.assign(swatch.style, option.preview);                // copy the preview's style settings onto the stripe
        strip.append(swatch);
      }

      const name = document.createElement('span');
      name.className = 'option-name';
      name.textContent = option.name;

      if (strip.children.length > 0) {                              // strength chips have no picture, only a name
        button.append(strip);
      }
      button.append(name);
      grid.append(button);
    });

    section.append(grid);

    if (group.noteId) {                                             // a message line under the buttons
      const note = document.createElement('p');
      note.className = 'option-group-hint';
      note.id = group.noteId;
      note.hidden = true;                                           // hidden until it is needed
      section.append(note);
    }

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

// ---- 6b. Tell the person when a page image was weakened to keep their words readable ----
function refreshNote() {
  const note = document.getElementById('strength-note');
  const result = resolveAtmosphere(choice);                         // ask the recipe what strength was really used
  note.hidden = !result.limited;
  note.textContent = result.limited ? 'On this page the image is limited to ' + Math.round(result.paperStrength * 100) + '% so your writing stays readable.' : '';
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
  } else {
    const field = FIELDS[groupKey];                                 // which part of the choice this button changes
    next[field[0]][field[1]] = id;                                  // e.g. next.page.image = 'quill'
  }
  fadeColours();
  choice = next;
  setAtmosphere(choice);                                            // apply it and save it
  refreshPressed();
  refreshNote();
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