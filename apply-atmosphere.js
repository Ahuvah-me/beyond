// apply-atmosphere.js - puts a chosen atmosphere onto the page, and remembers it.
// atmospheres.js decides WHAT the variables are; this file is the only one that changes the page.

// Bring in the recipe tools from atmospheres.js
import { resolveAtmosphere, normaliseChoice } from './atmospheres.js';

// The two names under which we save things in the browser's small storage
const CHOICE_KEY = 'beyond-atmosphere';           // the person's choice, e.g. which palette and image
const CACHE_KEY = 'beyond-atmosphere-vars';       // the finished CSS variables, so index.html can apply them instantly

// ---- 1. Read the saved choice (or the default if there is none, or it is damaged) ----
export function loadChoice() {
  try {
    const raw = localStorage.getItem(CHOICE_KEY);           // the saved text, or null
    return normaliseChoice(raw ? JSON.parse(raw) : null);   // turn the text back into an object and fill any gaps
  } catch (error) {
    return normaliseChoice(null);                           // storage blocked or text damaged: use the default
  }
}

// ---- 2. Put a choice onto the page ----
export function applyChoice(choice) {
  const result = resolveAtmosphere(choice);                 // the recipe -> { variables, themeColour, limited }
  const style = document.documentElement.style;             // the style of the <html> element: variables set here reach everything
  Object.entries(result.variables).forEach(function (pair) {
    style.setProperty(pair[0], pair[1]);                    // pair = [name, value], e.g. ['--page-background', '#f6f1e7']
  });
  const themeMeta = document.querySelector('meta[name="theme-color"]');   // the tag that colours the phone's browser bar
  if (themeMeta) {
    themeMeta.setAttribute('content', result.themeColour);
  }
  return result;
}

// ---- 3. Save a choice, plus the finished variables for instant loading next time ----
function saveChoice(choice, result) {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify(choice));   // objects are saved as text with JSON.stringify
    localStorage.setItem(CACHE_KEY, JSON.stringify({ variables: result.variables, themeColour: result.themeColour }));
  } catch (error) {
    // Storage can be blocked. The atmosphere still works for this visit, so we ignore the error.
  }
}

// ---- 4. Change the atmosphere: apply it AND remember it (the picker will call this) ----
export function setAtmosphere(choice) {
  const clean = normaliseChoice(choice);                    // never trust the input: fill any gaps
  const result = applyChoice(clean);
  saveChoice(clean, result);
  return result;
}

// ---- 5. Start-up: apply what was saved ----
export function startAtmosphere() {
  const choice = loadChoice();
  const result = applyChoice(choice);
  saveChoice(choice, result);                               // refresh the saved variables, in case the recipes were improved
  return result;
}