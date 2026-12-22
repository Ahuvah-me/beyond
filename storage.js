// storage.js - the ONLY file that talks to IndexedDB (the database inside the browser).
// The rest of the app calls the functions exported at the bottom and never touches the database itself.
// Later, when sync arrives in Version 2, only this file has to change.

// ---- 1. Settings: names we use in several places ----
const DB_NAME = 'beyond';      // the name of our database
const DB_VERSION = 2;          // the version of its structure; raise it when the structure changes (2 = the photos store was added)
const STORE_NAME = 'notes';    // the "table" inside the database where notes live (called an object store)
const IMAGE_STORE ='images'    // a second "table": the person's own photos for atmospheres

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

// ---- 6. Reading all notes (newest edit first, trash left out) ----
export async function listNotes() {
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