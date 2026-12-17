// apply-atmosphere.js - puts a chosen atmosphere onto the page, and remembers it.
// atmospheres.js decides WHAT the variables are; this file is the only one that changes the page.

// Bring in the recipe tools from atmospheres.js, and the photo reader from storage.js
import { resolveAtmosphere, normaliseChoice, isPhotoId } from './atmospheres.js';
import { getImage } from './storage.js';
import { measurePhoto } from './photos.js';                  // measures how bright a photo is

// The two names under which we save things in the browser's small storage
const CHOICE_KEY = 'beyond-atmosphere';           // the person's choice, e.g. which palette and image
const CACHE_KEY = 'beyond-atmosphere-vars';       // the finished CSS variables, so index.html can apply them instantly

// Temporary addresses for the person's photos: { 'photo:abc': 'blob:http://...' }.
// They are made fresh each time the app opens, because they stop working when the page closes.
const photoUrls = {};

// What we measured about each photo (how bright it is): { 'photo:abc': { mean, lightHex, darkHex } }
const photoStats = {};
const measuring = {};                                       // photos being measured right now, so none is measured twice

// The last result of applying a choice, so other files (the picker) can read it
let lastResult = null;

// The choice currently shown (so a late-arriving photo never overwrites a newer choice)
let currentChoice = null;

// ---- 1. Read the saved choice (or the default if there is none, or it is damaged) ----
export function loadChoice() {
  try {
    const raw = localStorage.getItem(CHOICE_KEY);           // the saved text, or null
    return normaliseChoice(raw ? JSON.parse(raw) : null);   // turn the text back into an object and fill any gaps
  } catch (error) {
    return normaliseChoice(null);                           // storage blocked or text damaged: use the default
  }
}

// ---- 2. Photos: make a temporary address for a picture kept in the database ----
export function registerPhoto(record) {
  const id = 'photo:' + record.id;
  if (!photoUrls[id]) {
    photoUrls[id] = URL.createObjectURL(record.blob);       // an address like blob:http://... that points at the picture in memory
  }  if (!photoStats[id] && !measuring[id]) {                  // measure its brightness in the background
    measuring[id] = true;
    measurePhoto(record.blob).then(function (stats) {
      photoStats[id] = stats;                               // remember the measurement
      if (currentChoice) {
        applyChoice(currentChoice);                         // draw again now that we know how bright it is
      }
    }).catch(function () { /* could not measure: a full picture just falls back to the normal strengths */ });
  }
  return photoUrls[id];
}

export function getPhotoUrl(id) {
  return photoUrls[id] || null;
}

export async function loadPhotoUrl(id) {
  if (photoUrls[id]) {
    return photoUrls[id];                                   // already made
  }
  const record = await getImage(id.slice('photo:'.length)); // the database id is the part after "photo:"
  if (!record) {
    return null;                                            // the photo was deleted
  }
  return registerPhoto(record);
}

export function forgetPhoto(id) {
  if (photoUrls[id]) {
    URL.revokeObjectURL(photoUrls[id]);                     // free the memory the address was holding
    delete photoUrls[id];
  }  delete photoStats[id];                                    // its measurement is no longer needed
  delete measuring[id];
}

// ---- 3. Put a choice onto the page ----
export function applyChoice(choice) {
  currentChoice = choice;
  const result = resolveAtmosphere(choice, photoUrls, photoStats);   // the recipe -> { variables, themeColour, limited, paperStrength, full, tint }
  lastResult = result;                                      // keep it for getCurrentResult
  const style = document.documentElement.style;             // the style of the <html> element: variables set here reach everything
  Object.entries(result.variables).forEach(function (pair) {
    style.setProperty(pair[0], pair[1]);                    // pair = [name, value], e.g. ['--page-background', '#f6f1e7']
  });
  const themeMeta = document.querySelector('meta[name="theme-color"]');   // the tag that colours the phone's browser bar
  if (themeMeta) {
    themeMeta.setAttribute('content', result.themeColour);
  }
  document.dispatchEvent(new CustomEvent('beyond:atmosphere'));   // tells the picker to refresh its message
  return result;
}

// The result of the most recent apply (or null before the first one)
export function getCurrentResult() {
  return lastResult;
}

// ---- 4. Save a choice, plus the finished variables for instant loading next time ----
function saveChoice(choice) {
  // The instant-load copy is made WITHOUT photos: a photo's temporary address would be dead next time.
  // So on the next start the colours appear instantly and the photo follows a moment later.
  const plain = resolveAtmosphere(choice);
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify(choice));   // objects are saved as text with JSON.stringify
    localStorage.setItem(CACHE_KEY, JSON.stringify({ variables: plain.variables, themeColour: plain.themeColour }));
  } catch (error) {
    // Storage can be blocked. The atmosphere still works for this visit, so we ignore the error.
  }
}

// ---- 5. Change the atmosphere: apply it AND remember it (the picker will call this) ----
export function setAtmosphere(choice) {
  const clean = normaliseChoice(choice);                    // never trust the input: fill any gaps
  const result = applyChoice(clean);
  saveChoice(clean);
  return result;
}

// ---- 6. Start-up: apply what was saved ----
export function startAtmosphere() {
  const choice = loadChoice();
  const result = applyChoice(choice);                       // colours first, instantly
  saveChoice(choice);                                       // refresh the saved variables, in case the recipes were improved

  // If a photo is chosen, fetch it from the database, then draw the page again with it
  const wanted = [choice.surround.image, choice.page.image].filter(isPhotoId);
  if (wanted.length > 0) {
    Promise.all(wanted.map(loadPhotoUrl))
      .then(function () { applyChoice(currentChoice); })    // currentChoice, in case the person changed it meanwhile
      .catch(function () { /* the database could not be read: the page simply shows no photo */ });
  }
  return result;
}