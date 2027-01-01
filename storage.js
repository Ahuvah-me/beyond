// storage.js - the ONLY file that talks to IndexedDB (the database inside the browser).
// The rest of the app calls the functions exported at the bottom and never touches the database itself.
// Later, when sync arrives in Version 2, only this file has to change.

// ---- 1. Settings: names we use in several places ----
const DB_NAME = 'beyond';      // the name of our database
const DB_VERSION = 5;          // the version of its structure; raise it when the structure changes (2 = the photos store was added, 3 = the glossary store, 4 = the Homework For Life moments store, 5 = the reflections store)
const STORE_NAME = 'notes';    // the "table" inside the database where notes live (called an object store)
const IMAGE_STORE ='images'    // a second "table": the person's own photos for atmospheres
const REFLECTION_STORE = 'reflections';   // a fifth "table": weekly, monthly and yearly reflections and their questions
const MOMENT_STORE = 'moments';   // a fourth "table": one Homework For Life moment per day
const GLOSSARY_STORE = 'glossary'   // a third "table": words with a reference that shows wherever the word appears

// ---- 2. Opening the database ----
// We open the database ONCE and keep the promise, so every function reuses the same connection.
let databasePromise = null;

function openDatabase() {
  if (databasePromise) {
    return databasePromise;                        // already opening or open: reuse it
  }

  // A Promise is "a value that will arrive later". Opening a database takes time,
  // so we return a promise and fill it in when the browser is ready.
  databasePromise = new Promise(function (resolve, reject) {
    const request = indexedDB.open(DB_NAME, DB_VERSION);   // ask the browser to open (or create) the database

    // Runs only when the database is brand new, or when DB_VERSION is higher than the stored one.
    // This is the only place where we may create or change object stores.
        request.onupgradeneeded = function () {
      const database = request.result;
      // This function runs for a brand-new database (old version 0) AND for an old one that is being upgraded.
      // So we create each store ONLY if it is missing. Creating one that already exists would throw an error.
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        // keyPath 'id' means: each note is found by its "id" property (the primary key, like a row's unique number)
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(IMAGE_STORE)) {
        database.createObjectStore(IMAGE_STORE, { keyPath: 'id' });   // photos are found by their id too
      }
      if (!database.objectStoreNames.contains(REFLECTION_STORE)) {
        database.createObjectStore(REFLECTION_STORE, { keyPath: 'id' });   // found by id ("r:week:2027-01-03" or "q:week")
      }
      if (!database.objectStoreNames.contains(MOMENT_STORE)) {
        database.createObjectStore(MOMENT_STORE, { keyPath: 'id' });   // a moment is found by its id ("m:2027-01-01")
      }
      if (!database.objectStoreNames.contains(GLOSSARY_STORE)) {
        database.createObjectStore(GLOSSARY_STORE, { keyPath: 'id' });   // glossary words are found by their id
      }
    };

    request.onsuccess = function () {
      const database = request.result;
      // If another tab of the app later needs to upgrade the database, close this connection so it is not blocked.
      database.onversionchange = function () {
        database.close();
        databasePromise = null;                    // forget the closed connection, so the next call opens a fresh one
      };
      resolve(database);                           // the open database connection
    };

    request.onerror = function () {
      databasePromise = null;                      // forget the failure so a later call can try again
      reject(request.error);
    };
  });

  return databasePromise;
}

// ---- 3. Making a new, empty note ----
// This does NOT save it. It only builds the object. Saving is a separate step (saveNote).
export function createNote() {
  const now = Date.now();                          // milliseconds since 1 Jan 1970: a plain number that sorts and compares easily
  return {
    id: crypto.randomUUID(),                       // a random unique code made on this device, e.g. "3b241101-e2bb-4255-8caf-4136c566a962"
    title: '',
    body: '',
    format: 'text',                                // lets step 5 add richer formats without breaking old notes
    kind: 'script',                                // 'script' (a page), 'volume' (a collection of scripts) or 'book' (a collection of volumes)
    parentId: null,                                // the volume (or book) this belongs to, or null when it stands alone
    order: 0,                                      // its place among its neighbours inside a volume or book
    createdAt: now,
    updatedAt: now,                                // sync (Version 2) uses this to know which copy is newer
    deleted: false                                 // the trash marker: true means "in the trash", not erased
  };
}

