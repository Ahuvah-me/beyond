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
  },
    {
    id: 'black',
    name: 'Black',
    surround: { page: '#000000', sidebar: '#0b0b0b', surface: '#141414', active: '#242424', text: '#f2f2f2', soft: '#a6a6a6', line: '#2e2e2e', accent: '#e6e6e6', accentText: '#0a0a0a', error: '#ff8a80', errorText: '#1a0b0a' },
    paper: { background: '#101010', text: '#f2f2f2', soft: '#a6a6a6', line: '#2e2e2e', accent: '#e6e6e6', error: '#ff8a80' }
  },
  {
    id: 'graphite',
    name: 'Graphite',
    surround: { page: '#1e2023', sidebar: '#25282c', surface: '#2b2f34', active: '#3a3f46', text: '#e9ebee', soft: '#b1b7bf', line: '#3c4148', accent: '#9fb8d6', accentText: '#0f1722', error: '#ff8a80', errorText: '#1a0b0a' },
    paper: { background: '#2b2f34', text: '#e9ebee', soft: '#b1b7bf', line: '#3c4148', accent: '#9fb8d6', error: '#ff8a80' }
  },
  {
    id: 'deep-ocean',
    name: 'Deep Ocean',
    surround: { page: '#0b1a2b', sidebar: '#102236', surface: '#14293f', active: '#1f3b57', text: '#e4eef8', soft: '#9db4cb', line: '#233f5c', accent: '#5cc8d7', accentText: '#04222a', error: '#ff8f85', errorText: '#1a0b0a' },
    paper: { background: '#14293f', text: '#e4eef8', soft: '#9db4cb', line: '#233f5c', accent: '#5cc8d7', error: '#ff8f85' }
  },
  {
    id: 'forest-night',
    name: 'Forest Night',
    surround: { page: '#0f1a14', sidebar: '#14231b', surface: '#193024', active: '#254634', text: '#e5f0e8', soft: '#9db8a6', line: '#28402f', accent: '#8fd19e', accentText: '#08200f', error: '#ff9a8f', errorText: '#1a0b0a' },
    paper: { background: '#193024', text: '#e5f0e8', soft: '#9db8a6', line: '#28402f', accent: '#8fd19e', error: '#ff9a8f' }
  },
  {
    id: 'plum-evening',
    name: 'Plum Evening',
    surround: { page: '#1a1220', sidebar: '#21172a', surface: '#291c34', active: '#3d2a4d', text: '#f0e8f5', soft: '#b8a6c4', line: '#3d2b4d', accent: '#d9a6f0', accentText: '#240d33', error: '#ff9a9a', errorText: '#1a0b0a' },
    paper: { background: '#291c34', text: '#f0e8f5', soft: '#b8a6c4', line: '#3d2b4d', accent: '#d9a6f0', error: '#ff9a9a' }
  },
  {
    id: 'rose-petal',
    name: 'Rose Petal',
    surround: { page: '#f8e8ea', sidebar: '#f1d9dd', surface: '#fdf4f5', active: '#e9c6cd', text: '#33191f', soft: '#68454d', line: '#e3c3c9', accent: '#a8324f', accentText: '#ffffff', error: '#a8211a', errorText: '#ffffff' },
    paper: { background: '#fdf4f5', text: '#33191f', soft: '#68454d', line: '#e3c3c9', accent: '#a8324f', error: '#a8211a' }
  },
  {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    surround: { page: '#ece8f6', sidebar: '#e1dbf0', surface: '#f8f6fd', active: '#cfc6e6', text: '#241d38', soft: '#4f4668', line: '#d2cae6', accent: '#5b3fa8', accentText: '#ffffff', error: '#a8211a', errorText: '#ffffff' },
    paper: { background: '#f8f6fd', text: '#241d38', soft: '#4f4668', line: '#d2cae6', accent: '#5b3fa8', error: '#a8211a' }
  },
  {
    id: 'honey-light',
    name: 'Honey Light',
    surround: { page: '#f7edc9', sidebar: '#efe2b3', surface: '#fcf6de', active: '#e6d391', text: '#33290c', soft: '#645217', line: '#e2d49d', accent: '#8a5d00', accentText: '#ffffff', error: '#a8211a', errorText: '#ffffff' },
    paper: { background: '#fcf6de', text: '#33290c', soft: '#645217', line: '#e2d49d', accent: '#8a5d00', error: '#a8211a' }
  },
  {
    id: 'sea-mint',
    name: 'Sea Mint',
    surround: { page: '#dff0ec', sidebar: '#d0e6e0', surface: '#f4fbf9', active: '#b8d9d1', text: '#12302b', soft: '#3d5f58', line: '#bcd8d1', accent: '#1f7a6b', accentText: '#ffffff', error: '#a8211a', errorText: '#ffffff' },
    paper: { background: '#f4fbf9', text: '#12302b', soft: '#3d5f58', line: '#bcd8d1', accent: '#1f7a6b', error: '#a8211a' }
  }
];
// ---- 2. The images ----
// Turns a piece of SVG drawing (a picture made of shapes, written as text) into a value CSS can use as a background.
function svg(markup) {
  return 'url("data:image/svg+xml,' + encodeURIComponent(markup) + '")';   // encodeURIComponent makes the text safe to put inside a web address
}

