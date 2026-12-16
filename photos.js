// photos.js - turns a picture the person picked into a smaller copy that is cheap to keep.
// It does not store anything and does not touch the page; storage.js stores the result.

const MAX_SIDE = 1600;                       // the longest side of the saved picture, in pixels
const QUALITY = 0.82;                        // JPEG quality: 0 = tiny and ugly, 1 = huge and perfect
const MAX_FILE_BYTES = 25 * 1024 * 1024;     // refuse files over 25 MB before even trying

export async function shrinkImage(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('That file is not a picture.');           // "image/jpeg", "image/png"... all start with "image/"
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That picture is too large.');
  }

   let bitmap;                                                // declared here so it can be used after the try block
  try {
    bitmap = await createImageBitmap(file);                  // the browser decodes the picture
  } catch (error) {
    throw new Error('That picture could not be read.');      // a damaged file, or a format this browser cannot open
  }              // the browser decodes the picture (and turns it upright if the phone rotated it)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));   // shrink only, never enlarge
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');           // an off-screen drawing board
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');                   // the tool we draw with
  context.fillStyle = '#ffffff';                             // white behind the picture, because JPEG has no see-through parts
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);            // draw the picture, scaled down
  bitmap.close();                                            // let the browser free the full-size copy

  // toBlob gives the finished JPEG through a callback, so we wrap it in a Promise to use await
  const blob = await new Promise(function (resolve, reject) {
    canvas.toBlob(function (result) {
      if (result) {
        resolve(result);
      } else {
        reject(new Error('Could not prepare that picture.'));
      }
    }, 'image/jpeg', QUALITY);
  });

  return { blob: blob, width: width, height: height };
}