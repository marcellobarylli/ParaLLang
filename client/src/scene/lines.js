// The 3D views' internal resolution: the lines on the short side of the picture (the PS1's 240 on a phone). It was
// 240 on every screen, so on a laptop or a monitor each game pixel was four or five screen pixels and the picture
// grainy. The lines now follow the view's short side in CSS pixels, so a game pixel is the size on the screen it is
// on a phone, up to three times the phone's lines.
export const PHONE_LINES = 240;
export const PHONE_SHORT_SIDE = 390; // CSS px: an iPhone's width in portrait
export const MAX_LINES = 3 * PHONE_LINES;

/** The internal lines for a view `width` × `height` CSS pixels: 240 on a phone, more on a larger screen, 720 at most. */
export function linesFor(width, height) {
  const short = Math.min(width, height);
  if (!(short > 0)) return PHONE_LINES;
  return Math.max(PHONE_LINES, Math.min(MAX_LINES, Math.round((PHONE_LINES * short) / PHONE_SHORT_SIDE)));
}
