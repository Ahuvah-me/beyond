// backup.js - save everything to one file, and merge a saved file back in.
//
// WHAT: a "Backup" section for the settings panel. Nothing is uploaded anywhere: the file is made on this device and you keep it.
// WHY: a browser can lose its saved data (a phone reset, "clear site data"). A backup file is your safety copy.
// FILE: one .json file holding { notes, photos, settings }. Photos are stored inside it as text (base64), so it is ONE file.
// RESTORE = MERGE: notes that are not on this device are added; a note that exists on both keeps the NEWER edit. Nothing is deleted.

import { listAllNotes, listImages, mergeNotes, mergeImages, listGlossary, mergeGlossary, listMoments, mergeMoments, listReflections, mergeReflections } from './storage.js';
import { sanitizeHtml } from './editor.js';
import { normaliseLayout } from './layout.js';
import { normaliseProfile, getProfile, setProfile } from './profile.js';       // your profile and imprint
import { getDaysData, setDaysData } from './mini-logo.js';                      // your writing days (for the mini logo)

const FORMAT_NAME = 'beyond-backup';
const FORMAT_VERSION = 1;
const LAST_BACKUP_KEY = 'beyond-last-backup';                       // when the last backup was made (a number), kept in this browser
const SETTING_KEYS = { atmosphere: 'beyond-atmosphere', layout: 'beyond-layout', today: 'beyond-today' };
const MAX_FILE_BYTES = 200 * 1024 * 1024;                           // refuse anything bigger than 200 MB

let pending = null;                                                 // a backup file that has been read and is waiting for "Restore"
let message = '';                                                   // the line of feedback in the section
let busy = false;                                                   // true while saving or restoring
let container = null;                                               // the section on screen (rebuilt whenever the panel is)

// ---- Helpers ----
function readSetting(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // storage blocked: skip it
  }
}

function blobToDataUrl(blob) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(reader.result); };
    reader.onerror = function () { reject(reader.error); };
    reader.readAsDataURL(blob);                                     // the picture's bytes as text: "data:image/jpeg;base64,...."
  });
}

async function dataUrlToBlob(dataUrl) {
  const response = await fetch(dataUrl);                            // a data: address holds its own bytes, so this never uses the network
  return response.blob();
}

function pad(number) {
  return String(number).padStart(2, '0');
}

function todayStamp() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());   // 2026-12-22 (local date)
}

function formatSize(bytes) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
}

function plural(count, one, many) {
  return count + ' ' + (count === 1 ? one : many);
}

// "12 scripts, 2 volumes and 1 book" for the live items, plus how many are in the trash
function describeNotes(list) {
  const live = list.filter(function (note) { return !note.purged && !note.deleted; });
  const count = function (kind) { return live.filter(function (note) { return (note.kind || 'script') === kind; }).length; };
  const parts = [plural(count('script'), 'script', 'scripts')];
  if (count('volume') > 0) {
    parts.push(plural(count('volume'), 'volume', 'volumes'));
  }
  if (count('book') > 0) {
    parts.push(plural(count('book'), 'book', 'books'));
  }
  const trashed = list.filter(function (note) { return !note.purged && note.deleted; }).length;
  return parts.join(', ') + (trashed ? ' (and ' + trashed + ' in the trash)' : '');
}

export function lastBackupText() {
  let when = null;
  try {
    when = Number(localStorage.getItem(LAST_BACKUP_KEY));
  } catch (error) {
    when = null;
  }
  if (!when) {
    return 'You have not made a backup yet.';
  }
  const days = Math.floor((Date.now() - when) / 86400000);
  if (days <= 0) {
    return 'Last backup: today.';
  }
  return 'Last backup: ' + (days === 1 ? 'yesterday' : days + ' days ago') + '.';
}

// How many whole days since the last backup (null = never). Used by the backup reminder in install.js.
export function backupAgeDays() {
  let when = null;
  try {
    when = Number(localStorage.getItem(LAST_BACKUP_KEY));
  } catch (error) {
    when = null;
  }
  return when ? Math.max(0, Math.floor((Date.now() - when) / 86400000)) : null;
}

// Make a backup right now (used by the reminder's "Back up now" button)
export function backupNow() {
  return makeBackup();
}

