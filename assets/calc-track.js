/* Usage counts for the owner portal (Analytics), shared by the handbrake and wheel fitment calculators.
   Anonymous: no names, IPs or cookies. Your own visits are skipped once you've signed in to /admin.
   Only choices the visitor changed are sent, and only after they stop changing things. */
const URL_ = 'https://fwikgcxmdibizkconcok.supabase.co/rest/v1/site_events', KEY = 'sb_publishable_6SQxrwoYjR0RLzQ6x_KpRw_8TScfGpU';
let owner = false; try { owner = localStorage.getItem('hia_owner') === '1'; } catch (e) {}
const ON = !owner && (/(^|\.)hititautosport\.com$/.test(location.hostname) && !navigator.webdriver || /[?&]bclogtest\b/.test(location.search));
function sid() {
  let id = null; try { id = sessionStorage.getItem('hia_sid'); } catch (e) {}
  if (!id) { id = ((window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 36); try { sessionStorage.setItem('hia_sid', id); } catch (e) {} }
  return id;
}
// picks() returns the choices worth counting, like { rear: 's550r' }
export function tracker(tool, picks) {
  if (!ON) return { changed() {}, event() {} };
  const id = sid(), sent = new Set(); let last = {}, timer = 0;
  try { last = picks(); } catch (e) {}
  const post = rows => { if (rows.length) fetch(URL_, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(rows.map(r => ({ session_id: id, tool, event: r[0], detail: r[1] || null }))) }).catch(() => {}); };
  const once = l => l.filter(r => { const k = r.join('|'); return !sent.has(k) && sent.add(k); });
  function settle() {
    if (!timer) return; clearTimeout(timer); timer = 0;
    try { const now = picks(), rows = []; for (const k in now) if (now[k] !== last[k]) rows.push(['pick', (k + ':' + now[k]).slice(0, 20)]); last = now; post(once(rows)); } catch (e) {}
  }
  addEventListener('pagehide', settle); document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });
  return {
    changed() { try { post(once([['used']])); clearTimeout(timer); timer = setTimeout(settle, 4000); } catch (e) {} },
    event(name) { try { post([[name]]); } catch (e) {} }
  };
}
