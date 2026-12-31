import './page';
import { answer, decide } from '../count';

const said = (id: string, text: string) => { const e = document.getElementById(id); if (e) e.textContent = text; };
document.getElementById('forget')?.addEventListener('click', () => {
  // a no to being counted has to survive this, or forgetting would undo it
  const no = answer() === 'no';
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('semiconductor.')) localStorage.removeItem(k); if (no) decide(false); said('forgot', 'Done. We’ve never met.'); } catch { said('forgot', 'There was nothing to forget.'); }
});
const b = document.getElementById('count');
function paint(): void { if (!b) return; const no = answer() === 'no'; b.textContent = no ? 'You may count me' : 'Don’t count me'; said('counted', no ? 'You aren’t counted.' : answer() === 'yes' ? 'You said yes.' : ''); }
b?.addEventListener('click', () => { if (answer() === 'no') { decide(true); } else decide(false); paint(); });
paint();
