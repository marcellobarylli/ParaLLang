import { useEffect, useState } from 'react';
import { IMMERSION, NARRATOR_VOICES, PANEL_OPACITY, VOLUME, WAIT_MODES, clampImmersion, clampPanelOpacity, volumesOf } from '../display.js';
import { BUILD_ID } from '../build.js';
import { requestTiltPermission } from '../scene/tilt.js';
import { describeViewport, latestBuild, measureViewport, reloadPage } from '../viewport.js';
import { HOLLOW_SPREADS, SPACINGS, hollowSpread, setHollowSpread, setTreesUnderSites, treesUnderSites } from '../devSettings.js';
import SaveGuide from './SaveGuide.jsx';

// Round 118: which build runs, what the browser reports about its viewport (so a screenshot of Settings carries
// both), whether the site holds a newer build, and a reload that goes past the browser's cache.
const SITE = { build: BUILD_ID, latestBuild, reload: reloadPage, viewport: measureViewport, requestTilt: () => requestTiltPermission() };
// Round 125: what the browser answered when the box was ticked, if it was not a yes.
const TILT_ANSWERS = { denied: 'This browser refused access to the phone\'s motion sensor, so the view will not move.', unsupported: 'This device reports no motion sensor.' };

// Round 114: the server URL and the access token (PARALLANG_TOKEN on the server). Both stay in this browser's
// localStorage; the token is sent as X-ParaLLang-Token. A blank URL means this page's own /api (the dev proxy).
// Round 117: the opacity of the text panels over the level. The slider applies at once and needs no save; the sheet
// takes the same background, so it shows the result while the slider moves.
// Round 129: "Beginner mode": a mistake in an answer is corrected for a heart and the conversation moves on.
// Round 127: "Ambient music" switches the generated background music (ambience.js).
// Round 126: "Character voices" switches the reading aloud of new lines, and the sheet says what this browser can do.
// Round 125: "Tilt to look". Ticking the box is the tap from which the page may ask iOS for the phone's orientation.
// Round 153: "Checking": strict (an answer is marked) or light (nothing is marked; the character works out what was meant).
// Round 144: "Your save": when this browser last copied the save, a download of the copy as a file, and a file put back.
// Round 173: "Streamlined": on Journathan Returns, each unit is one conversation; finishing it completes the unit.
// Round 172: the sheet is in categories (Audio, Language and learning, Display and controls, Your save, Connection,
// This build), each a section that opens and closes. Audio holds four volume sliders: Master, Music, Effects (the
// rain, the thunder and the other sounds of the place) and Voices.
// The owner (2026-12-05): the switches between the default design and a kept alternative (Minimalist, Absurdist,
// Streamlined, Glitch, Cloaked characters, 3D Word Pop) are in "Developer", below developer mode's own tools.

/** One category of the sheet: a heading that opens and closes it. */
function Group({ title, open = false, children }) {
  return (
    <details className="settings-group" open={open}>
      <summary>{title}</summary>
      <div className="settings-group-body">{children}</div>
    </details>
  );
}

const VOLUME_ROWS = Object.freeze([
  ['master', 'Master volume', 'Everything the game plays.'],
  ['music', 'Music volume', 'The quiet chords in the background.'],
  ['effects', 'Effects volume', 'Rain, thunder and the other sounds of the place.'],
  ['voice', 'Voice volume', 'The characters and the narrator reading aloud.'],
]);

/** A volume slider, 0 to 100 %. */
function VolumeSlider({ channel, label, note, value, onChange, disabled = false }) {
  const percent = Math.round(value * 100);
  const id = `settings-volume-${channel}`;
  return (
    <>
      <div className="setting-row"><label htmlFor={id}>{label}</label><output htmlFor={id}>{percent}%</output></div>
      <input id={id} type="range" min={VOLUME.min * 100} max={VOLUME.max * 100} step={VOLUME.step * 100} disabled={disabled}
        value={percent} aria-valuetext={`${percent}%`} onChange={(event) => onChange(channel, Number(event.target.value) / 100)} />
      <small>{note}</small>
    </>
  );
}

