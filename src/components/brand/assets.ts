/**
 * Generated brand imagery (Higgsfield renders, optimised to AVIF and WebP).
 * Files live in public/brand with a content hash in the name, so they can be cached forever.
 * Regenerate the files and this manifest together; do not edit by hand.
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
  avifSrcSet: "/brand/hero-480.276dc0d9.avif 480w, /brand/hero-720.4c41e5a6.avif 720w, /brand/hero-1080.0c286b23.avif 1080w, /brand/hero-1440.30e5945c.avif 1440w",
  webpSrcSet: "/brand/hero-480.590b24cd.webp 480w, /brand/hero-720.a7192e0a.webp 720w, /brand/hero-1080.6c4ea22f.webp 1080w",
  fallback: "/brand/hero-720.a7192e0a.webp",
};

export const trainSide: ResponsiveImage = {
  width: 480,
  height: 128,
  avifSrcSet: "/brand/train-side-160.8cb9de4a.avif 160w, /brand/train-side-320.fe6221cb.avif 320w, /brand/train-side-480.d951e799.avif 480w",
  webpSrcSet: "/brand/train-side-160.70d88cca.webp 160w, /brand/train-side-320.a5165941.webp 320w, /brand/train-side-480.3da38748.webp 480w",
  fallback: "/brand/train-side-320.a5165941.webp",
};
