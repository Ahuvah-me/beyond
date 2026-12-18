// layout.js - remembers and applies the page layout (how big the paper is).
// It is separate from the atmosphere: an atmosphere is how the room LOOKS, a layout is how the page is SHAPED.

const LAYOUT_KEY = 'beyond-layout';                       // the name under which the choice is saved in the browser

// The four page sizes a person can pick. The CSS (style.css) decides what each one means.
export const PAGE_SIZES = [
  { id: 'full', name: 'Full' },                           // fills the whole area, as before
  { id: 'centred', name: 'Centred' },                     // a comfortable reading width in the middle
  { id: 'narrow', name: 'Narrow' },                       // a slim page
  { id: 'compact', name: 'Compact' }                      // centred AND shorter, like a sheet lying on a desk
];

export const DEFAULT_LAYOUT = { page: 'centred', prompt: 'on' };   // what a first-time visitor gets (the prompt bar is shown)
// Fill in anything missing or unknown, so damaged saved data can never break the app
export function normaliseLayout(saved) {
  const page = saved && PAGE_SIZES.some(function (size) { return size.id === saved.page; }) ? saved.page : DEFAULT_LAYOUT.page;
  const prompt = saved && saved.prompt === 'off' ? 'off' : 'on';   // anything other than "off" means on
  return { page: page, prompt: prompt };
}

// Read the saved layout (or the default)
export function loadLayout() {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);          // the saved text, or null
    return normaliseLayout(raw ? JSON.parse(raw) : null);  // text -> object, then clean it
  } catch (error) {
    return normaliseLayout(null);                          // storage blocked or damaged: use the default
  }
}

// Put a layout on the page. The CSS reads the data-page attribute: :root[data-page="compact"] { ... }
function applyLayout(layout) {
  document.documentElement.dataset.page = layout.page;
  document.documentElement.dataset.prompt = layout.prompt;          // the CSS hides the prompt bar when this is "off"
  document.dispatchEvent(new CustomEvent('beyond:layout'));         // tells other files (the picker) that the layout changed
}

// Change the layout: apply it AND remember it
export function setLayout(layout) {
  const clean = normaliseLayout(layout);
  applyLayout(clean);
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(clean));
  } catch (error) {
    // Storage can be blocked. The layout still works for this visit.
  }
  return clean;
}

// Start-up: apply what was saved
export function startLayout() {
  const layout = loadLayout();
  applyLayout(layout);
  return layout;
}