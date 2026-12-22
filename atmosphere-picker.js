// atmosphere-picker.js - the panel where a person chooses an atmosphere.
// It only shows buttons and reacts to clicks. Choosing and saving is done by apply-atmosphere.js.

// Bring in the recipe lists and the apply tools
import { PALETTES, SURROUND_IMAGES, PAPER_IMAGES, resolveAtmosphere } from './atmospheres.js';
import { loadChoice, setAtmosphere, registerPhoto, getPhotoUrl, forgetPhoto, getCurrentResult } from './apply-atmosphere.js';   // the photo helpers are new
import { listImages, saveImage, deleteImage } from './storage.js';   // the database functions for photos
import { shrinkImage } from './photos.js';                           // makes a photo smaller
import { buildBackupSection } from './backup.js';                   // the Backup section at the bottom of the panel
import { PAGE_SIZES, loadLayout, setLayout } from './layout.js';   // the page size choice

// ---- 1. Grab the elements we need, once ----
const panel = document.getElementById('atmosphere-panel');          // the whole panel
const panelBody = document.getElementById('atmosphere-body');       // the scrolling area where the buttons go
const openButton = document.getElementById('atmosphere-toggle');    // the palette button in the top bar
const closeButton = document.getElementById('atmosphere-close');    // the X inside the panel
const panelMessage = document.getElementById('panel-message');      // a line for short messages ("Photo added.")
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');   // true if the person turned animations off
// A hidden file chooser. The "Add your own photo" buttons open it.
const fileInput = document.createElement('input');                  // make an <input> element
fileInput.type = 'file';                                            // a file chooser
fileInput.accept = 'image/*';                                       // pictures only; on a phone this offers the gallery and the camera
fileInput.hidden = true;                                            // nobody sees it; our button opens it
document.body.append(fileInput);                                    // it must be in the page to work

// ---- 2. What is chosen right now ----
let choice = loadChoice();                                          // the saved choice (or the default)
let layout = loadLayout();                                          // the saved page size (or the default)
let fadeTimer = null;                                               // remembers the timer that ends the colour fade
let photos = [];                                                    // the person's photo records, newest first
let addTarget = 'page-image';                                       // which group's "Add" button was pressed last
let pendingDeleteId = null;                                         // a photo waiting for its second tap
let deleteTimer = null;                                             // forgets that tap after 3 seconds
const MAX_PHOTOS = 12;                                              // a limit that keeps storage use sensible
// Which part of the saved layout each layout group changes
const LAYOUT_FIELDS = {
  'layout-page': 'page',
  'layout-prompt': 'prompt',
  'layout-strip': 'strip',
  'layout-goal': 'goal',
  'layout-sprint': 'sprint'
};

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
// The page has a fourth strength: the full, sharp picture
const PAGE_STRENGTH_OPTIONS = STRENGTH_OPTIONS.concat([{ id: 'full', name: 'Full picture' }]);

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
  const options = list.map(function (image) {                       // the built-in images, as before
    return { id: image.id, name: image.name, preview: previewFor(image) };
  });
  photos.forEach(function (photo) {                                 // then the person's own photos
    const id = 'photo:' + photo.id;                                 // the same naming used when saving the choice
    options.push({
      id: id,
      name: photo.name,
      preview: { backgroundImage: 'url("' + getPhotoUrl(id) + '")', backgroundSize: 'cover', backgroundPosition: 'center' }
    });
  });
  return options;
}