// ---- 1. Make a backup ----
async function makeBackup() {
  busy = true;
  message = 'Making your backup...';
  render();
  try {
    const notes = await listAllNotes();
    const images = await listImages();
    const glossary = await listGlossary();
    const moments = await listMoments();
    const reflections = await listReflections();
    const photos = [];
    for (const image of images) {
      photos.push({
        id: image.id, name: image.name, width: image.width, height: image.height, createdAt: image.createdAt,
        type: image.blob.type || 'image/jpeg', data: await blobToDataUrl(image.blob)
      });
    }
    const file = {
      app: FORMAT_NAME,
      version: FORMAT_VERSION,
      savedAt: Date.now(),
      notes: notes,
      photos: photos,
      glossary: glossary,
      moments: moments,
      reflections: reflections,
      settings: {
        atmosphere: readSetting(SETTING_KEYS.atmosphere),
        layout: readSetting(SETTING_KEYS.layout),
        today: readSetting(SETTING_KEYS.today),
        profile: getProfile(),                                       // name, title, email and imprint
        days: getDaysData()                                          // the days you wrote on, and whether the quill logo is earned
      }
    };
    const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'beyond-backup-' + todayStamp() + '.json';
    document.body.append(link);
    link.click();                                                   // starts the download
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 10000);

    try {
      localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
    } catch (error) {
      // storage blocked: the file is still saved
    }
    message = 'Backup saved to your downloads: ' + describeNotes(notes) + ', ' + plural(photos.length, 'photo', 'photos') + ', ' + plural(glossary.length, 'glossary word', 'glossary words') + ', ' + plural(moments.length, 'Homework moment', 'Homework moments') + ', ' + plural(reflections.filter(function (r) { return r.type === 'reflection' && r.status === 'done'; }).length, 'reflection', 'reflections') + ' (' + formatSize(blob.size) + ').';
  } catch (error) {
    console.error('Backup failed:', error);
    message = "Couldn't make the backup. Your device storage may be full.";
  }
  busy = false;
  render();
}

// ---- 2. Read and check a backup file (nothing is changed yet) ----
function cleanNote(raw) {
  if (!raw || typeof raw.id !== 'string' || raw.id === '' || raw.id.length > 100) {
    return null;
  }
  const number = function (value, fallback) { return Number.isFinite(value) ? value : fallback; };
  const note = {
    id: raw.id,
    title: typeof raw.title === 'string' ? raw.title.slice(0, 500) : '',
    body: typeof raw.body === 'string' ? raw.body : '',
    format: raw.format === 'html' ? 'html' : 'text',
    createdAt: number(raw.createdAt, 0),
    updatedAt: number(raw.updatedAt, 0),
    deleted: raw.deleted === true,
    kind: raw.kind === 'volume' || raw.kind === 'book' ? raw.kind : 'script',      // what it is: a script, a volume or a book
    parentId: typeof raw.parentId === 'string' && raw.parentId.length <= 100 ? raw.parentId : null,   // the volume or book that holds it
    order: number(raw.order, 0)
  };
  if (typeof raw.trashedWith === 'string' && raw.trashedWith.length <= 100) {
    note.trashedWith = raw.trashedWith;                             // went to the trash together with this book or volume
  }
  if (raw.refs && typeof raw.refs === 'object') {                   // the "only here" references of this note
    const refs = {};
    Object.keys(raw.refs).forEach(function (id) {
      if (/^[A-Za-z0-9-]{8,64}$/.test(id) && typeof raw.refs[id] === 'string') {
        refs[id] = raw.refs[id].slice(0, 2000);
      }
    });
    note.refs = refs;
  }
  if (note.format === 'html' && typeof raw.html === 'string') {
    note.html = sanitizeHtml(raw.html);                             // the same safety cleaning as when a note is opened
  } else {
    note.format = 'text';
  }
  if (note.deleted) {
    note.deletedAt = number(raw.deletedAt, note.updatedAt);
  }
  if (raw.purged === true) {
    note.purged = true;
  }
  return note;
}

function cleanGlossaryEntry(raw) {
  if (!raw || typeof raw.key !== 'string' || raw.key === '' || raw.key.length > 200 || typeof raw.text !== 'string') {
    return null;
  }
  return {
    id: 'w:' + raw.key,
    key: raw.key,
    term: typeof raw.term === 'string' ? raw.term.slice(0, 120) : raw.key,
    text: raw.text.slice(0, 2000),
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : 0,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0
  };
}

function cleanMoment(raw) {
  if (!raw || typeof raw.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.day) || typeof raw.text !== 'string' || raw.text.trim() === '') {
    return null;
  }
  return {
    id: 'm:' + raw.day,
    day: raw.day,
    text: raw.text.slice(0, 20000),
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : 0,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0
  };
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

