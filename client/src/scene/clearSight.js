// 2026-12-06 (the owner): once the Ninja has leapt back (leap.js), a wall, a tree or a rise of the land may stand between
// the eye and the character. While the leap lasts, from its first frame to the last of the leap forward, nothing of the
// world between the two is drawn but the ground (aesthetic's setClearView). On the road and in every legacy dungeon.
import { Vector3 } from 'three';
import { setClearView } from '@parallang/aesthetic';

const feet = new Vector3();

/** Once a frame, after the camera is placed. `back` is the leap's (0 standing), `foe` the duel's, or null. */
export function clearSight(uniforms, { back = 0, foe = null, camera, heightAt }) {
  if (!(back > 0) || !foe) { setClearView(uniforms, null); return; }
  foe.group.getWorldPosition(feet);
  const eye = camera.position.toArray();
  setClearView(uniforms, { eye, feet: feet.toArray(), floor: heightAt(eye[0], eye[2]) });
}