// ---- 4. Saving a note (insert if new, replace if it exists) ----
export async function saveNote(note) {
  const database = await openDatabase();           // wait until the database is open

  return new Promise(function (resolve, reject) {
    // A transaction is a group of operations that either ALL succeed or ALL fail.
    // 'readwrite' means we are going to change data.
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(note); // put = add the note, or overwrite the one with the same id

    // We wait for the whole transaction to COMPLETE, which means the data is really committed,
    // not just handed over. Only then do we tell the caller "saved".
    transaction.oncomplete = function () {
      resolve(note);
    };
    transaction.onerror = function () {
      reject(transaction.error);
    };
    transaction.onabort = function () {
      reject(transaction.error);                   // for example when storage is full
    };
  });
}

// ---- 5. Reading one note by its id ----
export async function getNote(id) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(STORE_NAME, 'readonly');   // only reading, so 'readonly'
    const request = transaction.objectStore(STORE_NAME).get(id);        // a lookup by primary key

    transaction.oncomplete = function () {
      resolve(request.result || null);             // the note, or null if there is no note with that id
    };
    transaction.onerror = function () {
      reject(transaction.error);
    };
  });
}

// ---- 6. Reading everything that is not in the trash: scripts, volumes and books ----
export async function listLibrary() {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).getAll();       // every record in the store, as an array

    transaction.oncomplete = function () {
      const notes = request.result
        .filter(function (note) { return !note.deleted; })              // keep notes that are NOT in the trash
        .sort(function (a, b) { return b.updatedAt - a.updatedAt; });   // bigger (newer) number first
      resolve(notes);
    };
    transaction.onerror = function () {
      reject(transaction.error);
    };
  });
}

// Only the scripts (the pages you write on), newest edit first
export async function listNotes() {
  const everything = await listLibrary();
  return everything.filter(function (record) { return record.kind !== 'volume' && record.kind !== 'book'; });
}

// ---- 7. The note we should open when the app starts ----
export async function getLatestNote() {
  const notes = await listNotes();
  return notes.length > 0 ? notes[0] : null;       // the first one is the newest, or null if there are none yet
}

// ---- 8. Ask the browser not to clear our data when the device is short of space ----
// This is a request, not a command. The browser may say no, which is why backup (step 7) exists.
export async function requestPersistentStorage() {
  if (!navigator.storage || !navigator.storage.persist) {
    return false;                                  // this browser has no such feature
  }
  try {
    return await navigator.storage.persist();      // true if granted
  } catch (error) {
    return false;
  }
}
// ---- 9. Changing ONE existing note safely ----
// Reads the note, lets `makeChanges` edit it, and writes it back, all inside ONE transaction.
// Why one transaction: nobody can change the note between our read and our write.
async function changeNote(id, makeChanges) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);                     // step 1: read the note
    let changedNote = null;

    request.onsuccess = function () {
      const note = request.result;
      if (!note) {
        return;                                        // no such note: nothing to change
      }
      makeChanges(note);                               // step 2: change it in memory
      store.put(note);                                 // step 3: write it back (still inside the same transaction)
      changedNote = note;
    };

    transaction.oncomplete = function () {
      resolve(changedNote);                            // the changed note, or null if it did not exist
    };
    transaction.onerror = function () {
      reject(transaction.error);
    };
    transaction.onabort = function () {
      reject(transaction.error);
    };
  });
}

// ---- 10. Moving a note to the trash (it can be brought back) ----
export function trashNote(id) {
  return changeNote(id, function (note) {
    const now = Date.now();
    note.deleted = true;                               // the trash marker
    note.deletedAt = now;                              // when it went to the trash
    note.updatedAt = now;                              // a change, so sync (Version 2) will notice it
  });
}

