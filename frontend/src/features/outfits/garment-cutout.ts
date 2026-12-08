/** Where the garment sits in a photo, as fractions of the photo's width and height. */
export type GarmentBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** The garment's width across its top edge. On a bottom, that's the waistband. */
  topEdgeWidth: number;
};

export type GarmentCutout = {
  /** PNG data URL, so there's no object URL to revoke. */
  url: string;
  garment: GarmentBox;
  /** The photo's height over its width. */
  photoAspect: number;
};

// Store photos are flat-lays on white or light gray. A pixel this light in every channel can be background.
const NEAR_WHITE = 232;

// A white garment is near-white too, so background also has to match the backdrop to within a JPEG's
// noise. The backdrop is the median of the edge pixels, so a shadow in one corner doesn't throw it
// off. The catalog sync picks the photo with the flattest edge (backend/internal/shopify/garment_image.go).
const BACKDROP_TOLERANCE = 3;

// The cut-out's longest side, in pixels. Enough detail for the outfit canvas, and small enough to
// cut out quickly.
const MAX_SIDE = 600;

const BYTES_PER_PIXEL = 4;

const ALPHA_OFFSET = 3;

// The basics are cut out already, some with a faint glow around the garment. A pixel this transparent
// counts as background, so the glow doesn't widen the garment's box.
const FAINT_ALPHA = 16;

// A row or column needs this many garment pixels to count, so specks of shadow don't stretch the box.
const MIN_GARMENT_PIXELS = 3;

// The top edge's width is the median over this share of the garment's height, so a belt loop or a
// button sticking up from a waistband doesn't decide it.
const TOP_EDGE_SHARE = 0.05;

/**
 * Cuts a garment out of its photo and measures where it sits. Rejects when the photo can't be
 * loaded or read, for example when its host doesn't allow cross-origin reads.
 */
export async function cutOutGarment(photoUrl: string): Promise<GarmentCutout> {
  const photo = await loadPhoto(photoUrl);
  const scale = Math.min(1, MAX_SIDE / Math.max(photo.naturalWidth, photo.naturalHeight));
  const canvas = document.createElement("canvas");

  canvas.width = Math.round(photo.naturalWidth * scale);
  canvas.height = Math.round(photo.naturalHeight * scale);

  const context = canvas.getContext("2d");

  if (context === null) {
    throw new Error("cut out garment: no 2D canvas context");
  }

  context.drawImage(photo, 0, 0, canvas.width, canvas.height);

  // Throws a SecurityError when the host didn't allow the cross-origin read.
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);

  const garment = cutOutPixels(pixels);

  context.putImageData(pixels, 0, 0);

  return { url: canvas.toDataURL("image/png"), garment, photoAspect: canvas.height / canvas.width };
}

/**
 * Clears the photo's backdrop in place and measures where the garment sits. A photo that is cut out
 * already reads back from the canvas with transparent black corners, so nothing in it is cleared.
 */
export function cutOutPixels(pixels: ImageData): GarmentBox {
  clearBackground(pixels);

  return measureGarment(pixels);
}

function loadPhoto(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const photo = new Image();

    // Without it the canvas is tainted and its pixels can't be read.
    photo.crossOrigin = "anonymous";
    photo.onload = () => resolve(photo);
    photo.onerror = () => reject(new Error(`cut out garment: couldn't load ${url}`));
    photo.src = url;
  });
}

function isBackground(data: Uint8ClampedArray, pixelIndex: number, backdrop: number[]): boolean {
  const offset = pixelIndex * BYTES_PER_PIXEL;

  for (let channel = 0; channel < ALPHA_OFFSET; channel++) {
    const value = data[offset + channel];

    if (value <= NEAR_WHITE || Math.abs(value - backdrop[channel]) > BACKDROP_TOLERANCE) {
      return false;
    }
  }

  return true;
}

/** The pixel indexes around the photo's edge. Corners appear twice, which doesn't matter here. */
function edgePixels(width: number, height: number): number[] {
  const edge: number[] = [];

  for (let x = 0; x < width; x++) {
    edge.push(x, (height - 1) * width + x);
  }

  for (let y = 0; y < height; y++) {
    edge.push(y * width, y * width + width - 1);
  }

  return edge;
}

/** The median of each color channel over the given pixels. */
function medianColor(data: Uint8ClampedArray, pixels: number[]): number[] {
  return [0, 1, 2].map((channel) => {
    const values = pixels.map((pixelIndex) => data[pixelIndex * BYTES_PER_PIXEL + channel]);

    values.sort((a, b) => a - b);

    return values[Math.floor(values.length / 2)];
  });
}

/** Clears background reachable from the photo's edge, so white inside the garment stays. */
function clearBackground({ data, width, height }: ImageData) {
  const visited = new Uint8Array(width * height);
  const stack = edgePixels(width, height);
  const backdrop = medianColor(data, stack);

  for (let pixelIndex = stack.pop(); pixelIndex !== undefined; pixelIndex = stack.pop()) {
    if (visited[pixelIndex] || !isBackground(data, pixelIndex, backdrop)) {
      continue;
    }

    visited[pixelIndex] = 1;
    data[pixelIndex * BYTES_PER_PIXEL + ALPHA_OFFSET] = 0;

    const x = pixelIndex % width;

    if (x > 0) {
      stack.push(pixelIndex - 1);
    }

    if (x < width - 1) {
      stack.push(pixelIndex + 1);
    }

    if (pixelIndex >= width) {
      stack.push(pixelIndex - width);
    }

    if (pixelIndex < width * (height - 1)) {
      stack.push(pixelIndex + width);
    }
  }
}

function measureGarment({ data, width, height }: ImageData): GarmentBox {
  const columnCounts = new Uint32Array(width);
  const rowCounts = new Uint32Array(height);
  const rowWidths = new Uint32Array(height);

  for (let y = 0; y < height; y++) {
    let firstX = -1;

    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * BYTES_PER_PIXEL + ALPHA_OFFSET] > FAINT_ALPHA) {
        columnCounts[x]++;
        rowCounts[y]++;

        if (firstX === -1) {
          firstX = x;
        }

        rowWidths[y] = x - firstX + 1;
      }
    }
  }

  const [left, right] = garmentSpan(columnCounts);
  const [top, bottom] = garmentSpan(rowCounts);
  const topEdgeRowCount = Math.max(1, Math.floor((bottom - top) * TOP_EDGE_SHARE));

  return {
    left: left / width,
    top: top / height,
    right: right / width,
    bottom: bottom / height,
    topEdgeWidth: median(rowWidths.subarray(top, top + topEdgeRowCount)) / width,
  };
}

function median(values: Uint32Array): number {
  // A typed array sorts by number, not as strings.
  const sorted = values.slice().sort();

  return sorted[Math.floor(sorted.length / 2)];
}

/** The first index with enough garment pixels, and one past the last. */
function garmentSpan(counts: Uint32Array): [number, number] {
  const first = counts.findIndex((count) => count >= MIN_GARMENT_PIXELS);

  if (first === -1) {
    throw new Error("cut out garment: the photo is all background");
  }

  let last = counts.length - 1;

  while (counts[last] < MIN_GARMENT_PIXELS) {
    last--;
  }

  return [first, last + 1];
}
