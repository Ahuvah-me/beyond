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

export const GOALS = [0, 100, 250, 500, 1000];            // daily word goals (0 = no goal)
export const SPRINTS = [10, 15, 25];                      // sprint lengths in minutes

export const DEFAULT_LAYOUT = { page: 'full', prompt: 'on', strip: 'on', goal: 0, sprint: 15 };   // what a first-time visitor gets
// Fill in anything missing or unknown, so damaged saved data can never break the app
export function normaliseLayout(saved) {
  const page = saved && PAGE_SIZES.some(function (size) { return size.id === saved.page; }) ? saved.page : DEFAULT_LAYOUT.page;
  const prompt = saved && saved.prompt === 'off' ? 'off' : 'on';   // anything other than "off" means on
  const strip = saved && saved.strip === 'off' ? 'off' : 'on';
  const goal = saved && GOALS.includes(Number(saved.goal)) ? Number(saved.goal) : DEFAULT_LAYOUT.goal;          // Number() so "250" and 250 both work
  const sprint = saved && SPRINTS.includes(Number(saved.sprint)) ? Number(saved.sprint) : DEFAULT_LAYOUT.sprint;
  return { page: page, prompt: prompt, strip: strip, goal: goal, sprint: sprint };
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
  document.documentElement.dataset.strip = layout.strip;            // and the top strip
  document.dispatchEvent(new CustomEvent('beyond:layout'));         // tells other files (the picker) that the layout changed
}

// Change the layout: apply it AND remember it
export function setLayout(layout) {
  const clean = normaliseLayout(layout);
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(clean));   // save FIRST, because applyLayout announces the change and listeners read the saved value
  } catch (error) {
    // Storage can be blocked. The layout still works for this visit.
  }
  applyLayout(clean);
  return clean;
}

// Start-up: apply what was saved
export function startLayout() {
  const layout = loadLayout();
  applyLayout(layout);
  return layout;
}