// ---- 11. Bringing a note back from the trash ----
export function restoreNote(id) {
  return changeNote(id, function (note) {
    const now = Date.now();
    note.deleted = false;
    note.deletedAt = null;
    note.updatedAt = now;
  });
}

// ---- 12. Deleting forever: erase the words but keep a small empty record ----
// Version 2 sync needs the record, so other devices learn the note was deleted.
export function purgeNote(id) {
  return changeNote(id, function (note) {
    note.title = '';
    note.body = '';
    note.deleted = true;
    note.purged = true;                                // "erased for good": never shown anywhere
    note.updatedAt = Date.now();
  });
}

// ---- 13. The notes in the trash (most recently deleted first) ----
export async function listTrash() {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).getAll();

    transaction.oncomplete = function () {
      const notes = request.result
        .filter(function (note) { return note.deleted && !note.purged; })       // in the trash, not erased
        .sort(function (a, b) { return (b.deletedAt || 0) - (a.deletedAt || 0); });
      resolve(notes);
    };
    transaction.onerror = function () {
      reject(transaction.error);
    };
  });
}

// ---- 14. Photos (the person's own pictures for atmospheres) ----
// One small helper runs a single request on the photos store, so the four functions below stay short.
// "action" receives the store and returns the request to run (put, get, getAll or delete).
async function withImageStore(mode, action) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(IMAGE_STORE, mode);
    const request = action(transaction.objectStore(IMAGE_STORE));

    transaction.oncomplete = function () {
      resolve(request.result);                     // whatever the request produced (for delete, nothing)
    };
    transaction.onerror = function () {
      reject(transaction.error);
    };
    transaction.onabort = function () {
      reject(transaction.error);                   // for example when storage is full
    };
  });
}

// Save a photo record: { id, name, blob, width, height, createdAt }. A Blob is the picture's raw bytes.
export function saveImage(record) {
  return withImageStore('readwrite', function (store) { return store.put(record); });
}

// Read one photo record by its id (or undefined if there is none)
export function getImage(id) {
  return withImageStore('readonly', function (store) { return store.get(id); });
}

// Read every photo record, newest first
export async function listImages() {
  const records = await withImageStore('readonly', function (store) { return store.getAll(); });
  return records.sort(function (a, b) { return b.createdAt - a.createdAt; });
}

// Delete a photo for good
export function deleteImage(id) {
  return withImageStore('readwrite', function (store) { return store.delete(id); });
}
// ---- 15. Backup and restore (used by backup.js) ----
// Every note record, including the ones in the trash and the small "erased" markers.
export async function listAllNotes() {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).getAll();
    transaction.oncomplete = function () { resolve(request.result); };
    transaction.onerror = function () { reject(transaction.error); };
  });
}

