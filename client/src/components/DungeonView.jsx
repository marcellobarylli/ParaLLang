import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../motion.js'; // round 212: always false
import { createFreeLook, requestTiltPermission, screenAngle, tiltNeedsAsking } from '../scene/tilt.js';
import { useDragLook } from './useDragLook.js';
import { afterFrames } from '../afterFrames.js';

// Round 115: the level behind the dungeon screen. The three.js host (src/scene/levelView.js) loads as its own chunk
// after the first paint. Without WebGL (an old browser, the jsdom tests) a still backdrop stands in, and the camera
// "arrives" at once, so the game stays playable.
// Round 125: with `tilt` on, the phone's orientation turns the camera's look at a site (scene/tilt.js).
// Round 119: the labels are the numbers of the sites out of the fog; the current site also shows its name.
const MOVING = new Set(['approach', 'walk', 'enter']);
const ORBITS = new Set(['attract', 'world', 'overview', 'victory']); // round 259: no drag look

// Round 218: on the owner's phone the road's gate in Ta Prohm showed only the green backdrop: the level's code is a
// chunk of its own, first asked for when a place is entered, and a page left open over a deploy asks for a chunk the
// site no longer has (its name carries the old build's hash). The chunk is now asked for once the game has started
// (`preloadLevel`), a failed import is tried again, and the level's start (a WebGL context the phone may not give at
// once, the road's own being let go in the same moment) is tried three times.
let levelModule = null;
const importLevel = () => import('../scene/levelView.js');
export function preloadLevel() {
  if (!levelModule) levelModule = importLevel().catch(() => importLevel()).catch((error) => { levelModule = null; throw error; });
  return levelModule;
}
const START_TRIES = [0, 400, 1500]; // ms before each try
const hasWebGL = () => typeof window !== 'undefined' && Boolean(window.WebGL2RenderingContext || window.WebGLRenderingContext);

