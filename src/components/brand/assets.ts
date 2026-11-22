/**
 * Generated brand imagery (Higgsfield renders, optimised to AVIF and WebP).
 * Files live in public/brand with a content hash in the name, so they can be cached forever.
 * Regenerate the files and this manifest together; do not edit by hand.
 * The hero is the green render recoloured to a white ICE-like livery with scripts/ice-livery.py.
 */
export interface ResponsiveImage {
  /** Intrinsic aspect ratio, width / height. */
  width: number;
  height: number;
  avifSrcSet: string;
  webpSrcSet: string;
  /** Fallback for browsers without srcset support. */
  fallback: string;
}

export const heroTrain: ResponsiveImage = {
  width: 1440,
  height: 726,
  avifSrcSet: "/brand/hero-480.b665d0ce.avif 480w, /brand/hero-720.456b6c45.avif 720w, /brand/hero-1080.d85d72ba.avif 1080w, /brand/hero-1440.eea3c5a7.avif 1440w",
  webpSrcSet: "/brand/hero-480.0d94c3a1.webp 480w, /brand/hero-720.cbfb5d71.webp 720w, /brand/hero-1080.6bf51f4e.webp 1080w",
  fallback: "/brand/hero-720.cbfb5d71.webp",
};

export const trainSide: ResponsiveImage = {
  width: 480,
  height: 128,
  avifSrcSet: "/brand/train-side-160.8cb9de4a.avif 160w, /brand/train-side-320.fe6221cb.avif 320w, /brand/train-side-480.d951e799.avif 480w",
  webpSrcSet: "/brand/train-side-160.70d88cca.webp 160w, /brand/train-side-320.a5165941.webp 320w, /brand/train-side-480.3da38748.webp 480w",
  fallback: "/brand/train-side-320.a5165941.webp",
};