// A reflection, or a set of questions, from a backup file.
function cleanReflection(raw) {
  if (!raw || typeof raw.kind !== 'string' || ['week', 'month', 'year'].indexOf(raw.kind) < 0) {
    return null;
  }
  const updatedAt = Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0;
  if (raw.type === 'questions') {
    const list = (Array.isArray(raw.list) ? raw.list : []).map(function (q) { return cleanText(q, 200).trim(); }).filter(Boolean).slice(0, 10);
    return list.length ? { id: 'q:' + raw.kind, type: 'questions', kind: raw.kind, list: list, updatedAt: updatedAt } : null;
  }
  if (raw.type !== 'reflection' || typeof raw.key !== 'string' || !/^[0-9-]{4,10}$/.test(raw.key) ||
      typeof raw.start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.start) || typeof raw.end !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.end)) {
    return null;
  }
  return {
    id: 'r:' + raw.kind + ':' + raw.key,
    type: 'reflection',
    kind: raw.kind,
    key: raw.key,
    start: raw.start,
    end: raw.end,
    status: ['draft', 'done', 'skipped'].indexOf(raw.status) >= 0 ? raw.status : 'draft',
    answers: (Array.isArray(raw.answers) ? raw.answers : []).slice(0, 10).map(function (e) { return { q: cleanText(e && e.q, 200), a: cleanText(e && e.a, 10000) }; }),
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : 0,
    updatedAt: updatedAt
  };
}

function cleanPhoto(raw) {
  if (!raw || typeof raw.id !== 'string' || typeof raw.data !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(raw.data)) {
    return null;                                                    // only ordinary picture data is accepted
  }
  return {
    id: raw.id,
    name: typeof raw.name === 'string' ? raw.name.slice(0, 24) : 'My photo',
    width: Number.isFinite(raw.width) ? raw.width : 0,
    height: Number.isFinite(raw.height) ? raw.height : 0,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    data: raw.data
  };
}

async function readBackupFile(file) {
  message = '';
  pending = null;
  if (file.size > MAX_FILE_BYTES) {
    message = 'That file is too big to be a Beyond backup.';
    render();
    return;
  }
  busy = true;
  message = 'Reading the file...';
  render();
  try {
    const data = JSON.parse(await file.text());
    if (!data || data.app !== FORMAT_NAME || !Array.isArray(data.notes)) {
      throw new Error('not-beyond');
    }
    if (!Number.isFinite(data.version) || data.version > FORMAT_VERSION) {
      throw new Error('too-new');
    }
    const notes = data.notes.map(cleanNote).filter(Boolean);
    const photos = (Array.isArray(data.photos) ? data.photos : []).map(cleanPhoto).filter(Boolean);
    const glossary = (Array.isArray(data.glossary) ? data.glossary : []).map(cleanGlossaryEntry).filter(Boolean);
    const moments = (Array.isArray(data.moments) ? data.moments : []).map(cleanMoment).filter(Boolean);
    const reflections = (Array.isArray(data.reflections) ? data.reflections : []).map(cleanReflection).filter(Boolean);
    pending = {
      notes: notes,
      photos: photos,
      glossary: glossary,
      moments: moments,
      reflections: reflections,
      settings: data.settings && typeof data.settings === 'object' ? data.settings : {},
      savedAt: Number.isFinite(data.savedAt) ? data.savedAt : null,
      withSettings: true
    };
    message = '';
  } catch (error) {
    message = error.message === 'too-new'
      ? 'That backup was made by a newer version of Beyond. Update the app first.'
      : "That doesn't look like a Beyond backup file.";
  }
  busy = false;
  render();
}

// ---- 3. Restore (merge) ----
async function restore() {
  if (!pending || busy) {
    return;
  }
  busy = true;
  message = 'Restoring...';
  render();
  const job = pending;
  try {
    const records = [];
    for (const photo of job.photos) {
      records.push({ id: photo.id, name: photo.name, width: photo.width, height: photo.height, createdAt: photo.createdAt, blob: await dataUrlToBlob(photo.data) });
    }
    const photosAdded = await mergeImages(records);                 // photos first, so a restored atmosphere can find its picture
    const result = await mergeNotes(job.notes);
    await mergeGlossary(job.glossary);
    await mergeMoments(job.moments);
    await mergeReflections(job.reflections);

    if (job.withSettings) {
      const s = job.settings;
      if (s.atmosphere && typeof s.atmosphere === 'object') {
        writeSetting(SETTING_KEYS.atmosphere, s.atmosphere);
        try { localStorage.removeItem('beyond-atmosphere-vars'); } catch (error) { /* ignore */ }   // the finished variables are made again on reload
      }
      if (s.layout && typeof s.layout === 'object') {
        writeSetting(SETTING_KEYS.layout, normaliseLayout(s.layout));
      }
      // Profile: only fills an EMPTY profile (a new device). A profile you already have here is never overwritten.
      const mine = getProfile();
      if (s.profile && typeof s.profile === 'object' && !mine.name && !mine.title && !mine.email) {
        setProfile(normaliseProfile(s.profile));
      }
      // Writing days: both lists are joined, so the logo you earned is never lost
      if (s.days && typeof s.days === 'object') {
        const have = getDaysData();
        const theirs = Array.isArray(s.days.days) ? s.days.days : [];
        setDaysData({ days: have.days.concat(theirs), earned: have.earned || s.days.earned === true });
      }
      const current = readSetting(SETTING_KEYS.today);
      if (s.today && s.today.day === new Date().toDateString() && Number.isFinite(s.today.words) && (!current || current.day !== s.today.day || s.today.words > current.words)) {
        writeSetting(SETTING_KEYS.today, { day: s.today.day, words: s.today.words });
      }
    }
    pending = null;
    message = 'Restored: ' + plural(result.added, 'note', 'notes') + ' added, ' + plural(result.updated, 'note', 'notes') + ' updated, ' +
      plural(photosAdded, 'photo', 'photos') + ' added. Reloading...';
    busy = false;
    render();
    setTimeout(function () { location.reload(); }, 1400);           // a fresh start, so the lists, the open note and the look are all current
    return;
  } catch (error) {
    console.error('Restore failed:', error);
    message = "Couldn't restore that backup. Nothing was changed, or only part of it was; you can try again safely.";
  }
  busy = false;
  render();
}

