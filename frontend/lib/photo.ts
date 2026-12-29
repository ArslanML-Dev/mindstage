import { lightOffice } from "./office";

/** A photo from the phone, made small enough to send quickly: a JPEG data URL under the API's limit. */
export async function smallPhoto(file: File, most = 540_000): Promise<string> {
  const img = await createImageBitmap(file), c = document.createElement("canvas");
  for (const [side, quality] of [[1400, 0.8], [1200, 0.65], [900, 0.6], [700, 0.5]]) {
    const s = Math.min(1, side / Math.max(img.width, img.height));
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", quality);
    if (url.length < most) return url;
  }
  throw new Error("too big");
}

/** A photo of notes, small enough to upload quickly and still sharp on a classroom board. Office files get smaller pictures too; any other file is left alone. */
export async function lightFile(file: File): Promise<File> {
  if (/\.(pptx|ppsx|docx|odp|odt)$/i.test(file.name)) return lightOffice(file);
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const img = await createImageBitmap(file), s = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    if (s === 1 && file.size < 900_000) return file;
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; } // the server says what is wrong with it
}
