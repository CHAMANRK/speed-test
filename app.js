const $ = id => document.getElementById(id);
const KEY = 'speedHistory';
let ctrl = null;

const fmt = bps => (bps / MB).toFixed(2) + ' MB/s';
const bits = bps => (bps * 8 / MB).toFixed(1) + ' Mbps';

$('limit').oninput = () => {
  const v = Number($('limit').value);
  $('limitHint').textContent = v > 0 ? 'Max ' + v + ' MB/s (= ' + (v * 8) + ' Mbps)' : 'Limit off';
};

function draw(points) {
  const c = $('graph');
  c.width = c.clientWidth;
  const g = c.getContext('2d'), max = Math.max(...points, 1);
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = '#4fd69c';
  g.lineWidth = 2;
  g.beginPath();
  points.forEach((p, i) => {
    const x = i / Math.max(points.length - 1, 1) * c.width;
    const y = c.height - p / max * (c.height - 18) - 2;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  });
  g.stroke();
  g.fillStyle = '#98a2ae';
  g.fillText((max / MB).toFixed(2) + ' MB/s', 4, 10);
}

async function run(total, parallel, rate, signal) {
  let bytes = 0, first = 0, last = 0, peak = 0;
  const marks = [], points = [];
  const tick = () => {
    const now = performance.now();
    marks.push([now, bytes]);
    while (marks.length > 2 && now - marks[0][0] > 1000) marks.shift();
    const span = now - marks[0][0];
    const speed = span > 0 ? (bytes - marks[0][1]) / span * 1000 : 0;
    const secs = first ? (now - first) / 1000 : 0;
    if (secs > 1) peak = Math.max(peak, speed);
    points.push(speed);
    $('now').textContent = (speed / MB).toFixed(2);
    $('nowbit').textContent = bits(speed);
    $('avg').textContent = secs > 0 ? fmt(bytes / secs) : '-';
    $('peak').textContent = peak ? fmt(peak) : '-';
    $('data').textContent = (bytes / MB).toFixed(1) + ' MB';
    $('time').textContent = secs.toFixed(0) + ' s';
    $('bar').value = bytes / total;
    draw(points);
  };
  const timer = setInterval(tick, 250);
  try {
    await download({ total, parallel, rate, signal, onBytes: n => {
      last = performance.now();
      if (!first) first = last;
      bytes += n;
    } });
  } finally {
    clearInterval(timer);
    tick();
  }
  const secs = (last - first) / 1000;
  const avg = secs > 0 ? bytes / secs : 0;
  if (avg) $('avg').textContent = fmt(avg);
  return { avg, peak: Math.max(peak, avg), bytes };
}

function readHistory() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}

function showHistory(list) {
  $('history').replaceChildren(...list.map(t => {
    const li = document.createElement('li');
    li.textContent = t;
    return li;
  }));
}

function save(line) {
  const list = [new Date().toLocaleString('en-IN') + ' - ' + line, ...readHistory()].slice(0, 10);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
  showHistory(list);
}

$('start').onclick = async () => {
  if (ctrl) { ctrl.abort(); return; }
  ctrl = new AbortController();
  const signal = ctrl.signal;
  const total = Number($('size').value) * MB;
  const rate = Math.max(0, Number($('limit').value) || 0) * MB;
  const mode = $('mode').value;
  $('start').textContent = 'Stop';
  $('start').classList.add('stop');
  $('result').textContent = 'Test chal raha hai, screen on rakho...';
  let lock;
  try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    let text;
    if (mode === 'cmp') {
      $('result').textContent = 'Step 1/2: 1 download';
      const a = await run(total / 2, 1, rate, signal);
      if (signal.aborted) return;
      $('result').textContent = 'Step 2/2: 6 parallel';
      const b = await run(total / 2, 6, rate, signal);
      if (signal.aborted) return;
      text = '1 download: ' + fmt(a.avg) + '\n6 parallel: ' + fmt(b.avg) + '\n' +
        (rate ? 'Limit on thi, isliye compare se kuch pata nahi chalega.'
          : b.avg > a.avg * 1.5 ? '6 parallel kaafi tez: single download kisi wajah se ruk raha hai (limit, ping ya packet loss).'
          : 'Dono lagbhag barabar ya 6 me khaas fayda nahi.');
      save('1: ' + fmt(a.avg) + ', 6: ' + fmt(b.avg) + (rate ? ' (limit)' : ''));
    } else {
      const r = await run(total, Number(mode), rate, signal);
      if (signal.aborted) return;
      text = 'Average: ' + fmt(r.avg) + ' (' + bits(r.avg) + ')\n' +
        (rate ? 'Limit ' + fmt(rate) + ' lagi thi.'
          : 'Agar koi site isse bahut slow hai, to shayad dikkat us site ya uske route me hai. Ye bhi slow hai to data/network check karo.');
      save(fmt(r.avg) + ', ' + mode + ' download' + (rate ? ' (limit)' : ''));
    }
    $('result').textContent = text;
  } catch (e) {
    $('result').textContent = 'Test fail: ' + e.message + '\nNet check karo ya thodi der baad try karo.';
  } finally {
    if (signal.aborted) $('result').textContent = 'Test roka gaya.';
    $('now').textContent = '0.00';
    $('nowbit').textContent = '0 Mbps';
    lock?.release().catch(() => {});
    ctrl = null;
    $('start').textContent = 'Start';
    $('start').classList.remove('stop');
  }
};

showHistory(readHistory());