// Round 204: `seed` is the road's: the level then has the road's time of day and weather (levelView.js).
// 2026-12-05: `biome` is the road's country where the dungeon is entered (a key of BIOMES, or 'snow'): the level
// takes its look (aesthetic's scene/skins.js).
export default function DungeonView({ dungeon, phase, siteIndex, walkFrom, sites = {}, insets, onArrive, closed = 0, resolved = false, beat = null, tilt = false, seed = null, biome = null, onThunder = null, glitch = false, keeper = null, duel = null, onWound = null, onDuelSound = null, throwRef = null, slashRef = null, practiceRef = null, onReady = null }) {
  const canvasRef = useRef(null);
  const readyRef = useRef(onReady); // 2026-12-06: the view has drawn its first frames (or cannot be drawn)
  readyRef.current = onReady;
  const viewRef = useRef(null);
  const labelRefs = useRef([]);
  const arriveRef = useRef(onArrive);
  arriveRef.current = onArrive;
  const thunderRef = useRef(onThunder);
  thunderRef.current = onThunder;
  const woundRef = useRef(onWound); // 2026-12-05: the duel's blow that got through
  woundRef.current = onWound;
  const duelSoundRef = useRef(onDuelSound); // 2026-12-05: the duel's sounds
  duelSoundRef.current = onDuelSound;
  const [status, setStatus] = useState(() => (hasWebGL() ? 'loading' : 'unavailable'));

  useEffect(() => {
    if (!hasWebGL()) { readyRef.current?.(); return undefined; }
    let cancelled = false;
    let view = null;
    // Round 133: another place is another level. The effects below wait for the new view, and the canvas is a new
    // element (its key), because the view that is disposed gives up the old one's WebGL context.
    setStatus('loading');
    let retry = null;
    const start = (createLevelView, attempt) => {
      if (cancelled) return;
      try {
        view = createLevelView(canvasRef.current, { dungeon, seed, biome, glitch, reducedMotion: prefersReducedMotion(), onArrive: (mode) => arriveRef.current?.(mode), onThunder: () => thunderRef.current?.(), onWound: () => woundRef.current?.(), onDuelSound: (kind, delay) => duelSoundRef.current?.(kind, delay) });
      } catch (error) {
        view = null;
        if (attempt + 1 < START_TRIES.length) { retry = setTimeout(() => start(createLevelView, attempt + 1), START_TRIES[attempt + 1]); return; }
        console.warn('The 3D level could not start:', error);
        setStatus('unavailable');
        readyRef.current?.();
        return;
      }
      view.setLabels(labelRefs.current);
      viewRef.current = view;
      if (throwRef) throwRef.current = view.wordThrow ?? null; // 2026-12-05: the 3D Word Pop
      if (slashRef) slashRef.current = view.wordSlash ?? null; // 2026-12-05: Word Slash
      if (practiceRef) practiceRef.current = view; // 2026-12-06: the menu's Minigames (setPractice, canPractise)
      if (typeof window !== 'undefined') window.__parallangLevel = view; // for the screenshot script and the console
      setStatus('ready');
      afterFrames(() => { if (!cancelled) readyRef.current?.(); });
    };
    preloadLevel().then(({ createLevelView }) => start(createLevelView, 0)).catch((error) => {
      console.warn('The 3D level could not be loaded:', error);
      if (!cancelled) { setStatus('stale'); readyRef.current?.(); }
    });
    return () => {
      cancelled = true;
      clearTimeout(retry);
      viewRef.current = null;
      if (throwRef) throwRef.current = null;
      if (slashRef) slashRef.current = null;
      if (practiceRef) practiceRef.current = null;
      // Round 160: a level that is left is gone: on the road no dungeon exists until one is entered.
      if (typeof window !== 'undefined' && window.__parallangLevel === view) window.__parallangLevel = undefined;
      view?.dispose();
    };
  }, [dungeon.id, dungeon.level, seed, biome]);

  // Round 205: "Glitch" in Settings, applied at once.
  useEffect(() => { if (status === 'ready') viewRef.current?.setGlitch?.(glitch); }, [status, glitch]);

  useEffect(() => {
    if (status === 'ready') viewRef.current?.setPhase({ phase, siteIndex, walkFrom });
    else if ((status === 'unavailable' || status === 'stale') && MOVING.has(phase)) arriveRef.current?.(phase);
  }, [status, phase, siteIndex, walkFrom]);

  // Round 116: the conversation moves the camera at its site. After the phase effect, so a new site starts unshaped.
  useEffect(() => {
    if (status === 'ready' && phase === 'encounter') viewRef.current?.setEncounter({ closed, resolved, beatId: beat?.id ?? null, beatKind: beat?.kind ?? null });
  }, [status, phase, siteIndex, closed, resolved, beat]);
  // 2026-12-05 (the owner): the duel at the site (scene/duel.js): on in a conversation, each exchange played once.
  useEffect(() => { if (status === 'ready') viewRef.current?.setDuel?.(phase === 'encounter' && duel ? duel : { on: false }); }, [status, phase, duel]);

  // Round 125: tilt to look. iOS Safari sends orientation events only after the page has asked from inside a tap:
  // Settings asks when the box is ticked, and on a later visit the first click anywhere asks.
  useEffect(() => {
    if (status !== 'ready' || !tilt || typeof window === 'undefined') return undefined;
    const source = createFreeLook(); // round 200: the road's free look, nearly all the way round (round 199)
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
  }, [status, tilt]);

  // Round 259: the mouse drags the look round on a computer, as on the road (useDragLook.js); not while the camera
  // circles the level (the title's orbit, the world map, the overview, the victory).
  const dragLook = useDragLook(canvasRef, viewRef, status === 'ready' && !tilt && !ORBITS.has(phase), dungeon.id);

  useEffect(() => { if (status === 'ready' && insets) viewRef.current?.setInsets(insets); }, [status, insets]);
  // Round 119: the fog. A hidden site has a dark patch over it, no ribbon and no label.
  useEffect(() => { if (status === 'ready') viewRef.current?.setProgress(sites); }, [status, sites]);
  // The owner (2026-12-05): the road's character at the gate's site, dressed as on the road (levelView setKeeper).
  useEffect(() => { if (status === 'ready') viewRef.current?.setKeeper?.(keeper); }, [status, keeper?.site, keeper?.name, keeper?.hue, keeper?.cloaks]);

  return (
    <>
    <div className={`level level-${status}${dragLook ? ' level-drag-look' : ''}`} aria-hidden="true">
      <canvas key={dungeon.id} ref={canvasRef} className="level-canvas" />
      {(status === 'unavailable' || status === 'stale') && <div className="level-backdrop" />}
      {status === 'ready' && (
        <div className={`site-labels${phase === 'overview' ? ' shown' : ''}`}>
          {dungeon.sites.map((site, index) => {
            const state = sites[site.id]?.state ?? 'hidden';
            return (
              <div className={`site-label site-${state}${sites[site.id]?.cleared ? ' cleared' : ''}`} key={site.id} hidden={state === 'hidden'} ref={(element) => { labelRefs.current[index] = element; }}>
                <span className="site-number">{index + 1}</span>
                {state === 'current' && <span className="site-name">{site.name}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
    {status === 'stale' && (
      <div className="level-stale" role="status">
        <span>The game was updated while this page was open, so this place cannot be drawn.</span>
        <button type="button" className="secondary-button" onClick={() => window.location.reload()}>Reload</button>
      </div>
    )}
    </>
  );
}
