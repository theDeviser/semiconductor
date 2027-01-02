/** First thing to run: small, so that something shows at once and an old browser gets a kind answer. */
const splash = document.getElementById('splash')!, line = splash.querySelector('p')!;
const sorry = (text: string) => { splash.classList.add('sorry'); line.textContent = text; };

/** Asked only when something went wrong: waking the graphics card takes a moment, and the stage does it anyway. */
function canDraw(): boolean { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }

if (!('AudioContext' in window) || !('noModule' in HTMLScriptElement.prototype)) sorry('This browser is a little too old for the orchestra. The newest Chrome, Edge, Safari or Firefox will do.');
else {
  const slow = setTimeout(() => { line.textContent = 'The players are still on their way. If nothing happens in a minute, load the page again.'; }, 12000);
  import('./main').then(({ ready }) => ready).then(() => { clearTimeout(slow); splash.classList.add('gone'); setTimeout(() => splash.remove(), 900); }).catch((e) => { clearTimeout(slow); console.error(e); sorry(!canDraw() ? 'This browser can’t draw the hall. Turn on hardware acceleration in its settings, or try another browser.' : 'Something didn’t arrive. Check your connection, then load the page again.'); });
}
export {};
