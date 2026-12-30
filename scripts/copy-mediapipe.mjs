// Serves MediaPipe's engine from our own site, so no camera data or request leaves it.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../node_modules/@mediapipe/tasks-vision/wasm', import.meta.url));
const to = fileURLToPath(new URL('../public/mediapipe', import.meta.url));
mkdirSync(to, { recursive: true });
for (const f of readdirSync(from)) if (f.startsWith('vision_wasm_internal')) cpSync(`${from}/${f}`, `${to}/${f}`);