// "where" says which layer uses it: 'paper' = the picture layer on the paper, 'lines' = ruled lines on the writing box.
// "colour" is the picture's main colour, used to check that words stay readable on top of it.
export const SURROUND_IMAGES = [
  { id: 'none', name: 'None', css: 'none', size: 'cover' },
  { id: 'dusk-sky', name: 'Dusk sky', css: 'linear-gradient(180deg, #2b3a67 0%, #8d5a7a 45%, #f2a65a 100%)', size: 'cover' },
  { id: 'leaves', name: 'Leaves', size: '90px', css: svg('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90"><g fill="#3d6a3a"><ellipse cx="22" cy="24" rx="14" ry="6" transform="rotate(-35 22 24)"/><ellipse cx="68" cy="62" rx="14" ry="6" transform="rotate(35 68 62)"/><ellipse cx="70" cy="14" rx="9" ry="4" transform="rotate(20 70 14)"/><ellipse cx="18" cy="72" rx="9" ry="4" transform="rotate(-15 18 72)"/></g><g stroke="#cfe0c4" stroke-width="1" stroke-opacity=".7"><path d="M10 33l24-18M56 71l24-18M62 17l16-6M10 76l16-8"/></g></svg>') },
  { id: 'rain', name: 'Rain', size: '80px', css: svg('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><g stroke="#7f95a8" stroke-width="1.8" stroke-linecap="round"><path d="M10 6l-4 14M40 30l-4 14M64 10l-4 14M24 56l-4 14M58 58l-4 14"/></g></svg>') }
];

