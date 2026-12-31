// profile.js - your profile (name, title, email) and the "imprint": the handwritten signature in the bottom-right corner of the page.
//
// WHAT: a profile row at the top of the notes panel (your mini logo, name and title) that opens a Profile box.
//       In the box you also choose the imprint: its words ("from Beyond" unless you change it), a handwriting, a size, and whether your name and title show.
// WHERE IT IS KEPT: in this browser only (localStorage, key "beyond-profile"). Your email is never sent anywhere.
// HOW IT SHOWS: the imprint is a small footer at the bottom of the paper (see index.html: #imprint). The handwriting fonts are in handwriting.css.

import { registerPage, showPage, hidePage } from './pages.js';   // the page frame the profile lives in
import { repaintMarks, getLogoInfo, EARN_DAYS, AWAY_DAYS } from './mini-logo.js';
import { drawMark } from './marks.js';

const PROFILE_KEY = 'beyond-profile';
const DEFAULT_WORDS = 'from Beyond';
const SIZES = { s: '1.5rem', m: '1.95rem', l: '2.5rem' };         // the imprint's handwriting size

// The handwriting choices. "name" must match the @font-face name in handwriting.css.
export const FONTS = [
  { id: "great-vibes", name: "Great Vibes", note: "Formal and flowing" },
  { id: "allura", name: "Allura", note: "Elegant copperplate" },
  { id: "alex-brush", name: "Alex Brush", note: "Brush-pen script" },
  { id: "parisienne", name: "Parisienne", note: "Light and romantic" },
  { id: "sacramento", name: "Sacramento", note: "Thin monoline script" },
  { id: "mrs-saint-delafield", name: "Mrs Saint Delafield", note: "Slanted signature" },
  { id: "dancing-script", name: "Dancing Script", note: "Friendly and lively" },
  { id: "satisfy", name: "Satisfy", note: "Casual brush script" },
  { id: "cookie", name: "Cookie", note: "Soft and rounded" },
  { id: "kaushan-script", name: "Kaushan Script", note: "Bold brush strokes" },
  { id: "marck-script", name: "Marck Script", note: "Quick pen cursive" },
  { id: "caveat", name: "Caveat", note: "Natural handwriting" },
  { id: "reenie-beanie", name: "Reenie Beanie", note: "Scribbled marker" },
  { id: "shadows-into-light", name: "Shadows Into Light", note: "Neat felt-tip" },
  { id: "nothing-you-could-do", name: "Nothing You Could Do", note: "Loose ballpoint" },
  { id: "la-belle-aurore", name: "La Belle Aurore", note: "Old-fashioned hand" },
  { id: "zeyada", name: "Zeyada", note: "Airy pen scrawl" },
  { id: "homemade-apple", name: "Homemade Apple", note: "Casual signature" }
];

export const DEFAULT_PROFILE = {
  name: '',
  title: '',
  email: '',
  imprint: { on: true, text: DEFAULT_WORDS, showName: true, showTitle: true, font: 'great-vibes', size: 'm' }
};

// ---- 1. Keeping the profile safe: whatever was saved or restored is cleaned before use ----
function text(value, max) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';
}

export function normaliseProfile(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const imprint = source.imprint && typeof source.imprint === 'object' ? source.imprint : {};
  const fontIds = FONTS.map(function (font) { return font.id; });
  return {
    name: text(source.name, 60),
    title: text(source.title, 60),
    email: text(source.email, 120),
    imprint: {
      on: imprint.on !== false,
      text: typeof imprint.text === 'string' ? text(imprint.text, 60) : DEFAULT_WORDS,   // an empty text is allowed: it hides the words
      showName: imprint.showName !== false,
      showTitle: imprint.showTitle !== undefined ? imprint.showTitle !== false : imprint.showName !== false,   // older saves had one switch for both
      font: fontIds.includes(imprint.font) ? imprint.font : DEFAULT_PROFILE.imprint.font,
      size: SIZES[imprint.size] ? imprint.size : 'm'
    }
  };
}

let profile = normaliseProfile(null);
try {
  const saved = localStorage.getItem(PROFILE_KEY);
  if (saved) {
    profile = normaliseProfile(JSON.parse(saved));
  }
} catch (error) {
  // nothing saved, or storage is blocked: start with the defaults
}

export function getProfile() {
  return profile;
}

export function setProfile(raw) {
  profile = normaliseProfile(raw);
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (error) {
    // storage blocked: the change lasts until the page closes
  }
  draw();
  document.dispatchEvent(new CustomEvent('beyond:profile', { detail: profile }));
}

