/** First thing to run: small, so that something shows at once and an old browser gets a kind answer. */
const splash = document.getElementById('splash')!, line = splash.querySelector('p')!;
const sorry = (text: string) => { splash.classList.add('sorry'); line.textContent = text; };

function canDraw(): boolean { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }

if (!('AudioContext' in window) || !('noModule' in HTMLScriptElement.prototype)) sorry('This browser is a little too old for the orchestra. The newest Chrome, Edge, Safari or Firefox will do.');
else if (!canDraw()) sorry('This browser can’t draw the hall. Turn on hardware acceleration in its settings, or try another browser.');
else import('./main').then(({ ready }) => ready).then(() => { splash.classList.add('gone'); setTimeout(() => splash.remove(), 900); }).catch((e) => { console.error(e); sorry('Something didn’t arrive. Check your connection, then load the page again.'); });
export {};