// ---- 4. The section in the panel ----
const fileInput = document.createElement('input');                  // a hidden file chooser for "Restore from a backup"
fileInput.type = 'file';
fileInput.accept = '.json,application/json';
fileInput.hidden = true;
document.body.append(fileInput);
fileInput.addEventListener('change', function () {
  const file = fileInput.files && fileInput.files[0];
  fileInput.value = '';                                             // so choosing the same file again still triggers "change"
  if (file) {
    readBackupFile(file);
  }
});

function button(label, className, onClick, disabled) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = label;
  element.disabled = Boolean(disabled);
  element.addEventListener('click', onClick);
  return element;
}

function paragraph(text, className) {
  const p = document.createElement('p');
  p.className = className;
  p.textContent = text;
  return p;
}

function render() {
  if (!container) {
    return;
  }
  const focusedId = document.activeElement && container.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  container.replaceChildren();

  const title = document.createElement('h3');
  title.className = 'option-group-title';
  title.textContent = 'Backup';
  container.append(title);
  container.append(paragraph('Your writing lives only on this device. A backup file is your safety copy. It holds your notes, trash, photos, glossary, Homework For Life moments and reflections, and settings, and it is never uploaded anywhere.', 'option-group-hint'));
  container.append(paragraph(lastBackupText(), 'option-group-hint backup-last'));

  if (pending) {
    const box = document.createElement('div');
    box.className = 'backup-confirm';
    const when = pending.savedAt ? ' saved on ' + new Date(pending.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    box.append(paragraph('This backup' + when + ' has ' + describeNotes(pending.notes) + ', ' + plural(pending.photos.length, 'photo', 'photos') + ', ' + plural(pending.glossary.length, 'glossary word', 'glossary words') + ', ' + plural(pending.moments.length, 'Homework moment', 'Homework moments') + ' and ' + plural(pending.reflections.filter(function (r) { return r.type === 'reflection' && r.status === 'done'; }).length, 'reflection', 'reflections') + '.', 'backup-summary'));
    box.append(paragraph('Nothing on this device is deleted. Notes you do not have are added; if a note is in both, the newer edit is kept.', 'option-group-hint'));

    const label = document.createElement('label');
    label.className = 'backup-check';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = pending.withSettings;
    checkbox.addEventListener('change', function () { pending.withSettings = checkbox.checked; });
    label.append(checkbox, document.createTextNode(' Also restore my atmosphere and layout choices'));
    box.append(label);

    const actions = document.createElement('div');
    actions.className = 'backup-actions';
    const go = button('Restore', 'backup-button backup-primary', restore, busy);
    go.dataset.id = 'restore';
    const cancel = button('Cancel', 'backup-button', function () { pending = null; message = ''; render(); }, busy);
    cancel.dataset.id = 'cancel';
    actions.append(go, cancel);
    box.append(actions);
    container.append(box);
  } else {
    const actions = document.createElement('div');
    actions.className = 'backup-actions';
    const save = button('Save a backup', 'backup-button backup-primary', makeBackup, busy);
    save.dataset.id = 'save';
    const load = button('Restore from a backup', 'backup-button', function () { fileInput.click(); }, busy);
    load.dataset.id = 'load';
    actions.append(save, load);
    container.append(actions);
  }

  if (message) {
    const line = paragraph(message, 'option-group-hint backup-message');
    line.setAttribute('role', 'status');                            // screen readers announce it
    container.append(line);
  }
  if (focusedId) {
    const again = container.querySelector('[data-id="' + focusedId + '"]');
    if (again && !again.disabled) {
      again.focus();                                                // the section was redrawn, so give the focus back
    }
  }
}

// atmosphere-picker.js calls this each time it draws the panel
export function buildBackupSection() {
  container = document.createElement('section');
  container.className = 'option-group backup-section';
  render();
  return container;
}