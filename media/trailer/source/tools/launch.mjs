// Opens the page in a browser with no window. Set CHROME to use your own copy of Chrome instead of Playwright's.
import { chromium } from 'playwright';
const soft = process.env.GPU ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
export async function open(w = 1920, h = 1080, extra = []) {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...soft, ...extra] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  p.on('console', (m) => console.log('[page]', m.text())); p.on('pageerror', (e) => console.log('[err]', e.message));
  return { b, p };
}
