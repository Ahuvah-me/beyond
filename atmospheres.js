// atmospheres.js - the recipes for Beyond's atmospheres, as plain data, plus small helper functions.
// This file never touches the page. Step 4 will read these recipes and apply them.

// ---- 1. The palettes (each one has a "surround" layer and a "paper" layer) ----
export const PALETTES = [
  {
    id: 'paper',                                    // a short code used when we save the choice
    name: 'Paper',                                  // the name people will see
    surround: {                                     // LAYER 1: around you
      page: '#f6f1e7',                              // behind everything
      sidebar: '#efe7d6',                           // the side panel
      surface: '#fffdf8',                           // search box, round buttons, pop-up boxes
      active: '#f1e3cf',                            // the note that is open
      text: '#2b2620',                              // main text
      soft: '#6b6355',                              // quiet text
      line: '#e4dccb',                              // thin borders
      accent: '#8a5a2b',                            // the main button
      accentText: '#ffffff',                        // text on the main button
      error: '#b3261e',                             // something went wrong
      errorText: '#ffffff'                          // text on a red button
    },
    paper: {                                        // LAYER 2: your page
      background: '#fffdf8',                        // the paper itself
      text: '#2b2620',                              // what you write
      soft: '#6b6355',                              // word count, placeholders
      line: '#e4dccb',                              // the paper's border
      accent: '#8a5a2b',                            // cursor and selection
      error: '#b3261e'                              // "Couldn't save"
    }
  },
  {
    id: 'midnight-study',
    name: 'Midnight Study',
    surround: { page: '#12161c', sidebar: '#171c24', surface: '#1c222b', active: '#322f2c', text: '#e8e4da', soft: '#9aa3ad', line: '#2d3541', accent: '#d9a35f', accentText: '#1a1208', error: '#ff8a80', errorText: '#1a0b0a' },
    paper: { background: '#1c222b', text: '#e8e4da', soft: '#9aa3ad', line: '#2d3541', accent: '#d9a35f', error: '#ff8a80' }
  },
  {
    id: 'savannah-dusk',
    name: 'Savannah Dusk',
    surround: { page: '#f0dcc6', sidebar: '#e8cfb4', surface: '#fbf1e4', active: '#dfbca0', text: '#3a2418', soft: '#644837', line: '#dcbfa2', accent: '#a84a22', accentText: '#ffffff', error: '#a8211a', errorText: '#ffffff' },
    paper: { background: '#fbf1e4', text: '#3a2418', soft: '#644837', line: '#dcbfa2', accent: '#a84a22', error: '#a8211a' }
  },
  {
    id: 'rainy-window',
    name: 'Rainy Window',
    surround: { page: '#e3e9ee', sidebar: '#d8e0e7', surface: '#f7f9fb', active: '#c1ceda', text: '#1f2a33', soft: '#495762', line: '#c5d0d9', accent: '#35618a', accentText: '#ffffff', error: '#b3261e', errorText: '#ffffff' },
    paper: { background: '#f7f9fb', text: '#1f2a33', soft: '#495762', line: '#c5d0d9', accent: '#35618a', error: '#b3261e' }
  },
  {
    id: 'quiet-garden',
    name: 'Quiet Garden',
    surround: { page: '#e6eadb', sidebar: '#dbe2cc', surface: '#f9faf3', active: '#c6d2b8', text: '#232b1d', soft: '#4f5a45', line: '#c9d2b8', accent: '#47723a', accentText: '#ffffff', error: '#a8211a', errorText: '#ffffff' },
    paper: { background: '#f9faf3', text: '#232b1d', soft: '#4f5a45', line: '#c9d2b8', accent: '#47723a', error: '#a8211a' }
  },
  {
    id: 'lamplight',
    name: 'Lamplight',
    surround: { page: '#1b1510', sidebar: '#231b14', surface: '#2a2118', active: '#3d2e1e', text: '#f1e6d3', soft: '#b8a88f', line: '#40342a', accent: '#e0a458', accentText: '#1f1405', error: '#ff9a8f', errorText: '#1a0b0a' },
    paper: { background: '#2a2118', text: '#f1e6d3', soft: '#b8a88f', line: '#40342a', accent: '#e0a458', error: '#ff9a8f' }
  }
];
// ---- 2. The images (more are added in the next step) ----
// "where" says which layer uses it: 'paper' = the picture layer on the paper, 'lines' = ruled lines on the writing box.
export const SURROUND_IMAGES = [
  { id: 'none', name: 'None', css: 'none', size: 'cover' },
  { id: 'dusk-sky', name: 'Dusk sky', css: 'linear-gradient(180deg, #2b3a67 0%, #8d5a7a 45%, #f2a65a 100%)', size: 'cover' }
];

