import { useState } from "react";

import { joinClasses } from "@/design-system/utils/join-classes";

type CardImageProps = {
  src: string | null;
  /** `contain` shows a whole product or outfit shot on whatever background its parent has, and
   * multiplies it so a white photo background disappears. */
  fit?: "cover" | "contain";
  className?: string;
};

/** A card's image, or an empty block when there is none or it fails to load. Cards name
 * themselves with visible text, so the image is decorative. It fades in once it has loaded. */
export function CardImage({ src, fit = "cover", className }: CardImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const isCover = fit === "cover";

  if (src === null || src === failedSrc) {
    return <span className={joinClasses(isCover ? "block bg-surface" : "block", className)} />;
  }

  const fitClasses = isCover ? "object-cover" : "object-contain mix-blend-multiply";
  const loaded = loadedSrc === src;

  return (
    <img
      // A cached image can finish before React attaches onLoad, so it is checked on mount too.
      ref={(image) => {
        if (image?.complete && image.naturalWidth > 0) {
          setLoadedSrc(src);
        }
      }}
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      className={joinClasses(
        `${fitClasses} transition-opacity duration-base ${loaded ? "opacity-100" : "opacity-0"}`,
        className,
      )}
    />
  );
}
