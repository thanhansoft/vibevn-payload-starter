// The photos of a sub-page hero, each picture once. Payload keeps one
// upload as several files (the original and its sizes, "-1200x800.webp"),
// and an upload sent twice gets "-1", "-2": those are the same picture.
// Names that differ otherwise (another random suffix) are kept: when not
// sure, the photo stays.

// "…/may-rua-nkr2-1200x800.webp?v=1" -> "…/may-rua-nkr2".
export function photoKey(url: string): string {
  let path = url.split(/[?#]/)[0]!.toLowerCase();
  path = path.replace(/\.[a-z0-9]{2,5}$/, "");
  for (;;) {
    const next = path.replace(/-\d{2,5}x\d{2,5}$/, "").replace(/-\d{1,2}$/, "");
    if (next === path) return path;
    path = next;
  }
}

export function heroPhotos(images: ReadonlyArray<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const photos: string[] = [];
  for (const url of images) {
    if (!url) continue;
    const key = photoKey(url);
    if (seen.has(key)) continue;
    seen.add(key);
    photos.push(url);
  }
  return photos;
}
