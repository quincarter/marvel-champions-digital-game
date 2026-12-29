/** How long a page may be held back for the pictures its entrance needs. */
const PICTURE_WAIT_MS = 1200;

/** Whether the picture at `src` can be drawn at once: false for none, one that fails, and one that takes too long. */
export async function pictureReady(src: string | null): Promise<boolean> {
  if (src === null) return false;
  const image = new Image();
  image.src = src;
  return Promise.race([
    image.decode().then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), PICTURE_WAIT_MS)),
  ]);
}
