// Download engine. MB = 1,000,000 bytes.
const MB = 1e6;
const CHUNK = 25 * MB;
const URL_BASE = 'https://speed.cloudflare.com/__down?bytes=';

const sleep = (ms, signal) => new Promise(res => {
  const t = setTimeout(res, ms);
  signal.addEventListener('abort', () => { clearTimeout(t); res(); }, { once: true });
});

// Saare parallel downloads ek hi limiter share karte hain. rate = bytes/sec, 0 = off.
function makeLimiter(rate) {
  let next = 0;
  return async (bytes, signal) => {
    if (!rate) return;
    const now = performance.now();
    next = Math.max(next, now - 100) + bytes / rate * 1000;
    if (next > now) await sleep(next - now, signal);
  };
}

async function download({ total, parallel, rate, signal, onBytes }) {
  const throttle = makeLimiter(rate);
  const inner = new AbortController();
  const stop = () => inner.abort();
  signal.addEventListener('abort', stop, { once: true });
  let left = total, failure = null;

  async function worker() {
    let fails = 0;
    while (left > 0 && !inner.signal.aborted) {
      const want = Math.min(CHUNK, left);
      left -= want;
      let got = 0, stall;
      const req = new AbortController();
      const cancel = () => req.abort();
      inner.signal.addEventListener('abort', cancel, { once: true });
      const watch = () => { stall = setTimeout(cancel, 20000); };
      try {
        watch();
        const res = await fetch(URL_BASE + want + '&r=' + Math.random(), { cache: 'no-store', signal: req.signal });
        if (!res.ok) throw new Error('Server error ' + res.status);
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          clearTimeout(stall);
          if (done) break;
          got += value.byteLength;
          onBytes(value.byteLength);
          await throttle(value.byteLength, inner.signal);
          if (inner.signal.aborted) break;
          watch();
        }
        if (!got) throw new Error('Khaali response');
        fails = 0;
      } catch (e) {
        if (!inner.signal.aborted && ++fails >= 3) { failure = e; inner.abort(); }
        else await sleep(1000, inner.signal);
      } finally {
        clearTimeout(stall);
        inner.signal.removeEventListener('abort', cancel);
        left += Math.max(0, want - got);
      }
    }
  }

  await Promise.all(Array.from({ length: parallel }, worker));
  signal.removeEventListener('abort', stop);
  if (failure) throw failure;
}

if (typeof module !== 'undefined') module.exports = { download, MB };