export const PAPER_IMAGES = [
  { id: 'none', name: 'Plain', where: 'paper', css: 'none', size: 'auto', position: '0 0', repeat: 'repeat', colour: '#808080' },
  { id: 'grain', name: 'Paper grain', where: 'paper', size: '160px', position: '0 0', repeat: 'repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .4  0 0 0 0 .35  0 0 0 0 .3  0 0 0 .9 0"/></filter><rect width="160" height="160" filter="url(#n)"/></svg>') },
  { id: 'linen', name: 'Linen', where: 'paper', size: '8px', position: '0 0', repeat: 'repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path d="M0 0h8M0 4h8" stroke="#808080" stroke-opacity=".7"/><path d="M0 0v8M4 0v8" stroke="#808080" stroke-opacity=".6"/></svg>') },
  { id: 'ruled', name: 'Ruled lines', where: 'lines', css: 'repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--writing-line) - 1px), color-mix(in srgb, var(--paper-soft-colour) 40%, transparent) calc(var(--writing-line) - 1px), color-mix(in srgb, var(--paper-soft-colour) 40%, transparent) var(--writing-line))', size: 'auto', position: '0 0', repeat: 'repeat', colour: '#808080' },
  { id: 'quill', name: 'Quill watermark', where: 'paper', size: 'min(55%, 240px)', position: 'center', repeat: 'no-repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M26 178C44 120 90 60 176 20c-6 48-30 90-74 116-16 10-36 18-54 22z" fill="#808080" fill-opacity=".6"/><path d="M26 178C70 120 120 70 176 20" fill="none" stroke="#808080" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="182" r="5" fill="#808080"/></svg>') },
  { id: 'acacia', name: 'Acacia at dusk', where: 'paper', size: 'auto 55%', position: 'right bottom', repeat: 'no-repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><g fill="#808080"><ellipse cx="200" cy="52" rx="82" ry="14"/><ellipse cx="150" cy="66" rx="48" ry="9"/><ellipse cx="250" cy="68" rx="40" ry="8"/><path d="M196 62c2 30 0 60-6 96h16c-4-34-4-64-4-96z"/><rect x="0" y="152" width="300" height="8"/></g><circle cx="60" cy="40" r="16" fill="#808080" fill-opacity=".5"/></svg>') },
  { id: 'hills', name: 'Rolling hills', where: 'paper', size: '100% 32%', position: 'bottom', repeat: 'no-repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100" preserveAspectRatio="none"><path d="M0 70C60 40 120 40 190 62S330 80 400 44V100H0z" fill="#808080" fill-opacity=".55"/><path d="M0 88C80 62 150 66 230 84S350 94 400 74V100H0z" fill="#808080"/></svg>') },
  { id: 'vine', name: 'Leaf border', where: 'paper', size: '120px 34px', position: 'bottom', repeat: 'repeat-x', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="34"><path d="M0 22C30 8 60 8 120 22" fill="none" stroke="#808080" stroke-width="1.6"/><g fill="#808080"><ellipse cx="20" cy="13" rx="9" ry="4" transform="rotate(-30 20 13)"/><ellipse cx="55" cy="10" rx="9" ry="4" transform="rotate(20 55 10)"/><ellipse cx="92" cy="14" rx="9" ry="4" transform="rotate(-25 92 14)"/><ellipse cx="38" cy="24" rx="7" ry="3" transform="rotate(30 38 24)"/><ellipse cx="76" cy="22" rx="7" ry="3" transform="rotate(25 76 22)"/></g></svg>') },
  { id: 'sunrise', name: 'Sunrise glow', where: 'paper', css: 'linear-gradient(to top, rgb(240, 150, 80), transparent 55%)', size: '100% 100%', position: '0 0', repeat: 'no-repeat', colour: '#f09650' },
  { id: 'market', name: 'Market stalls', where: 'paper', size: 'auto 42%', position: 'bottom', repeat: 'repeat-x', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><g fill="#808080"><path d="M6 28h88l5 24H1z" fill-opacity=".85"/><path d="M6 28h11l-3 24H1zM28 28h11l-1 24H25zM50 28h11l1 24H49zM72 28h11l3 24H73z" fill-opacity=".45"/><rect x="8" y="76" width="84" height="30" fill-opacity=".7"/><rect x="0" y="108" width="100" height="4"/><circle cx="30" cy="70" r="8"/><circle cx="52" cy="72" r="6"/><circle cx="72" cy="70" r="8"/></g><path d="M8 52v56M92 52v56" stroke="#808080" stroke-width="3"/></svg>') },
  { id: 'window', name: 'Lamp-lit window', where: 'paper', size: 'auto 85%', position: 'center', repeat: 'no-repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"><g fill="none" stroke="#808080" stroke-width="6"><rect x="40" y="20" width="120" height="170" rx="4"/><path d="M100 20v170M40 105h120"/></g><path d="M40 20C20 60 24 120 14 200h26zM160 20c20 40 16 100 26 180h-26z" fill="#808080" fill-opacity=".55"/><rect x="30" y="190" width="140" height="8" fill="#808080"/><circle cx="100" cy="148" r="34" fill="#808080" fill-opacity=".25"/><path d="M84 160l10-26h12l10 26z" fill="#808080"/><rect x="98" y="160" width="4" height="30" fill="#808080"/></svg>') },
  { id: 'stars', name: 'Starry sky', where: 'paper', size: 'cover', position: 'center', repeat: 'no-repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice"><g fill="#808080"><path d="M240 30a26 26 0 1 0 22 40a20 20 0 1 1-22-40z"/><circle cx="30" cy="30" r="2"/><circle cx="80" cy="70" r="1.6"/><circle cx="130" cy="25" r="2"/><circle cx="170" cy="90" r="1.5"/><circle cx="210" cy="120" r="2"/><circle cx="50" cy="140" r="1.8"/><circle cx="110" cy="160" r="1.5"/><circle cx="260" cy="150" r="2"/><circle cx="20" cy="95" r="1.5"/><circle cx="150" cy="140" r="1.6"/><circle cx="285" cy="95" r="1.4"/><path d="M60 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path d="M190 40l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M100 110l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></g></svg>') },
  { id: 'skyline', name: 'City skyline', where: 'paper', size: '100% 32%', position: 'bottom', repeat: 'no-repeat', colour: '#808080',
    css: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100" preserveAspectRatio="none"><g fill="#808080"><g fill-opacity=".5"><rect x="8" y="46" width="34" height="54"/><rect x="96" y="38" width="28" height="62"/><rect x="190" y="50" width="40" height="50"/><rect x="300" y="42" width="30" height="58"/></g><rect x="40" y="60" width="30" height="40"/><rect x="68" y="30" width="26" height="70"/><path d="M80 30V12" stroke="#808080" stroke-width="2"/><rect x="122" y="52" width="36" height="48"/><rect x="158" y="24" width="30" height="76"/><rect x="228" y="64" width="34" height="36"/><rect x="262" y="36" width="28" height="64"/><rect x="330" y="56" width="36" height="44"/><rect x="366" y="68" width="34" height="32"/></g></svg>') }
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

export function luminance(hex) {                                            // how bright a colour looks to the eye (0 to 1)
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
// ---- 6b. "Full picture": show the picture sharp, and keep the words readable with a light tint and a glow ----
const FULL_TINT_MIN = 0.18;                                          // always at least this much tint (18%)
const FULL_TINT_MAX = 0.6;                                           // never more than this, or the picture would no longer look sharp
const FULL_CONTRAST = 4.5;                                           // the readability we aim for (the glow adds more on top)

// "stats" describes a measured photo: { mean, lightHex, darkHex }. A built-in image has no stats (null).
export function planFullPicture(paperColours, image, stats) {
  let dark = isDark(paperColours.background);                        // does the writing need to be light?
  let text = paperColours.text;                                      // start with the paper's own writing colours
  let soft = paperColours.soft;
  let line = paperColours.line;
  let accent = paperColours.accent;
  let error = paperColours.error;
  let scrim = paperColours.background;                               // the tint colour: the paper's own colour
  let worst = image.colour;                                          // the colour behind a letter in the worst case

  if (stats) {                                                       // a photo we have measured: choose the writing colour from the photo
    dark = stats.mean < 0.2;                                         // mostly dark photo -> light writing
    text = dark ? '#fdfaf3' : '#1b1814';
    scrim = dark ? '#000000' : '#ffffff';                            // dark writing gets a pale tint, light writing a dark one
    worst = dark ? stats.lightHex : stats.darkHex;                   // light writing suffers on bright spots, dark writing on dark spots
    soft = text;
    accent = text;
    line = mixColours(text, scrim, 0.5);
    error = dark ? '#ffb4ab' : '#8c1a13';
  }

  let tint = FULL_TINT_MIN;                                          // raise the tint 2% at a time until the worst case is readable
  while (tint < FULL_TINT_MAX && contrastRatio(text, mixColours(worst, scrim, tint)) < FULL_CONTRAST) {
    tint = Math.round((tint + 0.02) * 100) / 100;                    // rounded to avoid 0.30000000000000004
  }
  const behind = mixColours(worst, scrim, tint);                     // what the worst spot looks like after the tint
  const limited = contrastRatio(text, behind) < FULL_CONTRAST;       // true if even the maximum tint was not enough
  if (contrastRatio(soft, behind) < FULL_CONTRAST) { soft = text; }  // small text must pass too, else it borrows the main colour
  if (contrastRatio(error, behind) < FULL_CONTRAST) { error = text; }
  if (contrastRatio(accent, behind) < 3) { accent = text; }          // the cursor needs 3 to 1

  return {
    text: text, soft: soft, line: line, accent: accent, error: error,
    scrim: scrim, tint: tint, dark: dark, limited: limited,
    glow: '0 0 2px ' + scrim + ', 0 0 6px ' + scrim + ', 0 0 12px ' + scrim   // a soft halo behind every letter
  };
}

// ---- 7. Find an item by its id, or fall back to the first one ----
function findById(list, id) {
  return list.find(function (item) { return item.id === id; }) || list[0];
}

// The person's own photos are saved as "photo:" + their id, e.g. "photo:3b24-..."
export function isPhotoId(id) {
  return typeof id === 'string' && id.startsWith('photo:');
}

// Find the image for an id. A photo has no entry in the lists, so it is built from its address instead.
// "photoUrls" maps a photo id to a temporary address for that picture (made by apply-atmosphere.js).
function pickImage(list, id, photoUrls, onPaper, paperIsDark) {
  if (isPhotoId(id)) {
    const url = photoUrls[id];
    if (!url) {
      return list[0];                                                // not loaded yet, or deleted: show no picture
    }
    if (onPaper) {
      // the picture could be dark or light anywhere, so check readability against the worst case for this paper
      return { id: id, where: 'paper', css: 'url("' + url + '")', size: 'cover', position: 'center', repeat: 'no-repeat', colour: paperIsDark ? '#ffffff' : '#000000' };
    }
    return { id: id, css: 'url("' + url + '")', size: 'cover' };
  }
  return findById(list, id);
}

// ---- 8. Turn a choice into the CSS variables the page understands ----
export function resolveAtmosphere(rawChoice, photoUrls, photoStats) {
  const choice = normaliseChoice(rawChoice);
  const s = findById(PALETTES, choice.surround.palette).surround;    // the colours around you
  const p = findById(PALETTES, choice.page.palette).paper;           // the colours of the paper
    const urls = photoUrls || {};                                      // no photos known: an empty map
  const sImage = pickImage(SURROUND_IMAGES, choice.surround.image, urls, false, false);
  const pImage = pickImage(PAPER_IMAGES, choice.page.image, urls, true, isDark(p.background));
   const stats = photoStats || {};                                    // measurements of the person's photos (may be empty)
  const pictureOnPaper = pImage.where === 'paper' && pImage.css !== 'none';   // is there a real picture on the paper?
  const measured = !isPhotoId(choice.page.image) || Boolean(stats[choice.page.image]);   // a photo must be measured first
  const plan = (choice.page.strength === 'full' && pictureOnPaper && measured)
    ? planFullPicture(p, pImage, isPhotoId(choice.page.image) ? stats[choice.page.image] : null)
    : null;                                                          // null = the normal Soft / Clear / Bold way
  const wanted = PAPER_STRENGTHS[choice.page.strength] || PAPER_STRENGTHS.clear;
  const paperStrength = plan ? 1 : limitPaperStrength(p, pImage, wanted);   // a full picture is drawn at full strength
  const t = plan || { text: p.text, soft: p.soft, line: p.line, accent: p.accent, error: p.error };   // the writing colours actually used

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
    '--paper-text-colour': t.text,
    '--paper-soft-colour': t.soft,
    '--paper-line-colour': t.line,
    '--paper-accent-colour': t.accent,
    '--paper-error-colour': t.error,
    '--surround-image': sImage.css,
    '--surround-size': sImage.size,
    '--surround-opacity': String(SURROUND_STRENGTHS[choice.surround.strength] || 1),
    '--paper-image': pImage.where === 'paper' ? pImage.css : 'none',
    '--paper-size': pImage.size,
    '--paper-position': pImage.position,
    '--paper-repeat': pImage.repeat,
    '--paper-opacity': String(paperStrength),
    '--paper-scrim': plan ? plan.scrim + Math.round(plan.tint * 255).toString(16).padStart(2, '0') : 'transparent',   // the tint: a colour plus its see-through amount
    '--paper-glow': plan ? plan.glow : 'none',                       // the halo behind the letters
    '--lines-image': pImage.where === 'lines' ? pImage.css : 'none',
    '--surround-colour-scheme': isDark(s.page) ? 'dark' : 'light',   // makes scrollbars and form controls match
        '--paper-colour-scheme': (plan ? plan.dark : isDark(p.background)) ? 'dark' : 'light'
  };

    return {
    variables: variables,                                            // the map of CSS variables
    themeColour: s.page,                                             // for the phone's browser bar (step 4)
    limited: plan ? plan.limited : paperStrength < wanted,           // true when we had to weaken the image (or the tint is at its maximum)
    full: Boolean(plan),                                             // true when a full picture is showing
    tint: plan ? plan.tint : 0,                                      // how much tint (0 to 1)
    paperStrength: paperStrength                                     // the strength actually used on the paper (0 to 1)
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