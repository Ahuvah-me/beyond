// photos.js - turns a picture the person picked into a smaller copy that is cheap to keep.
// It does not store anything and does not touch the page; storage.js stores the result.

const MAX_SIDE = 1600;                       // the longest side of the saved picture, in pixels
const QUALITY = 0.82;                        // JPEG quality: 0 = tiny and ugly, 1 = huge and perfect
import { luminance } from './atmospheres.js';   // the same brightness formula the readability checks use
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

// Measure how bright a picture is, so the app can choose light or dark writing for a full picture.
// Returns { mean, lightHex, darkHex }: the average brightness, and the colours of a bright spot and a dark spot.
export async function measurePhoto(blob) {
  const bitmap = await createImageBitmap(blob);              // decode the picture
  const size = 24;                                           // a tiny 24 x 24 copy is plenty for measuring
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });   // we will read its pixels back
  context.drawImage(bitmap, 0, 0, size, size);               // squash the picture into the tiny canvas
  bitmap.close();                                            // free the decoded copy
  const data = context.getImageData(0, 0, size, size).data;  // red, green, blue, alpha for every pixel, one after another
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {                 // step 4 at a time: one pixel per step
    const hex = '#' + [data[i], data[i + 1], data[i + 2]].map(function (v) { return v.toString(16).padStart(2, '0'); }).join('');
    pixels.push({ hex: hex, lum: luminance(hex) });
  }
  pixels.sort(function (a, b) { return a.lum - b.lum; });    // darkest first
  const mean = pixels.reduce(function (sum, px) { return sum + px.lum; }, 0) / pixels.length;   // the average brightness
  return {
    mean: mean,
    darkHex: pixels[Math.floor(pixels.length * 0.1)].hex,    // a spot that is darker than 90% of the picture
    lightHex: pixels[Math.floor(pixels.length * 0.9)].hex    // a spot that is brighter than 90% of the picture
  };
}