// Round 213: "Developer": with developer mode on, a jump to any unit of the curriculum, or to the last conversation
// of a gate (after every third unit), for trying what happens there. The gate that ends a stage pulls the land
// (round 243: every stage, A1.1 to A1.2 too; round 213 had it at the end of a level).
const GATE_EVERY = 3; // server/src/road/pacing.js PACING.gateEvery
/** The places a developer can jump to, in the curriculum's order: [{ value, label }], `value` "unit:<id>" or "gate:<id>". */
export function jumpTargets(curriculum, streamlined = true) {
  const stages = curriculum?.stages ?? [];
  // A stage beside its level: 'A1.1', 'A1.2' (server/src/road/pacing.js stageLabel).
  const labelOf = (stage) => `${stage.cefr}.${stages.filter((other) => other.cefr === stage.cefr).findIndex((other) => other.id === stage.id) + 1}`;
  const units = stages.flatMap((stage) => stage.units.map((unit) => ({ ...unit, cefr: stage.cefr, stage: labelOf(stage) })));
  const targets = [];
  units.forEach((unit, index) => {
    targets.push({ value: `unit:${unit.id}`, label: `${unit.cefr} · ${index + 1}. ${unit.title}` });
    const next = units[index + 1];
    const rises = Boolean(next) && next.stage !== unit.stage;
    if (streamlined ? (index + 1) % GATE_EVERY === 0 : true) {
      // Round 251: the gate that ends a level can also be jumped to at its first conversation, so its whole route is walked.
      if (streamlined && next && next.cefr !== unit.cefr) targets.push({ value: `gatefirst:${unit.id}`, label: `${unit.cefr} · the gate after ${index + 1}, from its first conversation (Angkor Wat, all five)` });
      if (streamlined || rises) targets.push({ value: `gate:${unit.id}`, label: `${unit.cefr} · the gate after ${index + 1}${streamlined ? ', its last conversation' : ''}${rises ? ` (then ${next.stage}: the land is pulled)` : ''}` });
    }
  });
  return targets;
}

// Device link codes (2026-12-02): a short code that lets another device play this game. The code is shown until it
// runs out; another press makes a new one (the old one stops working).
function LinkDevice({ onLink }) {
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    setLink(await onLink());
    setBusy(false);
  };
  const until = link?.expiresAt ? new Date(link.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <div className="link-device">
      <button type="button" className="secondary-button" onClick={make} disabled={busy}>{busy ? 'Making a code…' : link?.code ? 'Make a new code' : 'Link another device'}</button>
      {link?.code && (
        <>
          <p className="link-code" aria-label={`Link code ${link.code.split('').join(' ')}`}>{link.code}</p>
          <small role="status">On the other device, open the game and go to Menu, Save slots, Join from another device, and type this code. It works once, until {until}. Both devices then play this same game: play on one at a time.</small>
        </>
      )}
      {link?.error && <small role="alert">{link.error}</small>}
    </div>
  );
}