function getGroups() {
  return [
  {
    key: 'layout-page',
    title: 'Page size',
    hint: 'On a laptop or tablet. On a phone the page always fills the screen.',
    chips: true,                                                    // small text buttons
    options: PAGE_SIZES
  },
  {
    key: 'layout-prompt',
    title: 'Writing prompt',
    hint: 'A line above the page that invites you to write.',
    chips: true,
    options: [{ id: 'on', name: 'Show' }, { id: 'off', name: 'Hide' }]
  },
    {
    key: 'layout-strip',
    title: 'Top strip',
    hint: 'Streak, sprint timer and focus mode, along the top. The palette button always stays.',
    chips: true,
    options: [{ id: 'on', name: 'Show' }, { id: 'off', name: 'Hide' }]
  },
  {
    key: 'layout-goal',
    title: 'Daily word goal',
    hint: 'A gentle target for each day. Off means no goal.',
    chips: true,
    options: [{ id: '0', name: 'Off' }, { id: '100', name: '100' }, { id: '250', name: '250' }, { id: '500', name: '500' }, { id: '1000', name: '1000' }]
  },
  {
    key: 'layout-sprint',
    title: 'Sprint length',
    hint: 'How long one timed writing sprint lasts.',
    chips: true,
    options: [{ id: '10', name: '10 min' }, { id: '15', name: '15 min' }, { id: '25', name: '25 min' }]
  },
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
        addPhoto: true,                                              // shows the "Add your own photo" button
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
        addPhoto: true,                                              // shows the "Add your own photo" button
    options: imageOptions(PAPER_IMAGES)
  },
  {
    key: 'page-strength',
    title: 'Page image strength',
    hint: 'Full picture shows the image sharp, with a soft tint and glow behind your words. Soft, Clear and Bold keep it gentle.',
    chips: true,
    noteId: 'strength-note',                                        // a message appears here when an image had to be weakened
    options: PAGE_STRENGTH_OPTIONS
  }
];
}
// ---- 4. Is this button the one currently chosen? ----
function isChosen(groupKey, id) {
  if (LAYOUT_FIELDS[groupKey]) {
    return String(layout[LAYOUT_FIELDS[groupKey]]) === id;          // layout values may be numbers (goal, sprint); ids are text, so compare as text
  }
  if (groupKey === 'set') {
    return choice.surround.palette === id && choice.page.palette === id;   // both layers use this palette
  }
  const field = FIELDS[groupKey];                                   // e.g. ['page', 'image']
  return choice[field[0]][field[1]] === id;                         // e.g. choice.page.image === 'quill'
}

// ---- 5. Build the buttons (done once, when the page loads) ----
function buildPanel() {
    const scrollPosition = panelBody.scrollTop;                       // remember where the person had scrolled to
  panelBody.replaceChildren();                                      // empty the panel, so it can be built again

  getGroups().forEach(function (group) {                            // a fresh list each time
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
        if (group.addPhoto) {                                           // the button that opens the file chooser
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'option option-add';                          // looks like an option, but dashed
      add.dataset.action = 'add-photo';                             // the click handler looks for this
      add.dataset.group = group.key;                                // remembers which layer the photo is for
      add.textContent = '+ Add your own photo';
      section.append(add);
    }

    if (group.noteId) {                                             // a message line under the buttons
      const note = document.createElement('p');
      note.className = 'option-group-hint';
      note.id = group.noteId;
      note.hidden = true;                                           // hidden until it is needed
      section.append(note);
    }

    panelBody.append(section);
  });
    buildPhotoList();                                                 // "Your photos", with delete buttons
  panelBody.append(buildBackupSection());                           // save and restore a backup file
    panelBody.scrollTop = scrollPosition;                             // put the scroll position back
}
// The list of the person's photos, each with a Delete button that needs two taps
function buildPhotoList() {
  if (photos.length === 0) {
    return;                                                         // nothing to list
  }
  const section = document.createElement('section');
  section.className = 'option-group';

  const title = document.createElement('h3');
  title.className = 'option-group-title';
  title.textContent = 'Your photos';
  section.append(title);

  const hint = document.createElement('p');
  hint.className = 'option-group-hint';
  hint.textContent = 'Kept only on this device. Deleting a photo removes it for good.';
  section.append(hint);

  const list = document.createElement('div');
  list.className = 'photo-list';

  photos.forEach(function (photo) {
    const row = document.createElement('div');
    row.className = 'photo-row';

    const thumb = document.createElement('span');                   // a small picture of the photo
    thumb.className = 'photo-thumb';
    thumb.style.backgroundImage = 'url("' + getPhotoUrl('photo:' + photo.id) + '")';

    const name = document.createElement('span');
    name.className = 'photo-name';
    name.textContent = photo.name;                                  // textContent shows the name as plain text, never as code

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'photo-delete';
    remove.dataset.action = 'delete-photo';
    remove.dataset.id = photo.id;
    const armed = pendingDeleteId === photo.id;                     // has the first tap already happened?
    remove.dataset.armed = String(armed);                           // the CSS turns an armed button red
    remove.textContent = armed ? 'Tap again to delete' : 'Delete';

    row.append(thumb, name, remove);
    list.append(row);
  });

  section.append(list);
  panelBody.append(section);
}

