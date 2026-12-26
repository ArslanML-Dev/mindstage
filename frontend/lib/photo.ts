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
