import { useEffect, useState } from "react";

import { joinClasses } from "@/design-system/utils/join-classes";

// The darkest backdrop treated as a studio sweep worth lifting to white. Of the 39 catalog shots, 25
// sit on #ffffff, 11 on #f6f6f6, and one dress on a #eeeee9 wall. A darker corner is a scene, so it
// stays as it is.
const DARKEST_LIFTED_BACKDROP = 235;

// Shared across cards, so a photo shown twice is read once.
const backdropLifts = new Map<string, Promise<number>>();

/** The brightness that turns a contained photo's off-white backdrop white, so multiply drops it
 * into the card like a white one. 1 when there's nothing to lift or the photo can't be read. */
function backdropLift(src: string): Promise<number> {
  let lift = backdropLifts.get(src);

  if (lift === undefined) {
    lift = readCorner(src).then(liftFor, () => 1);
    backdropLifts.set(src, lift);
  }

  return lift;
}

function liftFor([red, green, blue, alpha]: Uint8ClampedArray): number {
  const brightest = Math.max(red, green, blue);

  if (alpha < 255 || brightest < DARKEST_LIFTED_BACKDROP) {
    return 1;
  }

  return 255 / brightest;
}

// A separate load, so a host without CORS only skips the lift instead of breaking the shown image.
function readCorner(src: string): Promise<Uint8ClampedArray> {
  return new Promise((resolve, reject) => {
    const photo = new Image();
    photo.crossOrigin = "anonymous";
    photo.onerror = () => reject(new Error(`couldn't load ${src}`));
    photo.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("no 2d canvas context"));

        return;
      }

      context.drawImage(photo, 0, 0, 1, 1, 0, 0, 1, 1);
      resolve(context.getImageData(0, 0, 1, 1).data);
    };

    photo.src = src;
  });
}

type CardImageProps = {
  src: string | null;
  /** `contain` shows a whole product or outfit shot on whatever background its parent has, and
   * multiplies it so a white photo background disappears. An off-white one is brightened to white
   * first, so it doesn't show as a darker box inside the card. */
  fit?: "cover" | "contain";
  className?: string;
};

/** A card's image, or an empty block when there is none or it fails to load. Cards name
 * themselves with visible text, so the image is decorative. */
export function CardImage({ src, fit = "cover", className }: CardImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [lifted, setLifted] = useState<{ src: string; lift: number } | null>(null);
  const isCover = fit === "cover";

  useEffect(() => {
    if (isCover || src === null) {
      return;
    }

    let current = true;

    void backdropLift(src).then((lift) => {
      if (current) {
        setLifted({ src, lift });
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
  const lift = lifted?.src === src ? lifted.lift : 1;

  return (
    <img
      src={src}
      alt=""
      onError={() => setFailedSrc(src)}
      className={joinClasses(fitClasses, className)}
      style={lift === 1 ? undefined : { filter: `brightness(${lift})` }}
    />
  );
}