// ---- 6. Mark the chosen buttons ----
function refreshPressed() {
  panelBody.querySelectorAll('.option[data-id]').forEach(function (button) {
    // aria-pressed="true" is both what screen readers announce and what our CSS uses for the highlight
    button.setAttribute('aria-pressed', String(isChosen(button.dataset.group, button.dataset.id)));
  });
}

// ---- 6b. Tell the person when a page image was weakened to keep their words readable ----
function refreshNote() {
  const note = document.getElementById('strength-note');
  const result = getCurrentResult() || resolveAtmosphere(choice);   // what was really applied (photos included)
  let text = '';
  if (result.full) {
    text = 'Full picture: a ' + Math.round(result.tint * 100) + '% tint and a soft glow keep your words readable.';
    if (result.limited) {
      text += ' This picture is very busy, so the tint is at its maximum.';
    }
  } else if (result.limited) {
    text = 'On this page the image is limited to ' + Math.round(result.paperStrength * 100) + '% so your writing stays readable.';
  }
  note.hidden = text === '';                                        // hide the line when there is nothing to say
  note.textContent = text;
}

// The atmosphere can change by itself (a photo finishes loading), so refresh the message when it does
document.addEventListener('beyond:atmosphere', refreshNote);


// ---- 6c. Rebuild everything that depends on the photo list ----
function refreshAll() {
  buildPanel();                                                     // draw the panel again
  refreshPressed();                                                 // mark the chosen buttons
  refreshNote();                                                    // update the strength note
}

// ---- 6d. A short message line at the top of the panel ----
function showMessage(text) {
  panelMessage.textContent = text;
  panelMessage.hidden = text === '';                                // an empty message hides the line
}

// A tidy name for a photo, from its file name: "IMG_2041.jpg" -> "IMG_2041"
function cleanName(fileName) {
  const withoutEnding = fileName.replace(/\.[^.]+$/, '').trim();    // remove the last dot and everything after it
  return withoutEnding ? withoutEnding.slice(0, 24) : 'My photo';   // at most 24 characters
}

// ---- 6e. Add a photo ----
async function addPhoto(file) {
  if (photos.length >= MAX_PHOTOS) {
    showMessage('You can keep up to ' + MAX_PHOTOS + ' photos. Delete one first.');
    return;
  }
  showMessage('Adding your photo...');
  try {
    const small = await shrinkImage(file);                          // a smaller copy (photos.js)
    const record = { id: crypto.randomUUID(), name: cleanName(file.name), blob: small.blob, width: small.width, height: small.height, createdAt: Date.now() };
    await saveImage(record);                                        // keep it in the database (storage.js)
    registerPhoto(record);                                          // make its temporary address
    photos.unshift(record);                                         // newest first
    buildPanel();                                                   // so its button exists...
    chooseOption(addTarget, 'photo:' + record.id);                  // ...then use it on the layer whose button was pressed
    showMessage('Photo added and in use. It stays on this device only.');
    const again = panelBody.querySelector('[data-action="add-photo"][data-group="' + addTarget + '"]');
    if (again) {
      again.focus();                                                // keep the keyboard focus where it was
    }
  } catch (error) {
    // Our own errors ("That file is not a picture.") are friendly. Anything else is probably full storage.
    showMessage(error && error.name === 'Error' ? error.message : "Couldn't save that photo. Your device storage may be full.");
  }
}

