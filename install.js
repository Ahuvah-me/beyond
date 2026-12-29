// install.js - makes Beyond installable and usable without internet, protects your notes, and reminds you to back up.
//
// WHAT IT DOES
//   1. Registers sw.js (the helper that keeps a copy of the app files, so Beyond opens offline).
//   2. Lets you install Beyond as an app (the "Install" button in your Profile box).
//   3. Asks the browser to keep your notes safe ("persistent storage") so they are not cleared when the device runs low on space.
//   4. Shows a gentle reminder to make a backup (at most once a day, and you can switch it off).
// WHY IT IS SAFE: none of this touches your notes. They live in IndexedDB, which works with or without any of the above.
// DEVELOPING: on Live Server (127.0.0.1) the offline helper is OFF, so you always see your latest edits.
//             To test offline mode there, type  localStorage.setItem('beyond-dev-sw','on')  in the Console and reload.

import { backupAgeDays, backupNow, lastBackupText } from './backup.js';
import { getDaysData, dayKey } from './mini-logo.js';

const DEV_KEY = 'beyond-dev-sw';             // 'on' = allow the offline helper on 127.0.0.1 (for testing only)
const REMIND_KEY = 'beyond-remind';          // 'off' = never remind me about backups
const REMIND_DAY_KEY = 'beyond-remind-day';  // the last day a reminder was shown (so it appears at most once a day)
const CACHE_NAME = 'beyond-shell-v1';        // must match sw.js
const FIRST_REMINDER_DAYS = 3;               // with no backup yet, remind after this many writing days
const REMIND_EVERY_DAYS = 7;                 // after a backup, remind when it is this old AND you have written since

let installPrompt = null;                    // the browser's "install" offer, kept until you press our button
let offlineState = 'checking';               // checking | ready | preparing | dev | unsupported | failed
let persisted = null;                        // true / false / null (unknown)

function read(key) {
  try { return localStorage.getItem(key); } catch (error) { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, value); } catch (error) { /* storage blocked: nothing to remember */ }
}
function isLocalAddress() {
  return ['localhost', '127.0.0.1', '[::1]'].indexOf(location.hostname) !== -1;
}
function isInstalled() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}
function announce() {
  document.dispatchEvent(new CustomEvent('beyond:install-state'));
  fillSlot();
}

// ---- 1. The offline helper ----
async function startOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    offlineState = 'unsupported';                                  // for example the file was opened straight from the disk
    return announce();
  }
  if (isLocalAddress() && read(DEV_KEY) !== 'on') {
    try {                                                          // clean up any helper left from an earlier test
      const found = await navigator.serviceWorker.getRegistrations();
      await Promise.all(found.map(function (item) { return item.unregister(); }));
      if (window.caches) {
        const names = await caches.keys();
        await Promise.all(names.filter(function (name) { return name.indexOf('beyond-shell-') === 0; }).map(function (name) { return caches.delete(name); }));
      }
    } catch (error) { /* nothing to clean */ }
    offlineState = 'dev';
    return announce();
  }
  try {
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    const cache = await caches.open(CACHE_NAME);
    offlineState = (await cache.match('index.html')) ? 'ready' : 'preparing';
  } catch (error) {
    console.error('Offline helper failed:', error);
    offlineState = 'failed';
  }
  announce();
}

// ---- 2. Install as an app ----
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();                                          // keep the offer for our own button
  installPrompt = event;
  announce();
});
window.addEventListener('appinstalled', function () {
  installPrompt = null;
  checkStorage(true);
  announce();
  toast('Beyond is installed. You can open it from your home screen or app list.', [], 7000);
});
async function runInstall() {
  if (!installPrompt) { return; }
  installPrompt.prompt();
  try { await installPrompt.userChoice; } catch (error) { /* closed without choosing */ }
  installPrompt = null;
  announce();
}

// ---- 3. Protect the notes ----
async function checkStorage(ask) {
  if (!navigator.storage || !navigator.storage.persisted) {
    persisted = null;
    return;
  }
  try {
    persisted = await navigator.storage.persisted();
    if (!persisted && ask && navigator.storage.persist) {
      persisted = await navigator.storage.persist();               // the browser decides; installed apps are usually allowed
    }
  } catch (error) {
    persisted = null;
  }
  announce();
}