// ---- 2. Drawing the profile row and the imprint ----
const rowName = document.getElementById('profile-name');
const rowTitle = document.getElementById('profile-title');
const imprint = document.getElementById('imprint');
const imprintWords = document.getElementById('imprint-words');
const imprintName = document.getElementById('imprint-name');

function fontFamily(id) {
  const font = FONTS.find(function (item) { return item.id === id; }) || FONTS[0];
  return "'" + font.name + "', 'Snell Roundhand', cursive";
}

// The small line under the words: your name, your title, or both (each has its own switch)
function nameLine(p) {
  return [p.imprint.showName ? p.name : '', p.imprint.showTitle ? p.title : ''].filter(Boolean).join(' \u00B7 ');
}

function draw() {
  rowName.textContent = profile.name || 'Add your name';
  rowTitle.textContent = profile.title || 'Your profile';
  const words = profile.imprint.text;
  const line = nameLine(profile);
  imprintWords.textContent = words;                                 // textContent: your words are shown as plain text, never as code
  imprintName.textContent = line;
  imprintWords.hidden = words === '';
  imprintName.hidden = line === '';
  imprint.hidden = !profile.imprint.on || (words === '' && line === '');
  imprint.style.setProperty('--imprint-font', fontFamily(profile.imprint.font));
  imprint.style.setProperty('--imprint-size', SIZES[profile.imprint.size]);
  document.documentElement.dataset.imprint = imprint.hidden ? 'off' : 'on';
}

// ---- 3. The Profile box ----
let dialog = null;
let controls = null;

function field(labelText, input, hint) {
  const label = document.createElement('label');
  label.className = 'profile-field';
  const span = document.createElement('span');
  span.className = 'profile-label';
  span.textContent = labelText;
  label.append(span, input);
  if (hint) {
    const small = document.createElement('small');
    small.className = 'profile-hint';
    small.textContent = hint;
    label.appendChild(small);
  }
  return label;
}

function textInput(type, placeholder, max, value) {
  const input = document.createElement('input');
  input.type = type;
  input.className = 'lib-input';
  input.placeholder = placeholder;
  input.maxLength = max;
  input.value = value;
  input.autocomplete = 'off';
  return input;
}

function checkbox(labelText, checked) {
  const label = document.createElement('label');
  label.className = 'profile-check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = checked;
  label.append(box, document.createTextNode(' ' + labelText));
  return { label: label, box: box };
}

