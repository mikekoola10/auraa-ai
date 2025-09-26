const DEFAULT_TIMEOUT_MS = 8000;

export async function postEvent({ apiUrl, apiKey, body }) {
  const url = new URL('/events', apiUrl).toString();
  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` };

  let attempt = 0;
  while (attempt < 5) {
    attempt++;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), DEFAULT_TIMEOUT_MS);
    try {
      const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal });
      clearTimeout(timer);
      if (res.status >= 200 && res.status < 300) return { ok: true };
      if ([429,500,502,503,504].includes(res.status)) {
        await new Promise(r => setTimeout(r, Math.min(32000, 1000 * 2 ** attempt) + Math.floor(Math.random()*250)));
        continue;
      }
      return { ok: false, status: res.status, text: await res.text() };
    } catch {
      await new Promise(r => setTimeout(r, Math.min(32000, 1000 * 2 ** attempt)));
    }
  }
  return { ok: false, error: 'Base44 postEvent retries exhausted' };
}