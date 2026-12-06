// 2026-12-06: calls `done` once the browser has drawn `count` frames: a 3D view just made has then compiled its shaders
// and drawn its place, so the black over it can fade.
export function afterFrames(done, count = 3) {
  if (count <= 0) done();
  else requestAnimationFrame(() => afterFrames(done, count - 1));
}