export const PAPER_IMAGES = [
  { id: 'none', name: 'Plain', where: 'paper', css: 'none', size: 'auto', position: '0 0', repeat: 'repeat', colour: '#808080' },
  { id: 'ruled', name: 'Ruled lines', where: 'lines', css: 'repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--writing-line) - 1px), color-mix(in srgb, var(--paper-soft-colour) 40%, transparent) calc(var(--writing-line) - 1px), color-mix(in srgb, var(--paper-soft-colour) 40%, transparent) var(--writing-line))', size: 'auto', position: '0 0', repeat: 'repeat', colour: '#808080' },
  { id: 'sunrise', name: 'Sunrise glow', where: 'paper', css: 'linear-gradient(to top, rgb(240, 150, 80), transparent 55%)', size: '100% 100%', position: '0 0', repeat: 'no-repeat', colour: '#f09650' }
];

// ---- 3. How strong an image is drawn (0 = invisible, 1 = full) ----
const SURROUND_STRENGTHS = { soft: 0.4, clear: 0.7, bold: 1 };      // around you: nothing long is read here, so it can be strong
const PAPER_STRENGTHS = { soft: 0.25, clear: 0.45, bold: 0.6 };    // on the paper: lower, because words sit on top

// ---- 4. What a person's choice looks like (this is what we will save) ----
export const DEFAULT_CHOICE = {
  surround: { palette: 'paper', image: 'none', strength: 'bold' },
  page: { palette: 'paper', image: 'none', strength: 'clear' }
};

// Fill in anything missing, so old or damaged saved data can never break the app.
export function normaliseChoice(saved) {
  const surround = (saved && saved.surround) || {};                  // the saved surround part, or an empty object
  const page = (saved && saved.page) || {};                          // the saved page part, or an empty object
  return {
    surround: { ...DEFAULT_CHOICE.surround, ...surround },           // "..." copies every field; later ones win
    page: { ...DEFAULT_CHOICE.page, ...page }
  };
}
// ---- 5. Colour maths (for readability checks) ----
function hexToRgb(hex) {
  const h = hex.replace('#', '');                                    // "#2b2620" -> "2b2620"
  return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); });   // read each pair as a number 0 to 255
}

function luminance(hex) {                                            // how bright a colour looks to the eye (0 to 1)
  const parts = hexToRgb(hex).map(function (v) {
    const c = v / 255;                                               // 0 to 1
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);   // the standard WCAG formula
  });
  return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];  // the eye is most sensitive to green
}

