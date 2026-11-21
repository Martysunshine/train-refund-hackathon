/**
 * Browser only. Phone photos are often 4–12 MB; the reader needs far less. Large images are
 * scaled down to 2000 px on the long edge and re-encoded as JPEG before upload, which keeps
 * them under the 5 MB limit and makes the read faster. PDFs and small images pass unchanged.
 * Anything the browser cannot decode (e.g. HEIC on desktop) is sent as is; the server decides.
 */
const MAX_EDGE = 2000;
const KEEP_BELOW_BYTES = 1_500_000;
const PASS_THROUGH = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function prepareTicketFile(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= KEEP_BELOW_BYTES && PASS_THROUGH.has(file.type)) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return file;
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}