// ---- 4. A small message at the bottom of the screen ----
let toastBox = null;
let toastTimer = null;
function toast(text, actions, hideAfter) {
  if (!toastBox) {
    toastBox = document.createElement('div');
    toastBox.className = 'toast';
    toastBox.setAttribute('role', 'status');
    toastBox.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastBox);
  }
  clearTimeout(toastTimer);
  toastBox.replaceChildren();
  const words = document.createElement('span');
  words.className = 'toast-text';
  words.textContent = text;
  toastBox.appendChild(words);
  (actions || []).forEach(function (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toast-button' + (action.primary ? ' toast-primary' : '');
    button.textContent = action.label;
    button.addEventListener('click', action.run);
    toastBox.appendChild(button);
  });
  toastBox.hidden = false;
  if (hideAfter) {
    toastTimer = setTimeout(hideToast, hideAfter);
  }
}
function hideToast() {
  clearTimeout(toastTimer);
  if (toastBox) { toastBox.hidden = true; }
}

// ---- 5. The backup reminder ----
function backupDue() {
  if (read(REMIND_KEY) === 'off' || read(REMIND_DAY_KEY) === dayKey()) {
    return false;
  }
  const days = getDaysData().days;
  const age = backupAgeDays();                                     // null = never made one
  if (age === null) {
    return days.length >= FIRST_REMINDER_DAYS;
  }
  if (age < REMIND_EVERY_DAYS) {
    return false;
  }
  const lastDay = dayKey(new Date(Date.now() - age * 86400000));
  return days.some(function (day) { return day > lastDay; });       // you have written since that backup
}
function maybeRemind() {
  if (document.visibilityState !== 'visible' || document.querySelector('dialog[open]') || !backupDue()) {
    return;
  }
  write(REMIND_DAY_KEY, dayKey());                                 // at most once a day, whatever you answer
  const age = backupAgeDays();
  const text = age === null
    ? 'You have not saved a backup yet. Your notes live only on this device.'
    : 'Your last backup was ' + age + ' days ago, and you have written since.';
  toast(text, [
    { label: 'Back up now', primary: true, run: async function () {
      hideToast();
      await backupNow();
      toast(lastBackupText() + ' The file is in your downloads.', [], 6000);
    } },
    { label: 'Later', run: hideToast }
  ]);
}

// ---- 6. The "Install and offline" box inside the Profile box ----
const OFFLINE_TEXT = {
  checking: 'Checking offline use...',
  ready: 'Ready: Beyond opens without internet. Your notes are saved on this device as you type.',
  preparing: 'Getting ready for offline use. Open the app once more while online.',
  dev: 'Offline mode is off on this test address, so you always see your latest edits.',
  unsupported: 'Offline use needs a secure web address (https). It is not available here.',
  failed: 'Offline use could not start in this browser.'
};

function line(text, className) {
  const item = document.createElement('p');
  item.className = className || 'install-line';
  item.textContent = text;
  return item;
}
function actionButton(label, run, primary) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button' + (primary ? ' button-primary' : '');
  button.textContent = label;
  button.addEventListener('click', run);
  return button;
}

function fillSlot() {
  const slot = document.getElementById('install-slot');
  if (!slot) {
    return;
  }
  const group = document.createElement('fieldset');
  group.className = 'profile-group install-group';
  const legend = document.createElement('legend');
  legend.textContent = 'Install and offline';
  group.appendChild(legend);

  if (isInstalled()) {
    group.appendChild(line('Beyond is installed on this device.'));
  } else if (installPrompt) {
    group.appendChild(line('Install Beyond as an app: its own icon, its own window, and it opens fast.'));
    group.appendChild(actionButton('Install Beyond', runInstall, true));
  } else {
    group.appendChild(line('To install Beyond: in Chrome, open the menu (three dots) and choose "Install app" or "Add to Home screen". On an iPhone: Share, then "Add to Home Screen".'));
  }

  group.appendChild(line(OFFLINE_TEXT[offlineState] || OFFLINE_TEXT.checking));

  if (persisted === true) {
    group.appendChild(line('Your notes are protected: the browser will not clear them when space runs low.'));
  } else if (persisted === false) {
    group.appendChild(line('The browser may clear your notes if the device runs very low on space. Installing the app helps. A backup is the real safety copy.'));
    group.appendChild(actionButton('Ask the browser to protect my notes', function () { checkStorage(true); }));
  }

  const label = document.createElement('label');
  label.className = 'profile-check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = read(REMIND_KEY) !== 'off';
  box.addEventListener('change', function () { write(REMIND_KEY, box.checked ? 'on' : 'off'); });
  label.append(box, document.createTextNode(' Remind me to back up (at most once a day, only when it is due)'));
  group.appendChild(label);

  slot.replaceChildren(group);
}
document.addEventListener('beyond:profile-open', fillSlot);

// ---- start ----
startOffline();
checkStorage(true);
setTimeout(maybeRemind, 6000);