import { useEffect, useState } from "react";

import { joinClasses } from "@/design-system/utils/join-classes";

// The darkest backdrop treated as a studio sweep worth whitening. Of the 39 catalog shots, 25 sit
// on #ffffff and 11 on #f6f6f6. A darker corner is a scene, so the photo stays as it is.
const DARKEST_WHITENED_BACKDROP = 235;

// How far a pixel can sit from the backdrop, per channel, and still count as backdrop. Checked on
// the 13 off-white catalog shots, white and cream pieces included: at 2 the fill stops at every
// garment's edge.
const BACKDROP_TOLERANCE = 2;

// Cards show photos far smaller than this, so the cleaned copy never looks softer than the original.
const MAX_CLEANED_EDGE = 1024;

// Shared across cards, so a photo shown twice is cleaned once.
const cleanedPhotos = new Map<string, Promise<string | null>>();

/** A copy of a contained photo with its off-white backdrop turned white, so multiply drops it into
 * the card like a white one. Only the backdrop changes: the fill starts at the photo's edges and
 * stops at the first pixel that isn't backdrop, so a white piece keeps every pixel. Null when the
 * backdrop is already white, isn't a flat light sweep, or the photo can't be read. */
function cleanedPhoto(src: string): Promise<string | null> {
  let cleaned = cleanedPhotos.get(src);

  if (cleaned === undefined) {
    cleaned = loadPhoto(src).then(whitenBackdrop, () => null);
    cleanedPhotos.set(src, cleaned);
  }

  return cleaned;
}

// A separate load, so a host without CORS only skips the cleanup instead of breaking the shown image.
function loadPhoto(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const photo = new Image();
    photo.crossOrigin = "anonymous";
    photo.onload = () => resolve(photo);
    photo.onerror = () => reject(new Error(`couldn't load ${src}`));
    photo.src = src;
  });
}

async function whitenBackdrop(photo: HTMLImageElement): Promise<string | null> {
  const scale = Math.min(1, MAX_CLEANED_EDGE / Math.max(photo.naturalWidth, photo.naturalHeight));
  const width = Math.round(photo.naturalWidth * scale);
  const height = Math.round(photo.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context || width === 0 || height === 0) {
    return null;
  }

  context.drawImage(photo, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  const data = pixels.data;
  const [red, green, blue, alpha] = data;
  const brightest = Math.max(red, green, blue);

  if (alpha < 255 || brightest < DARKEST_WHITENED_BACKDROP || Math.min(red, green, blue) === 255) {
    return null;
  }

  function isBackdrop(pixel: number) {
    const offset = pixel * 4;

    return (
      Math.abs(data[offset] - red) <= BACKDROP_TOLERANCE &&
      Math.abs(data[offset + 1] - green) <= BACKDROP_TOLERANCE &&
      Math.abs(data[offset + 2] - blue) <= BACKDROP_TOLERANCE
    );
  }

  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  for (let x = 0; x < width; x++) {
    stack.push(x, (height - 1) * width + x);
  }

  for (let y = 0; y < height; y++) {
    stack.push(y * width, y * width + width - 1);
  }

  let pixel = stack.pop();

  while (pixel !== undefined) {
    if (!visited[pixel] && isBackdrop(pixel)) {
      data.fill(255, pixel * 4, pixel * 4 + 3);
      pushNeighbors(stack, pixel, width, height);
    }

    visited[pixel] = 1;
    pixel = stack.pop();
  }

  context.putImageData(pixels, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));

  return blob ? URL.createObjectURL(blob) : null;
}

// The pixels left, right, above and below, inside the photo.
function pushNeighbors(stack: number[], pixel: number, width: number, height: number) {
  const x = pixel % width;

  if (x > 0) {
    stack.push(pixel - 1);
  }

  if (x < width - 1) {
    stack.push(pixel + 1);
  }

  if (pixel >= width) {
    stack.push(pixel - width);
  }

  if (pixel < width * (height - 1)) {
    stack.push(pixel + width);
  }
}

type CardImageProps = {
  src: string | null;
  /** `contain` shows a whole product or outfit shot on whatever background its parent has, and
   * multiplies it so a white photo background disappears. An off-white studio backdrop is turned
   * white first, so it doesn't show as a darker box inside the card. */
  fit?: "cover" | "contain";
  className?: string;
};

/** A card's image, or an empty block when there is none or it fails to load. Cards name
 * themselves with visible text, so the image is decorative. */
export function CardImage({ src, fit = "cover", className }: CardImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [cleaned, setCleaned] = useState<{ src: string; url: string | null } | null>(null);
  const isCover = fit === "cover";

  useEffect(() => {
    if (isCover || src === null) {
      return;
    }

    let current = true;

    void cleanedPhoto(src).then((url) => {
      if (current) {
        setCleaned({ src, url });
      }
    });

    return () => {
      current = false;
    };
  }, [isCover, src]);

  if (src === null || src === failedSrc) {
    return <span className={joinClasses(isCover ? "block bg-surface" : "block", className)} />;
  }

  const fitClasses = isCover ? "object-cover" : "object-contain mix-blend-multiply";
  const shownSrc = (cleaned?.src === src ? cleaned.url : null) ?? src;

  return (
    <img
      src={shownSrc}
      alt=""
      onError={() => setFailedSrc(src)}
      className={joinClasses(fitClasses, className)}
    />
  );
}
