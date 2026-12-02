import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../motion.js'; // round 212: always false
import { createFreeLook, requestTiltPermission, screenAngle, tiltNeedsAsking } from '../scene/tilt.js';
import { createDragLook } from '../scene/dragLook.js';
import { landKey } from '../land.js';

// Round 144: the endless level behind The Journey 2. The three.js host (src/scene/roadView.js) loads as its own
// chunk, as the dungeon's does. Without WebGL (an old browser, the jsdom tests) a still backdrop stands in and the
// camera "arrives" at once, so the road stays playable.
const hasWebGL = () => typeof window !== 'undefined' && Boolean(window.WebGL2RenderingContext || window.WebGLRenderingContext);

// Round 175: `title` (a site id) is the title screen: the camera far over that site, above the clouds, turning. The
// landscape is `road.seed`, or `seed` before the server has sent the road. The next camera move the store asks for
// once `title` is null is the zoom down from there.
// Round 243: `veiled` hides the figure at the player's site (a follower of the void who has not come up yet), and
// `apparition` (a key, or null) plays its coming: the black hole, watched, and the figure rising out of it; `onRisen`
// is called when that is over (at once without WebGL).
// Round 255: `below` plays the descent into the Hollow ('descent', `belowSkip` for straight to the crack) and the rise
// ('ascent'); `onDescended` and `onAscended` when each is over (at once without WebGL).
// Round 256: `finale` plays the finale after the B2 test ('flight', `finaleSkip` for straight to the road; 'fading'
// after the last words; null again sends the view home); `finaleWalk` is the journey to fly back over; `onFinaleLine`,
// `onFinaleLanded` and `onFinaleEnded` as it goes (at once without WebGL).
export default function RoadView({ road, seed: titleSeed = null, titlePulled = null, title = null, shown, arrival, from, talking, insets, onArrive, onThunder = null, closed = 0, resolved = false, beat = null, tilt = false, veiled = false, apparition = null, onRisen = null, below = null, belowSkip = false, onDescended = null, onAscended = null, finale = null, finaleSkip = false, finaleWalk = null, onFinaleLine = null, onFinaleLanded = null, onFinaleEnded = null }) {
  const canvasRef = useRef(null);
  const viewRef = useRef(null);
  const arriveRef = useRef(onArrive);
  arriveRef.current = onArrive;
  const thunderRef = useRef(onThunder);
  thunderRef.current = onThunder;
  const risenRef = useRef(onRisen);
  risenRef.current = onRisen;
  const descendedRef = useRef(onDescended);
  descendedRef.current = onDescended;
  const ascendedRef = useRef(onAscended);
  ascendedRef.current = onAscended;
  const finaleRefs = useRef({});
  finaleRefs.current = { line: onFinaleLine, landed: onFinaleLanded, ended: onFinaleEnded, walk: finaleWalk };
  const seed = road?.seed ?? titleSeed ?? null;
  const titleRef = useRef(title);
  titleRef.current = title;
  const [status, setStatus] = useState(() => (hasWebGL() ? 'loading' : 'unavailable'));
  // Round 213 (issue #23): the pulls the learner has watched lower the land; a new pull is another level too.
  const pulled = road?.pulled ?? (road ? null : titlePulled) ?? null; // before the road is read, the pulls this browser remembers
  const spacing = road?.spacing ?? 1; // round 255: the graph's spacing (a developer's setting)
  const land = seed === null ? null : landKey(seed, pulled ?? [], spacing);
  const spacingRef = useRef(spacing);
  spacingRef.current = spacing;
  const pulledRef = useRef(pulled);
  pulledRef.current = pulled;
  const ruinsRef = useRef(road?.ruins ?? []); // round 259: in the land from the view's first frame
  ruinsRef.current = road?.ruins ?? [];

  // One view per landscape: a new road (another seed) is another level, on a new canvas.
  useEffect(() => {
    if (!hasWebGL() || seed === null) return undefined;
    let cancelled = false;
    let view = null;
    setStatus('loading');
    import('../scene/roadView.js').then(({ createRoadView }) => {
      if (cancelled) return;
      view = createRoadView(canvasRef.current, { seed, spacing: spacingRef.current, pulled: pulledRef.current ?? [], ruins: ruinsRef.current, reducedMotion: prefersReducedMotion(), onArrive: (mode) => arriveRef.current?.(mode), onRisen: () => risenRef.current?.(), onThunder: () => thunderRef.current?.(), onDescended: () => descendedRef.current?.(), onAscended: () => ascendedRef.current?.(),
        onFinaleLine: (line) => finaleRefs.current.line?.(line), onFinaleLanded: () => finaleRefs.current.landed?.(), onFinaleEnded: () => finaleRefs.current.ended?.() }); // round 256
      viewRef.current = view;
      if (typeof window !== 'undefined') window.__parallangRoad = view; // for the screenshot script and the console
      setStatus('ready');
    }).catch((error) => {
      console.warn('The 3D road could not start:', error);
      if (!cancelled) setStatus('unavailable');
    });
    return () => {
      cancelled = true;
      viewRef.current = null;
      view?.dispose();
    };
  }, [seed, land]);

  // The markers follow the server's view of the road.
  useEffect(() => { if (status === 'ready' && road) viewRef.current?.setRoad(road); }, [status, road]);
  // Round 175: the title screen's camera, over the site it names.
  useEffect(() => { if (status === 'ready' && title !== null) viewRef.current?.setTitle(title); }, [status, title, seed]);
  // Each camera move the store asks for is taken once (`shown` counts them). Not while the title is up.
  useEffect(() => {
    if (!road || titleRef.current !== null) return;
    if (status === 'ready') viewRef.current?.show({ at: road.at, from, mode: arrival });
    else if (status === 'unavailable') arriveRef.current?.(arrival);
  }, [status, shown, seed, land, Boolean(road) && title === null]); // round 175: also when the road comes after the title's button
  useEffect(() => { if (status === 'ready') viewRef.current?.setTalking(talking); }, [status, talking]);
  // Round 243: the follower of the void: hidden until it has come up; its coming is played once per key.
  useEffect(() => { if (status === 'ready') viewRef.current?.setVeiled(veiled); }, [status, veiled, road]);
  useEffect(() => {
    if (apparition === null) return;
    if (status === 'ready') viewRef.current?.appear();
    else if (status === 'unavailable') risenRef.current?.();
  }, [status, apparition]);
  // Round 255: the descent into the Hollow and the rise; the Hollow's module is fetched while its follower talks.
  useEffect(() => {
    if (below === 'descent') {
      if (status === 'ready') viewRef.current?.descend({ skip: belowSkip });
      else if (status === 'unavailable') descendedRef.current?.();
    } else if (below === 'ascent') {
      if (status === 'ready') viewRef.current?.ascend();
      else if (status === 'unavailable') ascendedRef.current?.();
    }
  }, [status, below]);
  useEffect(() => { if (status === 'ready' && road?.current?.descent) viewRef.current?.prefetchHollow?.(); }, [status, road?.current?.descent]);
  // Round 256: the finale: the flight and the road, the fade at the end, and home again.
  // Codex critique 2, finding 13: what was played is noted only once it is acted on (not while the renderer loads), and
  // a new renderer (a change of landscape) has played nothing.
  const finaleWas = useRef({ view: null, finale: null });
  useEffect(() => {
    if (status !== 'ready' && status !== 'unavailable') return;
    const view = status === 'ready' ? viewRef.current : null;
    const was = finaleWas.current.view === view ? finaleWas.current.finale : null;
    finaleWas.current = { view, finale };
    if (finale === 'flight' && was !== 'flight') {
      if (status === 'ready') viewRef.current?.finale({ walk: finaleRefs.current.walk ?? [], skip: finaleSkip });
      else if (status === 'unavailable') finaleRefs.current.landed?.();
    } else if (finale === 'fading' && was !== 'fading') {
      if (status === 'ready') viewRef.current?.finaleFade();
      else if (status === 'unavailable') finaleRefs.current.ended?.();
    } else if (finale === null && was !== null && status === 'ready') viewRef.current?.finaleHome();
  }, [status, finale]);
  useEffect(() => {
    if (status === 'ready' && talking) viewRef.current?.setEncounter({ closed, resolved, beatId: beat?.id ?? null, beatKind: beat?.kind ?? null });
  }, [status, talking, closed, resolved, beat]);
  useEffect(() => { if (status === 'ready' && insets) viewRef.current?.setInsets(insets); }, [status, insets]);
  // Round 194: tilt to look, as the dungeon's view has it (DungeonView.jsx, round 125). iOS Safari sends orientation
  // events only after the page has asked from inside a tap: Settings asks when the box is ticked, and on a later visit
  // the first click anywhere asks.
  useEffect(() => {
    if (status !== 'ready' || !tilt || typeof window === 'undefined') return undefined;
    const source = createFreeLook(); // round 199: the road's free look, nearly all the way round
    const onOrientation = (event) => source.orient(event, screenAngle(window), event.timeStamp / 1000);
    const listen = () => { window.removeEventListener('deviceorientation', onOrientation); window.addEventListener('deviceorientation', onOrientation); };
    const ask = () => { requestTiltPermission(window).then((answer) => { if (answer === 'granted') listen(); }); };
    listen();
    if (tiltNeedsAsking(window)) window.addEventListener('click', ask, { once: true, capture: true });
    viewRef.current?.setLook(source);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('click', ask, { capture: true });
      viewRef.current?.setLook(null);
    };
  }, [status, tilt, seed]);
  // Round 259: on a computer (a mouse; tilt off), the world can be dragged to look round (dragLook.js), with an eye
  // for a pointer over it.
  const [dragLook, setDragLook] = useState(false);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (status !== 'ready' || tilt || !canvas || typeof window === 'undefined') return undefined;
    const source = createDragLook();
    let pointer = null;
    const down = (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      pointer = event.pointerId;
      source.down(event.clientX, event.clientY);
      canvas.setPointerCapture?.(pointer);
    };
    const move = (event) => {
      if (event.pointerId !== pointer) return;
      if (source.move(event.clientX, event.clientY)) canvas.classList.add('looking');
    };
    const up = (event) => {
      if (event.pointerId !== pointer) return;
      source.up();
      canvas.classList.remove('looking');
      canvas.releasePointerCapture?.(pointer);
      pointer = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    viewRef.current?.setLook(source);
    setDragLook(true);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.classList.remove('looking');
      viewRef.current?.setLook(null);
      setDragLook(false);
    };
  }, [status, tilt, seed, land]);

  return (
    <div className={`level level-${status}${dragLook ? ' level-drag-look' : ''}`} aria-hidden="true">
      <canvas key={land ?? 'none'} ref={canvasRef} className="level-canvas" />
      {status === 'unavailable' && <div className="level-backdrop road-backdrop" />}
    </div>
  );
}
