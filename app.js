// app.js - the behaviour of Beyond (feature 1: the retractable side panel)

// ---- 1. Grab the elements we need, once, and give them names ----
const app = document.getElementById('app');                       // the big container
const toggleButton = document.getElementById('sidebar-toggle');   // the menu button
const backdrop = document.getElementById('backdrop');             // the dark sheet on phones

// matchMedia asks the browser "does this CSS media query match right now?"
// It is the JavaScript twin of the @media rule in style.css.
const phoneQuery = window.matchMedia('(max-width: 699px)');

// The name under which we save the choice in the browser's small storage
const STORAGE_KEY = 'beyond-sidebar-open';

// ---- 2. One function that opens or closes the panel ----
function setSidebarOpen(isOpen) {
  // classList.toggle(name, true) adds the class, toggle(name, false) removes it.
  // The panel is CLOSED when the class "sidebar-closed" is present, so we pass the opposite of isOpen.
  app.classList.toggle('sidebar-closed', !isOpen);

  // Tell screen readers whether the panel is open, and what the button will do next
  toggleButton.setAttribute('aria-expanded', String(isOpen));
  toggleButton.setAttribute('aria-label', isOpen ? 'Hide notes panel' : 'Show notes panel');

  // Remember the choice, but only on bigger screens.
  // On a phone the panel always starts closed so the writing is the first thing you see.
  if (!phoneQuery.matches) {
    try {
      localStorage.setItem(STORAGE_KEY, String(isOpen));
    } catch (error) {
      // Storage can be blocked (private windows, strict settings). The app must still work, so we ignore it.
    }
  }
}

// ---- 3. Decide how the page should start ----
function getStartingState() {
  if (phoneQuery.matches) {
    return false;                                  // phone: start closed
  }
  try {
    // Everything except an explicit "false" counts as open (so a first visit is open).
    return localStorage.getItem(STORAGE_KEY) !== 'false';
  } catch (error) {
    return true;
  }
}

// ---- 4. React to the user ----
// Clicking the menu button flips the current state
toggleButton.addEventListener('click', function () {
  const isClosedNow = app.classList.contains('sidebar-closed');
  setSidebarOpen(isClosedNow);                     // closed -> open, open -> closed
});

// On a phone, tapping the dark sheet closes the panel
backdrop.addEventListener('click', function () {
  setSidebarOpen(false);
});

// On a phone, the Escape key closes the panel too
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && phoneQuery.matches) {
    setSidebarOpen(false);
  }
});

// If the window is resized across the 700px line (rotating a tablet, say), reset to the right start
phoneQuery.addEventListener('change', function () {
  setSidebarOpen(getStartingState());
});

// ---- 5. Start up ----
setSidebarOpen(getStartingState());                // set the starting state with no animation...
requestAnimationFrame(function () {
  app.classList.add('animated');                   // ...then switch animations on for later clicks
});