// ---- 6f. Delete a photo (the first tap arms the button, the second tap deletes) ----
function tapDelete(id) {
  if (pendingDeleteId === id) {
    removePhoto(id);                                                // second tap: do it
    return;
  }
  pendingDeleteId = id;                                             // first tap: arm it
  refreshAll();
  const button = panelBody.querySelector('[data-action="delete-photo"][data-id="' + id + '"]');
  if (button) {
    button.focus();                                                 // the panel was rebuilt, so put focus back
  }
  clearTimeout(deleteTimer);
  deleteTimer = setTimeout(function () {                            // if no second tap comes within 3 seconds, disarm
    pendingDeleteId = null;
    refreshAll();
  }, 3000);
}

async function removePhoto(id) {
  try {
    await deleteImage(id);                                          // remove it from the database
  } catch (error) {
    showMessage("Couldn't delete that photo.");
    return;
  }
  const imageId = 'photo:' + id;
  const next = structuredClone(choice);                             // a copy of the current choice
  let wasInUse = false;
  if (next.surround.image === imageId) {                            // if a layer was using it, switch that layer to no image
    next.surround.image = 'none';
    wasInUse = true;
  }
  if (next.page.image === imageId) {
    next.page.image = 'none';
    wasInUse = true;
  }
  if (wasInUse) {
    choice = next;
    setAtmosphere(choice);                                          // apply and save the new choice
  }
  forgetPhoto(imageId);                                             // free its temporary address (after the page stopped using it)
  photos = photos.filter(function (photo) { return photo.id !== id; });
  pendingDeleteId = null;
  clearTimeout(deleteTimer);
  refreshAll();
  showMessage('Photo deleted.');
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
  if (LAYOUT_FIELDS[groupKey]) {
    const field = LAYOUT_FIELDS[groupKey];                          // which part of the layout this button changes
    layout = setLayout({ ...layout, [field]: id });                 // apply and save it (the other part stays as it was)
    refreshPressed();                                               // move the highlight to the new button
    return;                                                         // nothing else to do
  }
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
// The layout can also change outside the panel (the prompt's own Hide button), so keep the buttons in step
document.addEventListener('beyond:layout', function () {
  layout = loadLayout();                                            // read the saved layout again
  refreshPressed();                                                 // and highlight the right buttons
});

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
    const actionButton = event.target.closest('[data-action]');       // an Add or Delete button?
  if (actionButton) {
    if (actionButton.dataset.action === 'add-photo') {
      addTarget = actionButton.dataset.group;                       // remember which layer it is for
      fileInput.click();                                            // open the file chooser
    } else if (actionButton.dataset.action === 'delete-photo') {
      tapDelete(actionButton.dataset.id);                           // the two-tap delete
    }
    return;                                                         // do not also treat it as an option
  }
  const button = event.target.closest('.option');                   // did the click land on (or inside) a button?
  if (!button) {
    return;                                                         // no: ignore it
  }
  chooseOption(button.dataset.group, button.dataset.id);
});
// When a file is chosen in the file chooser
fileInput.addEventListener('change', function () {
  const file = fileInput.files[0];                                  // the first chosen file
  fileInput.value = '';                                             // clear it, so choosing the same file again still counts
  if (file) {
    addPhoto(file);
  }
});

// ---- 10. Start up ----
buildPanel();
refreshPressed();
// Load the person's saved photos, then rebuild the panel so they appear
listImages().then(function (records) {
  photos = records;                                                 // the saved photo records
  photos.forEach(function (record) { registerPhoto(record); });     // give each a temporary address
  refreshAll();                                                     // draw them in the panel
}).catch(function () {
  // The database could not be read: the panel simply has no photos
});