function buildDialog() {
  // The profile is a page of its own (see pages.js), not a pop-up. The variable keeps its old name to keep the changes small.
  dialog = document.createElement('div');
  dialog.className = 'profile-page';
  const form = document.createElement('form');
  form.addEventListener('submit', function (event) { event.preventDefault(); hidePage(); });   // Done = back to writing

  const about = document.createElement('p');
  about.className = 'dialog-message';
  about.textContent = 'Everything here stays on this device.';
  form.appendChild(about);

  // who you are
  const nameInput = textInput('text', 'Your name', 60, profile.name);
  const titleInput = textInput('text', 'For example: Storyteller', 60, profile.title);
  const emailInput = textInput('email', 'Optional', 120, profile.email);
  const emailProblem = document.createElement('p');
  emailProblem.className = 'lib-problem';
  emailProblem.setAttribute('role', 'alert');
  form.append(field('Name', nameInput), field('Title', titleInput), field('Email', emailInput, 'Optional. Kept on this device and not used for anything until accounts arrive.'), emailProblem);

  // the imprint
  const group = document.createElement('fieldset');
  group.className = 'profile-group';
  const legend = document.createElement('legend');
  legend.textContent = 'Page imprint, bottom-right of every page';
  group.appendChild(legend);
  const on = checkbox('Show the imprint', profile.imprint.on);
  const wordsInput = textInput('text', DEFAULT_WORDS, 60, profile.imprint.text);
  const showName = checkbox('Show my name under it', profile.imprint.showName);
  const showTitle = checkbox('Show my title under it', profile.imprint.showTitle);
  group.append(on.label, field('Words (leave empty to show only your name or title)', wordsInput), showName.label, showTitle.label);

  const sizeRow = document.createElement('div');
  sizeRow.className = 'profile-sizes';
  sizeRow.setAttribute('role', 'radiogroup');
  sizeRow.setAttribute('aria-label', 'Imprint size');
  const sizeButtons = {};
  [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']].forEach(function (pair) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option profile-size';
    button.setAttribute('role', 'radio');
    button.textContent = pair[1];
    button.addEventListener('click', function () { change({ size: pair[0] }); });
    sizeButtons[pair[0]] = button;
    sizeRow.appendChild(button);
  });
  group.appendChild(sizeRow);

  const fontHeading = document.createElement('p');
  fontHeading.className = 'profile-label';
  fontHeading.textContent = 'Handwriting';
  const fontGrid = document.createElement('div');
  fontGrid.className = 'profile-fonts';
  fontGrid.setAttribute('role', 'radiogroup');
  fontGrid.setAttribute('aria-label', 'Handwriting');
  const fontButtons = {};
  FONTS.forEach(function (font) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'profile-font';
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-label', font.name + ': ' + font.note);
    const sample = document.createElement('span');
    sample.className = 'profile-font-sample';
    sample.style.fontFamily = "'" + font.name + "', cursive";
    const label = document.createElement('span');
    label.className = 'profile-font-name';
    label.textContent = font.name;
    button.append(sample, label);
    button.addEventListener('click', function () { change({ font: font.id }); });
    fontButtons[font.id] = { button: button, sample: sample };
    fontGrid.appendChild(button);
  });
  group.append(fontHeading, fontGrid);
  form.appendChild(group);

  // the mini logo
  const logoBox = document.createElement('div');
  logoBox.className = 'profile-logo';
  const logoMark = document.createElement('span');
  logoMark.className = 'profile-logo-mark';
  logoMark.setAttribute('aria-hidden', 'true');
  const logoText = document.createElement('p');
  logoText.className = 'profile-logo-text';
  logoBox.append(logoMark, logoText);
  form.append(field('Your mini logo', logoBox));

  // the "Install and offline" box (filled in by install.js each time this box opens)
  const installSlot = document.createElement('div');
  installSlot.id = 'install-slot';
  form.appendChild(installSlot);

  const buttons = document.createElement('div');
  buttons.className = 'dialog-buttons';
  const done = document.createElement('button');
  done.type = 'submit';
  done.className = 'button button-primary';
  done.textContent = 'Done';
  buttons.appendChild(done);
  form.appendChild(buttons);
  dialog.appendChild(form);
  registerPage('profile', { title: 'Profile', element: dialog });

  controls = { nameInput, titleInput, emailInput, emailProblem, on, wordsInput, showName, showTitle, sizeButtons, fontButtons, logoMark, logoText };

  function change(part) {
    setProfile(Object.assign({}, profile, { imprint: Object.assign({}, profile.imprint, part) }));   // part = { size } or { font }
    refreshControls();
  }
  nameInput.addEventListener('input', function () { setProfile(Object.assign({}, profile, { name: nameInput.value })); });
  titleInput.addEventListener('input', function () { setProfile(Object.assign({}, profile, { title: titleInput.value })); });
  emailInput.addEventListener('input', function () {
    const value = emailInput.value.trim();
    if (value !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      emailProblem.textContent = 'That does not look like an email address yet.';   // not saved until it does
      return;
    }
    emailProblem.textContent = '';
    setProfile(Object.assign({}, profile, { email: value }));
  });
  on.box.addEventListener('change', function () { setProfile(Object.assign({}, profile, { imprint: Object.assign({}, profile.imprint, { on: on.box.checked }) })); });
  showName.box.addEventListener('change', function () { setProfile(Object.assign({}, profile, { imprint: Object.assign({}, profile.imprint, { showName: showName.box.checked }) })); });
  showTitle.box.addEventListener('change', function () { setProfile(Object.assign({}, profile, { imprint: Object.assign({}, profile.imprint, { showTitle: showTitle.box.checked }) })); });
  wordsInput.addEventListener('input', function () { setProfile(Object.assign({}, profile, { imprint: Object.assign({}, profile.imprint, { text: wordsInput.value }) })); refreshControls(true); });
}

