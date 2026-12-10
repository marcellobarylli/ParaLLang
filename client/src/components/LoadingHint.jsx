import { useState } from 'react';
import { nextHint } from '../hints.js';

/** 2026-12-10 (the owner): one hint (hints.js) under a loading screen's line, drawn when the screen comes up. */
export default function LoadingHint() {
  const [hint] = useState(() => nextHint());
  return <p className="loading-hint"><strong>Hint:</strong> {hint}</p>;
}