export function contrastRatio(a, b) {                                // 1 = identical, 21 = black on white
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function mixColours(a, b, amount) {                                  // amount 0 = all a, 1 = all b
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  const mixed = ra.map(function (v, i) { return Math.round(v * (1 - amount) + rb[i] * amount); });
  return '#' + mixed.map(function (v) { return v.toString(16).padStart(2, '0'); }).join('');
}

function isDark(hex) {
  return luminance(hex) < 0.18;                                      // below this a colour reads as "dark"
}

// ---- 6. Keep words readable: lower the image strength until text on top still passes 7 to 1 ----
export function limitPaperStrength(paperColours, image, wanted) {
  if (image.where !== 'paper' || image.css === 'none') {
    return wanted;                                                   // no picture on the paper: nothing to limit
  }
  let strength = wanted;
  // worst case: the picture's colour fully covers the spot behind a letter
  while (strength > 0.1 && contrastRatio(paperColours.text, mixColours(paperColours.background, image.colour, strength)) < 7) {
    strength = Math.round((strength - 0.05) * 100) / 100;            // step down 5% at a time (rounded to avoid 0.30000000000000004)
  }
  return strength;
}
// ---- 7. Find an item by its id, or fall back to the first one ----
function findById(list, id) {
  return list.find(function (item) { return item.id === id; }) || list[0];
}

// ---- 8. Turn a choice into the CSS variables the page understands ----
export function resolveAtmosphere(rawChoice) {
  const choice = normaliseChoice(rawChoice);
  const s = findById(PALETTES, choice.surround.palette).surround;    // the colours around you
  const p = findById(PALETTES, choice.page.palette).paper;           // the colours of the paper
  const sImage = findById(SURROUND_IMAGES, choice.surround.image);
  const pImage = findById(PAPER_IMAGES, choice.page.image);
  const wanted = PAPER_STRENGTHS[choice.page.strength] || PAPER_STRENGTHS.clear;
  const paperStrength = limitPaperStrength(p, pImage, wanted);

  const variables = {
    '--page-background': s.page,
    '--sidebar-background': s.sidebar,
    '--surface-background': s.surface,
    '--active-background': s.active,
    '--text-colour': s.text,
    '--soft-text-colour': s.soft,
    '--line-colour': s.line,
    '--accent-colour': s.accent,
    '--accent-text-colour': s.accentText,
    '--error-colour': s.error,
    '--error-text-colour': s.errorText,
    '--paper-background': p.background,
    '--paper-text-colour': p.text,
    '--paper-soft-colour': p.soft,
    '--paper-line-colour': p.line,
    '--paper-accent-colour': p.accent,
    '--paper-error-colour': p.error,
    '--surround-image': sImage.css,
    '--surround-size': sImage.size,
    '--surround-opacity': String(SURROUND_STRENGTHS[choice.surround.strength] || 1),
    '--paper-image': pImage.where === 'paper' ? pImage.css : 'none',
    '--paper-size': pImage.size,
    '--paper-position': pImage.position,
    '--paper-repeat': pImage.repeat,
    '--paper-opacity': String(paperStrength),
    '--lines-image': pImage.where === 'lines' ? pImage.css : 'none',
    '--surround-colour-scheme': isDark(s.page) ? 'dark' : 'light',   // makes scrollbars and form controls match
    '--paper-colour-scheme': isDark(p.background) ? 'dark' : 'light'
  };

  return {
    variables: variables,                                            // the map of CSS variables
    themeColour: s.page,                                             // for the phone's browser bar (step 4)
    limited: paperStrength < wanted                                  // true when we had to weaken the image
  };
}

// ---- 9. A self-check: every palette must be readable. Returns a list of problems (empty = all good) ----
export function auditPalettes() {
  const problems = [];
  PALETTES.forEach(function (palette) {
    const s = palette.surround;
    const p = palette.paper;
    const checks = [                                                 // [label, text colour, background, minimum ratio]
      ['text on page', s.text, s.page, 7], ['text on sidebar', s.text, s.sidebar, 7],
      ['text on surface', s.text, s.surface, 7], ['text on active note', s.text, s.active, 7],
      ['soft on page', s.soft, s.page, 4.5], ['soft on sidebar', s.soft, s.sidebar, 4.5],
      ['soft on surface', s.soft, s.surface, 4.5], ['soft on active note', s.soft, s.active, 4.5],
      ['button text', s.accentText, s.accent, 4.5], ['error on surface', s.error, s.surface, 4.5],
      ['error button text', s.errorText, s.error, 4.5],
      ['paper text', p.text, p.background, 7], ['paper soft', p.soft, p.background, 4.5],
      ['paper error', p.error, p.background, 4.5], ['cursor on paper', p.accent, p.background, 3]
    ];
    checks.forEach(function (check) {
      const ratio = contrastRatio(check[1], check[2]);
      if (ratio < check[3]) {
        problems.push(palette.name + ': ' + check[0] + ' is ' + ratio.toFixed(1) + ' (needs ' + check[3] + ')');
      }
    });
  });
  return problems;
}