export default function SettingsSheet({ settings, onSave, onClose, dev = false, onDev = null, curriculum = null, onJump = null, jumping = false, spacing = 1, onSpacing = null, panelOpacity = PANEL_OPACITY.default, onPanelOpacity, tiltLook = false, onTiltLook, beginner = true, onBeginner, light = false, onLight, follow = true, onFollow = null, wordReveal = true, onWordReveal = null, minimalist = true, onMinimalist = null, absurdist = false, onAbsurdist = null, waitMode = WAIT_MODES[0].id, onWaitMode = null, glitch = false, onGlitch = null, cloaks = false, onCloaks = null, classicGames = false, onClassicGames = null, streamlined = true, onStreamlined, immersion = IMMERSION.default, onImmersion, immersionAuto = false, onImmersionAuto = null, languageName = null, music = true, onMusic, musicSupported = true, voices = true, onVoices, narrator = true, onNarrator = null, narratorVoice = NARRATOR_VOICES[0].id, onNarratorVoice = null, speechSupport = { speak: true, listen: true }, volume = null, onVolume = null, site = SITE, savedAt = null, onExportCopy = null, onImportCopy = null, saveStore = null, onLinkDevice = null }) {
  const immersionPercent = Math.round(clampImmersion(immersion) * 100);
  const [serverUrl, setServerUrl] = useState(settings.serverUrl);
  const [token, setToken] = useState(settings.token);
  const submit = (event) => {
    event.preventDefault();
    onSave({ serverUrl, token });
  };
  const [tiltAnswer, setTiltAnswer] = useState(null);
  const changeTilt = (event) => {
    const on = event.target.checked;
    setTiltAnswer(null);
    if (on) Promise.resolve(site.requestTilt?.() ?? 'granted').then(setTiltAnswer, () => setTiltAnswer('denied'));
    onTiltLook(on);
  };
  const [copyNote, setCopyNote] = useState(null);
  const download = async () => {
    const text = await onExportCopy();
    if (!text) { setCopyNote('There is no copy yet: play a conversation first.'); return; }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `parallang-save-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setCopyNote('The save was written to a file.');
  };
  const upload = async (event) => {
    const [file] = event.target.files ?? [];
    event.target.value = '';
    if (!file) return;
    setCopyNote((await onImportCopy(await file.text())) ? 'The save was loaded.' : 'That file could not be loaded.');
  };
  const percent = Math.round(clampPanelOpacity(panelOpacity) * 100);
  const [newest, setNewest] = useState(null);
  useEffect(() => {
    let current = true;
    Promise.resolve(site.latestBuild()).then((build) => { if (current) setNewest(build); }, () => {});
    return () => { current = false; };
  }, [site]);
  const outdated = Boolean(newest) && newest !== site.build;
  // Round 213: the developer's jump.
  const targets = jumpTargets(curriculum, streamlined);
  const [target, setTarget] = useState('');
  const [unpull, setUnpull] = useState(false);
  const [jumpNote, setJumpNote] = useState(null);
  const jump = async () => {
    const [kind, unitId] = (target || targets[0]?.value || '').split(':');
    if (!unitId) return;
    setJumpNote(null);
    const done = await onJump({ unitId, gate: kind === 'gate' || kind === 'gatefirst', first: kind === 'gatefirst', unpull });
    setJumpNote(done ? (kind === 'gate' || kind === 'gatefirst' ? 'Done. The gate is the next site: walk on, and finish its conversation.' : 'Done. The unit\'s conversation waits where you stand.') : 'The jump failed. Is the road open, and the server connected?');
  };
  // Round 255: the graph's spacing (the server's, the save moved over) and the Hollow's spread (this browser's).
  const [spacingNote, setSpacingNote] = useState(null);
  const respace = async (value) => {
    setSpacingNote(null);
    const done = await onSpacing(value);
    setSpacingNote(done ? `Done. The road's sites are ${Math.round(88 * value)} m apart; you stand at the nearest one to where you were.` : 'The spacing could not be changed. Is the road open, and the server connected?');
  };
  const [spread, setSpread] = useState(() => hollowSpread());
  // The owner (2026-12-05): "Trees under the sites" lays the graph out at the Hollow's spread and builds the Hollow at
  // 1x, so each trunk stands below its site; off, the graph goes back to 1x.
  const [under, setUnder] = useState(() => treesUnderSites());
  const putUnder = (on) => { setUnder(setTreesUnderSites(on)); const target = on ? spread : 1; if (onSpacing && target !== spacing) respace(target); };
  const respread = (value) => { const kept = setHollowSpread(value); setSpread(kept); if (under && onSpacing && kept !== spacing) respace(kept); };
  const volumes = volumesOf(volume);
  const variants = Boolean(onMinimalist || onAbsurdist || onStreamlined || onGlitch || onCloaks);
  return (
    <div className="sheet-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form className="settings-sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title" onSubmit={submit}>
        <h2 id="settings-title">Settings</h2>
        {(onVolume || onMusic || onVoices) && (
          <Group title="Audio" open>
            {onVolume && VOLUME_ROWS.map(([channel, label, note]) => (
              <VolumeSlider key={channel} channel={channel} label={label} note={note} value={volumes[channel]} onChange={onVolume}
                disabled={(channel === 'music' && !musicSupported) || (channel === 'voice' && !speechSupport.speak)} />
            ))}
            {onMusic && (
              <>
                <label className="setting-check" htmlFor="settings-music">
                  <input id="settings-music" type="checkbox" checked={music} onChange={(event) => onMusic(event.target.checked)} disabled={!musicSupported} />
                  <span>Ambient music</span>
                </label>
                <small>{musicSupported ? 'Quiet chords in the background. They drop while a character speaks and stop while you speak.' : 'This browser cannot play it.'}</small>
              </>
            )}
            {onVoices && (
              <>
                <label className="setting-check" htmlFor="settings-voices">
                  <input id="settings-voices" type="checkbox" checked={voices} onChange={(event) => onVoices(event.target.checked)} disabled={!speechSupport.speak} />
                  <span>Character voices</span>
                </label>
                <small>{speechSupport.speak ? 'Each character reads its lines aloud in its own voice. A line\'s 🔊 repeats it.' : 'This browser cannot read aloud.'}</small>
                {onNarrator && (
                  <>
                    <label className="setting-check" htmlFor="settings-narrator">
                      <input id="settings-narrator" type="checkbox" checked={narrator} onChange={(event) => onNarrator(event.target.checked)} disabled={!speechSupport.speak || !voices || minimalist} />
                      <span>Narrator reads aloud</span>
                    </label>
                    <small>{minimalist ? 'Minimalist has no narration to read.' : 'A storyteller reads the narration in English before each line and on the way; its words in the language are said as they sound.'}</small>
                    {onNarratorVoice && (
                      <>
                        <label htmlFor="settings-narrator-voice">Narrator's voice</label>
                        <select id="settings-narrator-voice" value={narratorVoice} onChange={(event) => onNarratorVoice(event.target.value)} disabled={!speechSupport.speak || !voices || (!narrator && !minimalist)}>
                          {NARRATOR_VOICES.map((each) => <option key={each.id} value={each.id}>{each.label}</option>)}
                        </select>
                        <small>{minimalist ? 'The hosted voice that reads the ending\'s narration. Each character has a voice of its own.' : 'The hosted voice that reads the narration, where the server has one.'}</small>
                      </>
                    )}
                  </>
                )}
                <small>{speechSupport.listen ? 'The 🎤 beside the reply box writes what you say. You send it.' : 'This browser cannot listen. The keyboard\'s own microphone key still writes what you say.'}</small>
              </>
            )}
          </Group>
        )}
        {(onImmersion || onLight || onBeginner) && (
          <Group title="Language and learning">
            {onImmersion && (
              <>
                {onImmersionAuto && (
                  <label className="setting-check" htmlFor="settings-immersion-auto">
                    <input id="settings-immersion-auto" type="checkbox" checked={immersionAuto} onChange={(event) => onImmersionAuto(event.target.checked)} />
                    <span>Follow my level</span>
                  </label>
                )}
                <div className="setting-row"><label htmlFor="settings-immersion">{`How much ${languageName ?? 'of the language'} the characters speak`}</label><output htmlFor="settings-immersion">{immersionAuto && onImmersionAuto ? 'My level' : `${immersionPercent}%`}</output></div>
                <input id="settings-immersion" type="range" min={IMMERSION.min * 100} max={IMMERSION.max * 100} step={IMMERSION.step * 100}
                  value={immersionPercent} aria-valuetext={`${immersionPercent}%`} onChange={(event) => onImmersion(Number(event.target.value) / 100)} />
                <small>{immersionAuto && onImmersionAuto
                  ? `Following your level: a beginner hears mostly English with ${languageName ?? 'the language'} woven in, and more ${languageName ?? 'of the language'} as you go on. Move the slider to choose a share yourself.`
                  : immersionPercent >= 100
                  ? `Every line a character speaks is in ${languageName ?? 'the language you are learning'}. Its translation shows under it, sentence by sentence in matching colours, and costs nothing.`
                  : `About ${immersionPercent}% of each line is in ${languageName ?? 'the language you are learning'} and the rest in English. The translation of the line you are answering is a hint. At 100% it is free.`} It applies from the character's next line.</small>
              </>
            )}
            {onLight && (
              <>
                <fieldset className="setting-choice">
                  <legend>How answers are checked</legend>
                  <label><input type="radio" name="settings-checking" checked={!light} onChange={() => onLight(false)} /><span>Strict</span></label>
                  <label><input type="radio" name="settings-checking" checked={light} onChange={() => onLight(true)} /><span>Light</span></label>
                </fieldset>
                <small>{light
                  ? `Light: nothing is marked. Every answer parries the character's blow; a question still strikes. The character works out what you meant, you are shown it in ${languageName ?? 'the language you are learning'}, and the duel goes on. Each turn is quicker.`
                  : `Strict (the default): every conversation is a sword duel, three hearts each. Answer in ${languageName ?? 'the language you are learning'} to parry the character's blow: slips are forgiven, and you lose a heart only when your answer does not do what was asked. Ask the character a question to strike; three strikes win.`} It applies from your next answer.</small>
              </>
            )}
            {onBeginner && (
              <>
                <label className="setting-check" htmlFor="settings-beginner">
                  <input id="settings-beginner" type="checkbox" checked={beginner} onChange={(event) => onBeginner(event.target.checked)} disabled={light} />
                  <span>Beginner mode</span>
                </label>
                <small>{light ? 'Beginner mode belongs to strict checking. ' : ''}Answer in the language you are learning, in English or in a mixture. A mistake, or English, is corrected for you and costs one heart; you move on. Off: an answer must be right to count, and nothing is corrected.</small>
              </>
            )}
          </Group>
        )}
        {(onPanelOpacity || onTiltLook || onFollow || onWordReveal || onWaitMode) && (
          <Group title="Display and controls">
            {onFollow && (
              <>
                <fieldset className="setting-choice">
                  <legend>When a character replies</legend>
                  <label><input type="radio" name="settings-follow" checked={!follow} onChange={() => onFollow(false)} /><span>Stay where I am</span></label>
                  <label><input type="radio" name="settings-follow" checked={follow} onChange={() => onFollow(true)} /><span>Follow the reply</span></label>
                </fieldset>
                <small>{follow
                  ? 'Follow the reply: when the reply comes, the conversation moves to the box under your answer (what was understood, or its correction), with the character\'s new line below it.'
                  : 'Stay where I am: the conversation stays where you left it; scroll down to the new line yourself.'}</small>
              </>
            )}
            {onWordReveal && (
              <>
                <label className="setting-check"><input type="checkbox" checked={wordReveal} onChange={(event) => onWordReveal(event.target.checked)} /><span>Words one at a time, in both languages</span></label>
                <small>{wordReveal
                  ? 'A new line and its translation appear word by word, together, each sentence in its colour in both languages. Tap the line to see the rest at once.'
                  : 'A new line and its translation appear whole.'}</small>
              </>
            )}
            {onPanelOpacity && (
              <>
                <div className="setting-row"><label htmlFor="settings-opacity">Text panel opacity</label><output htmlFor="settings-opacity">{percent}%</output></div>
                <input id="settings-opacity" type="range" min={PANEL_OPACITY.min * 100} max={PANEL_OPACITY.max * 100} step={PANEL_OPACITY.step * 100}
                  value={percent} aria-valuetext={`${percent}%`} onChange={(event) => onPanelOpacity(Number(event.target.value) / 100)} />
                <small>Lower it to see more of the temple behind the text. It applies at once.</small>
              </>
            )}
            {onTiltLook && (
              <>
                <label className="setting-check" htmlFor="settings-tilt">
                  <input id="settings-tilt" type="checkbox" checked={tiltLook} onChange={changeTilt} />
                  <span>Tilt to look</span>
                </label>
                <small>Where the camera stops, on the road and in the dungeons, turning and tilting the phone looks round, as through a window: nearly all the way round, and straight up or down. The phone may ask for access to motion.</small>
                {tiltLook && TILT_ANSWERS[tiltAnswer] && <small role="status" className="setting-warning">{TILT_ANSWERS[tiltAnswer]}</small>}
              </>
            )}
            {/* Round 214: the breathing, on unless switched off. Round 227: one of the choices of "While you wait". Round 228: Word Pop, the default. */}
            {onWaitMode && (
              <>
                <label htmlFor="settings-wait">While you wait</label>
                <select id="settings-wait" value={waitMode} onChange={(event) => onWaitMode(event.target.value)}>
                  {WAIT_MODES.map((each) => <option key={each.id} value={each.id}>{each.label}</option>)}
                  <option value="none">Nothing</option>
                </select>
                <small>{waitMode === 'pop'
                  ? 'When you send an answer, the conversation is covered by a small game made of your Spellbook. A word drifts along the top; three translations rest at the bottom. Drag one and let it go with a flick: it slides and rebounds off the walls. The right one pops the word, a wrong one passes through it, and a pop off a wall is a bank shot. When the reply is ready, the game ends at your next pop. Nothing is played over the walk between conversations.'
                  : waitMode === 'slash'
                  ? 'When you send an answer in a duel, a word from your Spellbook hangs on a sign on the character\'s chest, in English or in the language, and three translations wait at the bottom. Tap the right one and your sword strikes; tap a wrong one and the character\'s blow gets through. Your first strike while you wait costs the character a heart, and your first wrong tap costs you one. When the reply is ready, the game ends at your next tap. Where there is no duel, Word Pop is played.'
                  : waitMode === 'throw'
                  ? 'When you send an answer in a duel, a word from your Spellbook hangs on a sign on the character\'s chest and you throw the answers at it, spun to curve. A hit costs the character one more heart. Where there is no duel, Word Pop is played.'
                  : waitMode === 'invaders'
                  ? 'When you send an answer, the conversation is covered by a small game: drag left and right to move a figure that fires without pause at invaders coming down in a stream. One that gets past you loses the game, and you wait for the reply as it is. When the reply is ready no more set out, and the panel comes back once the last are dealt with.'
                  : waitMode === 'none'
                    ? 'Nothing is played while you wait: the reply shows as soon as it is ready.'
                    : 'When you send an answer, the conversation fades and a slow breath takes its place: four seconds in, six out. Hold the panel while the light swells, let go where the ring glows, and press again where it glows next. There are at least three breaths, the reply waits for the last one to be out, and nothing is counted.'}</small>
              </>
            )}
          </Group>
        )}
        {onExportCopy && onImportCopy && (
          <Group title="Your save">
            <small>{savedAt ? `Kept on the server, and copied to this browser at ${new Date(savedAt).toLocaleString()}. If the server loses it, the copy is put back.` : 'Kept on the server. This browser takes a copy after each conversation and puts it back if the server loses it.'}</small>
            <div className="button-row">
              <button type="button" className="secondary-button" onClick={download}>Save to a file</button>
              <label className="secondary-button file-button">Load from a file<input type="file" accept="application/json,.json" onChange={upload} className="sr-only" /></label>
            </div>
            {copyNote && <small role="status">{copyNote}</small>}
            {onLinkDevice && <LinkDevice onLink={onLinkDevice} />}
            <SaveGuide store={saveStore} serverUrl={settings.serverUrl} />
          </Group>
        )}
        <Group title="Connection" open={!settings.serverUrl && !settings.token}>
          <label htmlFor="settings-server">Server URL</label>
          <input id="settings-server" type="url" inputMode="url" autoComplete="url" placeholder="https://parallang.onrender.com"
            value={serverUrl} onChange={(event) => setServerUrl(event.target.value)} />
          <small>Leave blank to use this page's own server (local development).</small>
          <label htmlFor="settings-token">Access token</label>
          <input id="settings-token" type="password" autoComplete="current-password" spellCheck="false"
            value={token} onChange={(event) => setToken(event.target.value)} />
          <small>The server's PARALLANG_TOKEN. It is kept in this browser only.</small>
          <div className="button-row">
            <button type="submit" className="primary-button">Save and connect</button>
          </div>
        </Group>
        {(onDev || variants) && (
          <Group title="Developer" open={dev}>
            {onDev && (
              <>
                <label className="setting-check" htmlFor="settings-dev">
                  <input id="settings-dev" type="checkbox" checked={dev} onChange={(event) => onDev(event.target.checked)} />
                  <span>Developer mode</span>
                </label>
                <small>Tools for trying the game out. They change your save.</small>
              </>
            )}
            {dev && onJump && (targets.length > 0 ? (
              <>
                <label htmlFor="settings-jump">Jump to</label>
                <select id="settings-jump" value={target || targets[0].value} onChange={(event) => setTarget(event.target.value)} disabled={jumping}>
                  {targets.map((each) => <option key={each.value} value={each.value}>{each.label}</option>)}
                </select>
                <small>Every unit before it counts as done, with full marks where it had none; you stay where you stand on the road. A gate that ends a stage (A1.1 to A1.2, A1.2 to A2.1 and so on) pulls the land down along your journey when its conversation is finished: the map shows it before you walk on, and then someone comes up out of the ground.</small>
                <label className="setting-check" htmlFor="settings-unpull">
                  <input id="settings-unpull" type="checkbox" checked={unpull} onChange={(event) => setUnpull(event.target.checked)} />
                  <span>Undo the pulls first</span>
                </label>
                <small>The land goes back to how it was before any pull, so one can be watched again.</small>
                <div className="button-row">
                  <button type="button" className="secondary-button" onClick={jump} disabled={jumping}>{jumping ? 'Jumping…' : 'Jump'}</button>
                </div>
                {jumpNote && <small role="status">{jumpNote}</small>}
              </>
            ) : <small>Open the road once (Set out), and the curriculum's units are listed here.</small>)}
            {/* 2026-12-06 (the owner): the minigames' old look, kept as a switch of developer mode. */}
            {dev && onClassicGames && (
              <>
                <label className="setting-check" htmlFor="settings-classic-games">
                  <input id="settings-classic-games" type="checkbox" checked={classicGames} onChange={(event) => onClassicGames(event.target.checked)} />
                  <span>Old minigame look</span>
                </label>
                <small>{classicGames
                  ? 'The word to answer hangs on a placard on the character\'s chest, and the placard is the target of a thrown word. Word Slash\'s answers are cream boxes.'
                  : 'The word to answer is in a grey box over the character\'s head, and the character itself is the target of a thrown word. Word Slash\'s answers are shields.'}</small>
              </>
            )}
            {dev && onSpacing && (
              <>
                <label htmlFor="settings-spacing">Spacing of the road's sites</label>
                <select id="settings-spacing" value={String(spacing)} onChange={(event) => respace(Number(event.target.value))} disabled={jumping}>
                  {SPACINGS.map((value) => <option key={value} value={String(value)}>{`${value}× (${Math.round(88 * value)} m)`}</option>)}
                </select>
                <small>The graph the road is walked on, wider: longer walks, and room for the world trees under it. Villages and towns keep their streets. Your save moves over: every site it names becomes the nearest site of the new graph, and the pulls are drawn again there.</small>
                {spacingNote && <small role="status">{spacingNote}</small>}
              </>
            )}
            {dev && (
              <>
                <label htmlFor="settings-spread">Spread of the Hollow</label>
                <select id="settings-spread" value={String(spread)} onChange={(event) => respread(Number(event.target.value))} disabled={jumping}>
                  {HOLLOW_SPREADS.map((value) => <option key={value} value={String(value)}>{`${value}×`}</option>)}
                </select>
                <small>{under
                  ? 'The road\'s sites are laid out this far apart, and under the world each tree stands below its site.'
                  : 'Under the world the trees stand at the map\'s sites, this much further apart; the road above is unchanged. Kept in this browser, and read the next time the Hollow is built.'}</small>
                <label className="setting-check" htmlFor="settings-under">
                  <input id="settings-under" type="checkbox" checked={under} onChange={(event) => putUnder(event.target.checked)} disabled={jumping} />
                  <span>Trees under the sites</span>
                </label>
                <small>The spread moves onto the road: its sites are laid out again at the spread's spacing (each wider cell's best point is chosen anew), and the Hollow's trees stand exactly below them. Off, the road goes back to 1× (88 m). Your save moves over either way.</small>
              </>
            )}
            {/* The owner (2026-12-05): the switches between the default design and a kept alternative, out of the
                player's way. They apply whether or not developer mode is on. */}
            {onMinimalist && (
              <>
                <label className="setting-check" htmlFor="settings-minimalist">
                  <input id="settings-minimalist" type="checkbox" checked={minimalist} onChange={(event) => onMinimalist(event.target.checked)} />
                  <span>Minimalist</span>
                </label>
                <small>{minimalist
                  ? 'Only the dialogue: no narrator. Each character\'s lines are read in a hosted voice of their own, a woman\'s or a man\'s as the character is.'
                  : 'A narrator tells the scene around each conversation and on the way, and reads it aloud.'}</small>
              </>
            )}
            {onAbsurdist && (
              <>
                <label className="setting-check" htmlFor="settings-absurdist">
                  <input id="settings-absurdist" type="checkbox" checked={absurdist} onChange={(event) => onAbsurdist(event.target.checked)} />
                  <span>Absurdist</span>
                </label>
                <small>{absurdist
                  ? 'The characters talk with dry, absurd wit, and what they say does not always make sense.'
                  : 'The characters talk as real people do, about their work, their place and their day.'} It applies from the character's next line.</small>
              </>
            )}
            {onStreamlined && (
              <>
                <label className="setting-check" htmlFor="settings-streamlined">
                  <input id="settings-streamlined" type="checkbox" checked={streamlined} onChange={(event) => onStreamlined(event.target.checked)} />
                  <span>Streamlined</span>
                </label>
                <small>{streamlined
                  ? 'On the road, each unit (Hello and goodbye, Where you are from, ...) is one conversation. Finish it and the unit is done; the next conversation is the next unit. After every three units, their gate: three conversations in an old place, one for each. No reviews or repeats.'
                  : 'On the road, each unit is three lessons, with reviews, a lesson again when one went badly, and a gate to pass before the next unit.'}</small>
              </>
            )}
            {/* Round 205: a fault the owner liked, kept behind a switch. */}
            {onGlitch && (
              <>
                <label className="setting-check" htmlFor="settings-glitch">
                  <input id="settings-glitch" type="checkbox" checked={glitch} onChange={(event) => onGlitch(event.target.checked)} />
                  <span>Glitch</span>
                </label>
                <small>In Ta Prohm, The Kiln and on Micromort Mountain the wind is allowed to pull the trees' leaves into long shards, more the harder it blows. It began as a fault. It applies at once.</small>
              </>
            )}
            {/* The owner (2026-12-05): the road's characters, cloaked or dressed. */}
            {onCloaks && (
              <>
                <label className="setting-check" htmlFor="settings-cloaks">
                  <input id="settings-cloaks" type="checkbox" checked={cloaks} onChange={(event) => onCloaks(event.target.checked)} />
                  <span>Cloaked characters</span>
                </label>
                <small>{cloaks
                  ? 'The characters on the road are cloaked figures with pointed hats, each in its own colour.'
                  : 'The characters on the road are mannequins, each in its own skin tone, clothes and hat. Tick this for the cloaked figures instead.'}</small>
              </>
            )}
          </Group>
        )}
        <Group title="This build" open={outdated}>
          <p className="build-line">
            {outdated && <strong role="status">A newer build is on the site ({newest}). </strong>}
            {describeViewport(site.viewport(), site.build)}
          </p>
          <div className="button-row">
            <button type="button" className={outdated ? 'primary-button' : 'secondary-button'} onClick={() => site.reload()}>Reload the page</button>
          </div>
        </Group>
        <div className="button-row">
          <button type="button" className="secondary-button" onClick={onClose}>Close</button>
        </div>
      </form>
    </div>
  );
}