function refreshControls(keepTyping) {
  if (!controls) {
    return;
  }
  Object.keys(controls.sizeButtons).forEach(function (id) {
    controls.sizeButtons[id].setAttribute('aria-checked', String(profile.imprint.size === id));
    controls.sizeButtons[id].classList.toggle('is-selected', profile.imprint.size === id);
  });
  const sampleText = profile.imprint.text || DEFAULT_WORDS;
  Object.keys(controls.fontButtons).forEach(function (id) {
    const item = controls.fontButtons[id];
    item.sample.textContent = sampleText;
    item.button.setAttribute('aria-checked', String(profile.imprint.font === id));
    item.button.classList.toggle('is-selected', profile.imprint.font === id);
  });
  if (keepTyping) {
    return;
  }
  const info = getLogoInfo();
  drawMark(controls.logoMark, info.mark);
  const left = Math.max(0, info.needed - info.daysWritten);
  controls.logoText.textContent = info.mark === 'logo'
    ? 'The Beyond quill: you have earned it with ' + info.daysWritten + ' writing days.'
    : info.earned && info.away
      ? 'Back in the ink pot while you are away. Write today and your Beyond quill returns.'
      : 'A quill in its ink pot. Write on ' + left + ' more ' + (left === 1 ? 'day' : 'days') + ' (' + info.daysWritten + ' of ' + info.needed + ' so far) and it becomes the Beyond quill. After ' + AWAY_DAYS + ' days away it returns to the ink pot until you write again.';
}

function openProfile() {
  if (!dialog) {
    buildDialog();
  }
  controls.nameInput.value = profile.name;
  controls.titleInput.value = profile.title;
  controls.emailInput.value = profile.email;
  controls.emailProblem.textContent = '';
  controls.on.box.checked = profile.imprint.on;
  controls.wordsInput.value = profile.imprint.text;
  controls.showName.box.checked = profile.imprint.showName;
  controls.showTitle.box.checked = profile.imprint.showTitle;
  refreshControls();
  showPage('profile');                                              // first put the page on screen...
  document.dispatchEvent(new CustomEvent('beyond:profile-open'));   // ...then install.js can find and fill the "Install and offline" box
  if (window.matchMedia('(pointer: fine)').matches) {
    controls.nameInput.focus();                                     // not on a phone: it would pop the keyboard up before you have read anything
  }
}

document.getElementById('profile-button').addEventListener('click', openProfile);
document.addEventListener('beyond:mark', function () { refreshControls(); });

// ---- 4. When your writing reaches the imprint, the imprint fades away (like a placeholder), and comes back when the corner is clear ----
const writingBox = document.getElementById('note-body');
let coverQueued = false;

function scheduleCoverCheck() {
  if (coverQueued) {
    return;
  }
  coverQueued = true;
  requestAnimationFrame(function () {                               // at most once per screen refresh
    coverQueued = false;
    updateCover();
  });
}

function updateCover() {
  if (imprint.hidden) {
    imprint.classList.remove('is-covered');
    return;
  }
  const box = imprint.getBoundingClientRect();
  const left = box.left - 6, right = box.right + 6, top = box.top - 4, bottom = box.bottom + 4;   // a little margin around it
  const range = document.createRange();
  let covered = false;

  function textHits(node) {                                         // does any line of this text sit over the imprint?
    range.selectNodeContents(node);
    const rects = range.getClientRects();
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.width > 0 && r.height > 0 && r.right > left && r.left < right && r.bottom > top && r.top < bottom) {
        return true;
      }
    }
    return false;
  }

  function walk(node) {
    if (covered) {
      return;
    }
    if (node.nodeType === 3) {                                      // a piece of text
      if (node.nodeValue.trim() !== '' && textHits(node)) {
        covered = true;
      }
    } else if (node.nodeType === 1) {                               // an element: skip it quickly unless it is level with the imprint
      const r = node.getBoundingClientRect();
      if (r.bottom >= top && r.top <= bottom) {
        node.childNodes.forEach(walk);
      }
    }
  }
  writingBox.childNodes.forEach(walk);
  imprint.classList.toggle('is-covered', covered);
}

writingBox.addEventListener('input', scheduleCoverCheck);
writingBox.addEventListener('scroll', scheduleCoverCheck, { passive: true });
window.addEventListener('resize', scheduleCoverCheck);
['beyond:note-shown', 'beyond:profile', 'beyond:atmosphere', 'beyond:layout'].forEach(function (name) {
  document.addEventListener(name, scheduleCoverCheck);
});
if (typeof ResizeObserver === 'function') {
  const watcher = new ResizeObserver(scheduleCoverCheck);           // the paper or the imprint changed size (font loaded, window resized)
  watcher.observe(writingBox);
  watcher.observe(imprint);
}
if (document.fonts && document.fonts.addEventListener) {
  document.fonts.addEventListener('loadingdone', scheduleCoverCheck);
}

draw();
repaintMarks();
scheduleCoverCheck();