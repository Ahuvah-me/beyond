// marks.js - the two little drawings Beyond uses as its logo. Both are original SVG drawings (not copied from anywhere).
//   "inkwell": a quill resting in an ink pot. This is the STARTING mini logo (and the one you see after a long break).
//   "logo":    a quill with a falling drop of ink. This is the Beyond logo, and the mini logo you earn after 10 writing days.
// They draw with "currentColor" (the text colour of wherever they sit) and the atmosphere's accent colour for the ink,
// so they look right in every atmosphere, light or dark.

const INKWELL = `
<svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true" focusable="false">
  <path d="M17 17.5C17.4 11 21.6 5.6 28 3.2C27.8 9.6 23.8 15.2 17 17.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M17 17.5C19.4 13.6 22.6 9.8 26.4 5.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M12.6 18V15.6C12.6 14.9 13.1 14.4 13.8 14.4H18.2C18.9 14.4 19.4 14.9 19.4 15.6V18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M10.6 18H21.4C23.6 18 25.2 19.6 25.2 21.8V24.4C25.2 26.6 23.6 28.2 21.4 28.2H10.6C8.4 28.2 6.8 26.6 6.8 24.4V21.8C6.8 19.6 8.4 18 10.6 18Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M7.1 23.2C9.6 22.2 11.6 24.2 16 23.4C20.4 22.6 22.4 21.8 24.9 23.2V24.4C24.9 26.4 23.4 27.9 21.4 27.9H10.6C8.6 27.9 7.1 26.4 7.1 24.4Z" fill="var(--accent-colour, currentColor)" stroke="none"/>
</svg>`;

const LOGO = `
<svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true" focusable="false">
  <path d="M8.2 22.4C8.6 14.4 14.8 7.2 26.6 4.6C26.2 14 19.6 21.4 8.2 22.4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M8.2 22.4C12.8 17.4 18.2 11.6 23.6 7.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M11.4 16.2L16.6 17.8M14.4 12.8L19.4 14.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>
  <path d="M8.2 22.4L5.4 25.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M7.6 29.2C5.9 29.2 4.7 28 4.7 26.5C4.7 25.1 6.3 23.5 7.6 21.9C8.9 23.5 10.5 25.1 10.5 26.5C10.5 28 9.3 29.2 7.6 29.2Z" fill="var(--accent-colour, currentColor)" stroke="none" transform="translate(1.3 -0.4)"/>
</svg>`;

export const MARKS = { inkwell: INKWELL, logo: LOGO };

// Put one of the drawings into an element
export function drawMark(element, name) {
  if (!element || element.dataset.mark === name) {
    return;
  }
  element.dataset.mark = name;
  element.innerHTML = MARKS[name] || MARKS.inkwell;                // fixed text written above, never user text
}

// The same logo as a small stand-alone picture for the browser tab (fixed colours: a tab has no atmosphere)
export const FAVICON = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
  '<rect width="32" height="32" rx="7" fill="#f6efe2"/>' +
  '<g transform="translate(2 1)">' + LOGO.replace(/<svg[^>]*>|<\/svg>/g, '').replace(/currentColor/g, '#3b2f22').replace(/var\(--accent-colour, #3b2f22\)/g, '#8a5a22') + '</g></svg>'
);