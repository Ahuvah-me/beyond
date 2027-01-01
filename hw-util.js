// hw-util.js - small helpers shared by homework.js and reflections.js (dates, text and page-building).

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) { node.className = className; }
  if (text) { node.textContent = text; }
  return node;
}

export function pad(number) {
  return String(number).padStart(2, '0');
}

// A day is written "2027-01-01" in the device's own time zone, so "today" changes at your midnight.
export function dayKeyOf(date) {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

export function dateOfKey(key) {
  const parts = key.split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function longDate(key) {
  return dateOfKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function shortDate(key) {
  return dateOfKey(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function timeOf(stamp) {
  return new Date(stamp).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// Lower case and no accents, so "cafe" finds "Café" (the same rule the notes search uses).
export function plain(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function plural(count, one, many) {
  return count + ' ' + (count === 1 ? one : many);
}