// Merge notes from a backup into the database, in ONE transaction (all or nothing).
// Rule: a note that is not here yet is added; a note that is here is replaced only when the backup's copy was edited LATER.
// Nothing here is ever deleted. Gives back { added, updated, kept }.
export async function mergeNotes(incoming) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const result = { added: 0, updated: 0, kept: 0 };

    incoming.forEach(function (note) {
      const request = store.get(note.id);
      request.onsuccess = function () {
        const existing = request.result;
        if (!existing) {
          store.put(note);
          result.added += 1;
        } else if (note.updatedAt > existing.updatedAt) {
          store.put(note);
          result.updated += 1;
        } else {
          result.kept += 1;                          // the copy on this device is the same or newer
        }
      };
    });

    transaction.oncomplete = function () { resolve(result); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

// Merge photos from a backup: a photo that is not here yet is added; one that is here is left alone. Gives back how many were added.
export async function mergeImages(records) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(IMAGE_STORE, 'readwrite');
    const store = transaction.objectStore(IMAGE_STORE);
    let added = 0;

    records.forEach(function (record) {
      const request = store.get(record.id);
      request.onsuccess = function () {
        if (!request.result) {
          store.put(record);
          added += 1;
        }
      };
    });

    transaction.oncomplete = function () { resolve(added); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

// ---- 16. The glossary: words whose reference shows wherever the word appears (used by refs.js and backup.js) ----
async function withGlossaryStore(mode, action) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(GLOSSARY_STORE, mode);
    const request = action(transaction.objectStore(GLOSSARY_STORE));
    transaction.oncomplete = function () { resolve(request.result); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

// Every glossary entry: { id, key, term, text, createdAt, updatedAt }
export function listGlossary() {
  return withGlossaryStore('readonly', function (store) { return store.getAll(); });
}

export function saveGlossaryEntry(entry) {
  return withGlossaryStore('readwrite', function (store) { return store.put(entry); });
}

export function deleteGlossaryEntry(id) {
  return withGlossaryStore('readwrite', function (store) { return store.delete(id); });
}

// Merge glossary entries from a backup: a new word is added; a word that is here is replaced only if the backup's copy is newer.
export async function mergeGlossary(entries) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(GLOSSARY_STORE, 'readwrite');
    const store = transaction.objectStore(GLOSSARY_STORE);
    let changed = 0;

    entries.forEach(function (entry) {
      const request = store.get(entry.id);
      request.onsuccess = function () {
        if (!request.result || entry.updatedAt > request.result.updatedAt) {
          store.put(entry);
          changed += 1;
        }
      };
    });

    transaction.oncomplete = function () { resolve(changed); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

// ---- 16b. Homework For Life moments (used by homework.js and backup.js) ----
// A moment: { id: 'm:2027-01-01', day: '2027-01-01', text, createdAt, updatedAt }. There is one per day.
async function withMomentStore(mode, action) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(MOMENT_STORE, mode);
    const request = action(transaction.objectStore(MOMENT_STORE));
    transaction.oncomplete = function () { resolve(request.result); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

export function listMoments() {
  return withMomentStore('readonly', function (store) { return store.getAll(); });
}

export function saveMoment(moment) {
  return withMomentStore('readwrite', function (store) { return store.put(moment); });
}

export function deleteMoment(id) {
  return withMomentStore('readwrite', function (store) { return store.delete(id); });
}

// Merge moments from a backup: a new day is added; a day that is here is replaced only if the backup's copy is newer.
export async function mergeMoments(entries) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(MOMENT_STORE, 'readwrite');
    const store = transaction.objectStore(MOMENT_STORE);
    let changed = 0;

    entries.forEach(function (entry) {
      const request = store.get(entry.id);
      request.onsuccess = function () {
        if (!request.result || entry.updatedAt > request.result.updatedAt) {
          store.put(entry);
          changed += 1;
        }
      };
    });

    transaction.oncomplete = function () { resolve(changed); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

// ---- 16c. Reflections (used by reflections.js and backup.js) ----
// Two kinds of record share this store: a reflection ({ id:'r:week:2027-01-03', type:'reflection', kind, key, start, end, status,
// answers:[{q,a}], createdAt, updatedAt }) and a set of questions ({ id:'q:week', type:'questions', kind, list, updatedAt }).
async function withReflectionStore(mode, action) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(REFLECTION_STORE, mode);
    const request = action(transaction.objectStore(REFLECTION_STORE));
    transaction.oncomplete = function () { resolve(request.result); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

export function listReflections() {
  return withReflectionStore('readonly', function (store) { return store.getAll(); });
}

export function saveReflection(record) {
  return withReflectionStore('readwrite', function (store) { return store.put(record); });
}

// Merge from a backup: a new record is added; one that is here is replaced only if the backup's copy is newer.
export async function mergeReflections(entries) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(REFLECTION_STORE, 'readwrite');
    const store = transaction.objectStore(REFLECTION_STORE);
    let changed = 0;

    entries.forEach(function (entry) {
      const request = store.get(entry.id);
      request.onsuccess = function () {
        if (!request.result || entry.updatedAt > request.result.updatedAt) {
          store.put(entry);
          changed += 1;
        }
      };
    });

    transaction.oncomplete = function () { resolve(changed); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

// ---- 17. Volumes and books (used by library.js and app.js) ----
// Every record lives in the same store as the notes. A record's "kind" says what it is:
//   script = a page you write on (a note)   volume = a collection of scripts and of other volumes   book = a collection of volumes
// A script or volume points at the volume or book that holds it with "parentId". "order" sorts the items inside one holder.
function kindOf(record) {
  return record.kind === 'volume' || record.kind === 'book' ? record.kind : 'script';
}

// Which kind of holder may hold which kind of item:
//   a book holds volumes; a volume holds scripts and other volumes; a script holds nothing
function canHold(holder, item) {
  const holderKind = kindOf(holder);
  const itemKind = kindOf(item);
  return (holderKind === 'volume' && (itemKind === 'script' || itemKind === 'volume')) || (holderKind === 'book' && itemKind === 'volume');
}

// Run `work(store, records)` with every record loaded, all inside ONE read-write transaction (all changes happen, or none).
async function changeLibrary(work) {
  const database = await openDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    let result = null;

    request.onsuccess = function () {
      result = work(store, request.result);
    };
    transaction.oncomplete = function () { resolve(result); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

function nextOrder(records, parentId) {
  let highest = 0;
  records.forEach(function (record) {
    if (!record.deleted && (record.parentId || null) === parentId && Number.isFinite(record.order) && record.order > highest) {
      highest = record.order;
    }
  });
  return highest + 1;
}

// Make a new volume or book. Gives back the new record.
// withStarter = true also makes the empty pages inside it, in the same transaction (all of it is made, or none of it):
//   a book gets an empty volume, and that volume gets an empty script;
//   a volume gets an empty script.
// The empty ones have no title, so only the book or volume the person asked for needs a name. The new record carries
// starterId: the id of the empty script, so the app can open it ready for writing.
export function createContainer(kind, title, parentId, withStarter) {
  return changeLibrary(function (store, records) {
    const now = Date.now();
    const parent = parentId ? records.find(function (record) { return record.id === parentId && !record.deleted; }) : null;
    const container = {
      id: crypto.randomUUID(),
      title: String(title || '').trim().slice(0, 200),
      body: '',
      format: 'text',
      kind: kind === 'book' ? 'book' : 'volume',
      parentId: parent && canHold(parent, { kind: kind }) ? parent.id : null,
      order: 0,
      createdAt: now,
      updatedAt: now,
      deleted: false
    };
    container.order = nextOrder(records, container.parentId);
    store.put(container);
    if (withStarter) {
      let holderId = container.id;
      if (container.kind === 'book') {
        const volume = Object.assign(createNote(), { kind: 'volume', parentId: container.id, order: 1, createdAt: now, updatedAt: now });
        store.put(volume);
        holderId = volume.id;
      }
      const script = Object.assign(createNote(), { kind: 'script', parentId: holderId, order: 1, createdAt: now, updatedAt: now });
      store.put(script);
      container.starterId = script.id;                             // not stored: only handed back to the caller
    }
    return container;
  });
}

// Put items inside a volume or book (parentId), or take them out (parentId = null). Gives back how many moved.
export function moveItems(ids, parentId) {
  return changeLibrary(function (store, records) {
    const parent = parentId ? records.find(function (record) { return record.id === parentId && !record.deleted; }) : null;
    if (parentId && !parent) {
      return 0;
    }
    let order = parentId ? nextOrder(records, parentId) : 0;
    let moved = 0;
    ids.forEach(function (id) {
      const item = records.find(function (record) { return record.id === id && !record.deleted; });
      if (!item || (parent && !canHold(parent, item)) || kindOf(item) === 'book') {
        return;                                                    // wrong kind of item for this holder: skipped
      }
      // A volume can never go inside itself, or inside a volume that is inside it (that would make a loop nobody could open)
      if (parent && (parent.id === item.id || descendantsOf(records, item.id).some(function (inner) { return inner.id === parent.id; }))) {
        return;
      }
      item.parentId = parent ? parent.id : null;
      item.order = parent ? order++ : 0;
      item.updatedAt = Date.now();
      store.put(item);
      moved += 1;
    });
    return moved;
  });
}

// Move an item one place up (-1) or down (+1) among its neighbours
export function shiftOrder(id, direction) {
  return changeLibrary(function (store, records) {
    const item = records.find(function (record) { return record.id === id; });
    if (!item || !item.parentId) {
      return false;
    }
    const siblings = records
      .filter(function (record) { return !record.deleted && (record.parentId || null) === item.parentId; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0) || a.createdAt - b.createdAt; });
    const at = siblings.findIndex(function (record) { return record.id === id; });
    const swapWith = at + direction;
    if (at === -1 || swapWith < 0 || swapWith >= siblings.length) {
      return false;
    }
    const moved = siblings.splice(at, 1)[0];
    siblings.splice(swapWith, 0, moved);                           // the new line-up...
    siblings.forEach(function (record, index) {                    // ...written back as 1, 2, 3...
      if (record.order !== index + 1) {
        record.order = index + 1;
        record.updatedAt = Date.now();
        store.put(record);
      }
    });
    return true;
  });
}

// Everything inside a volume or book, however deep
function descendantsOf(records, id) {
  const found = [];
  const queue = [id];
  while (queue.length) {
    const current = queue.shift();
    records.forEach(function (record) {
      if (record.parentId === current && !found.includes(record)) {
        found.push(record);
        queue.push(record.id);
      }
    });
  }
  return found;
}

// Move a volume or book to the trash. mode 'keep': what is inside stays (it becomes loose). mode 'all': everything inside goes to the trash with it.
export function trashContainer(id, mode) {
  return changeLibrary(function (store, records) {
    const container = records.find(function (record) { return record.id === id; });
    if (!container) {
      return null;
    }
    const now = Date.now();
    if (mode === 'all') {
      descendantsOf(records, id).forEach(function (record) {
        if (!record.deleted) {
          record.deleted = true;
          record.deletedAt = now;
          record.updatedAt = now;
          record.trashedWith = id;                                 // remembered, so restoring the container brings these back too
          store.put(record);
        }
      });
    } else {
      // Keep what is inside: it steps up to whatever held the container, when that can hold it (volumes and scripts
      // inside a volume that lives in another volume). Otherwise it stands alone, loose.
      const holder = container.parentId ? records.find(function (record) { return record.id === container.parentId && !record.deleted; }) : null;
      records.forEach(function (record) {
        if (record.parentId === id && !record.deleted) {
          if (holder && canHold(holder, record)) {
            record.parentId = holder.id;
            record.order = nextOrder(records, holder.id);
          } else {
            record.parentId = null;
            record.order = 0;
          }
          record.updatedAt = now;
          store.put(record);
        }
      });
    }
    container.deleted = true;
    container.deletedAt = now;
    container.updatedAt = now;
    container.parentId = null;
    store.put(container);
    return container;
  });
}

// Bring something back from the trash. A volume or book also brings back what went to the trash with it.
export function restoreItem(id) {
  return changeLibrary(function (store, records) {
    const item = records.find(function (record) { return record.id === id; });
    if (!item) {
      return null;
    }
    const now = Date.now();
    const holder = item.parentId ? records.find(function (record) { return record.id === item.parentId; }) : null;
    if (item.parentId && (!holder || holder.deleted || !canHold(holder, item))) {
      item.parentId = null;                                        // the volume it lived in is gone: it comes back on its own
    }
    item.deleted = false;
    item.deletedAt = null;
    item.updatedAt = now;
    delete item.trashedWith;
    store.put(item);
    records.forEach(function (record) {
      if (record.trashedWith === id) {
        record.deleted = false;
        record.deletedAt = null;
        record.updatedAt = now;
        delete record.trashedWith;
        store.put(record);
      }
    });
    return item;
  });
}

// Delete for good: the words are erased and only a small empty marker stays (Version 2 sync needs it).
export function purgeItem(id) {
  return changeLibrary(function (store, records) {
    const now = Date.now();
    records.forEach(function (record) {
      if (record.id === id || record.trashedWith === id) {
        record.title = '';
        record.body = '';
        delete record.html;                                        // the formatted copy and the references go too
        delete record.refs;
        record.deleted = true;
        record.purged = true;
        record.updatedAt = now;
        store.put(record);
      }
    });
    return true;
  });
}