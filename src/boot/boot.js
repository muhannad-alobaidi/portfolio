/*
  The loading screen, written straight into index.html (see vite.config.js) so
  that it is there with the first paint, before any other script.

  Bots fly in and build the <MA/> mark, as many as has been loaded. They live in
  a worker: unpacking models and compiling shaders holds up the page's own thread
  for a fifth of a second at a time, and nothing of that shows here. The mark
  is the very shape, size and place in which the real swarm waits underneath
  (NanoSwarm), so the screen can simply fade off it. src/utils/boot.js does that.

  A plain script: no imports, and fly() has to make sense on its own.
*/
/* global PACKS */
(() => {
  /* the flight, in a worker or, where there is none for a canvas, on the page */
  function fly(tell) {
    const surface = (w, h) =>
      typeof OffscreenCanvas === 'undefined'
        ? Object.assign(document.createElement('canvas'), {
            width: w,
            height: h,
          })
        : new OffscreenCanvas(w, h);
    let view; // { w, h, dpr, bots, calm }
    let canvas;
    let g;
    let built; // what stands already, so that only the flying ones are drawn
    let ink;
    let dots = []; // [x, y, turn, own]
    let size = 3;
    let next = 0;
    let flying = [];
    let shown = 0;
    let goal = 0.05;
    let rush = false; // everything is here: no more reason to take our time
    let told = false;
    let last = 0;
    let looping = false;
    const CYAN = 'rgb(90,243,255)';

    /* The same letters on the same grid as textForm() in nano/forms.js */
    const layout = () => {
      const W = 1230;
      const H = 615;
      const c = surface(W, H).getContext('2d', { willReadFrequently: true });
      c.fillStyle = '#fff';
      c.textBaseline = 'middle';
      c.font = '900 276px Arial, Helvetica, sans-serif';
      c.fillText('<MA/>', (W - c.measureText('<MA/>').width) / 2, H / 2);
      const img = c.getImageData(0, 0, W, H).data;
      const { w, h, dpr } = view;
      const fit = Math.min(1, (((7 * w) / h) * 0.94) / 8.2);
      const k = ((8.2 / W) * fit * h) / 7;
      const grid = step => {
        const out = [];
        for (let y = step / 2; y < H; y += step)
          for (let x = step / 2; x < W; x += step)
            if (img[((y | 0) * W + (x | 0)) * 4 + 3] > 128) out.push([x, y]);
        return out;
      };
      let step = 4;
      let all = grid(step);
      while (all.length > view.bots) all = grid((step += 0.25));
      let left = W;
      let right = 0;
      for (const [x] of all) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      size = step * k * 0.96;
      // left to right, but not by the ruler
      dots = all
        .map(([x, y]) => [
          w / 2 + (x - W / 2) * k,
          h / 2 + (y - H / 2) * k,
          (0.8 * (x - left)) / (right - left) + 0.2 * Math.random(),
          Math.random(),
        ])
        .sort((a, b) => a[2] - b[2]);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      built = surface(canvas.width, canvas.height);
      ink = built.getContext('2d');
      ink.scale(dpr, dpr);
      ink.fillStyle = CYAN;
      // where they are going to be
      ink.globalAlpha = 0.09;
      for (const [x, y] of dots)
        ink.fillRect(x - size / 2, y - size / 2, size, size * 0.82);
      ink.globalAlpha = 1;
      // whoever is on the way, or was here before the window changed, is there
      flying = [];
      while (next < dots.length && dots[next][2] < shown) land(dots[next++]);
    };
    const land = ([x, y]) => {
      ink.fillRect(x - size / 2, y - size / 2, size, size * 0.88);
      if (size * view.dpr < 4) return; // too small for a face
      ink.globalAlpha = 0.45;
      ink.fillStyle = '#04222c';
      ink.fillRect(x - size * 0.3, y - size * 0.24, size * 0.6, size * 0.34);
      ink.globalAlpha = 1;
      ink.fillStyle = CYAN;
    };

    const frame = now => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!rush && goal < 0.96) goal += dt * 0.008; // never quite still
      shown = Math.min(
        goal,
        shown + Math.min(rush ? 1.6 : 0.8, (goal - shown) * 3 + 0.05) * dt
      );
      while (next < dots.length && dots[next][2] <= shown)
        flying.push([
          dots[next++],
          now + Math.random() * 120,
          (rush ? 520 : 850) + Math.random() * (rush ? 300 : 450),
        ]);

      const { w, h, dpr, calm } = view;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      flying = flying.filter(f => {
        if (now < f[1] + f[2]) return true;
        land(f[0]);
        return false;
      });
      g.drawImage(built, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = CYAN;
      for (const [[x, y, turn, own], since, lasts] of flying) {
        const t = Math.max(0, (now - since) / lasts);
        const away = calm ? 0 : (1 - t) ** 3;
        // neighbours share a way in, and the way in wanders round the mark
        const from = turn * 9 + own * 0.6 + 2.6;
        const bend =
          Math.sin(t * Math.PI) * (1 - t) * h * 0.16 * (own < 0.5 ? 1 : 0.4);
        const px =
          x + Math.cos(from) * w * 0.42 * away - Math.sin(from) * bend * !calm;
        const py =
          y + Math.sin(from) * h * 0.55 * away + Math.cos(from) * bend * !calm;
        // out of the distance: small and dim at first
        const s = size * (0.45 + 0.55 * (1 - away));
        g.globalAlpha = Math.min(1, t * 2.5) * (0.35 + 0.65 * t);
        g.fillRect(px - s / 2, py - s / 2, s, s * 0.82);
      }
      // the role comes up in this very spot afterwards
      g.globalAlpha = 0.6;
      g.font = '11px ui-monospace, Menlo, Consolas, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${Math.round(shown * 100)}%`, w / 2, h * 0.78 + 10);
      g.globalAlpha = 1;

      // the last few land while the screen is already fading
      if (!told && next >= dots.length && flying.length < dots.length * 0.04) {
        told = true;
        tell('built');
      }
      looping = next < dots.length || flying.length > 0;
      if (looping) requestAnimationFrame(frame);
    };
    const wake = () => {
      if (looping) return;
      looping = true;
      last = performance.now();
      requestAnimationFrame(frame);
    };
    return m => {
      if (m.canvas) {
        canvas = m.canvas;
        g = canvas.getContext('2d');
      }
      if (m.view) {
        view = m.view;
        layout();
        wake();
      }
      if (m.goal) goal = Math.max(goal, m.goal);
      if (m.rush) rush = !!(goal = 1);
    };
  }

  const el = document.getElementById('boot');
  const canvas = el.querySelector('canvas');
  const is = q => matchMedia(q).matches;
  const view = () => ({
    w: el.clientWidth,
    h: el.clientHeight,
    dpr: Math.min(2, devicePixelRatio || 1),
    // as many as the swarm has (perfTier in utils/device.js)
    bots:
      innerWidth <= 820 ||
      is('(pointer: coarse)') ||
      is('(prefers-reduced-motion: reduce)')
        ? 6000
        : 24000,
    calm: is('(prefers-reduced-motion: reduce)'),
  });

  let send;
  let worker;
  let done;
  const built = new Promise(resolve => (done = resolve));
  try {
    const off = canvas.transferControlToOffscreen();
    worker = new Worker(
      URL.createObjectURL(
        new Blob(
          [`const take=(${fly})(m=>postMessage(m));onmessage=e=>take(e.data)`],
          { type: 'text/javascript' }
        )
      )
    );
    worker.onmessage = done;
    worker.onerror = done; // no picture is no reason to stay out
    worker.postMessage({ canvas: off, view: view() }, [off]);
    send = m => worker.postMessage(m);
  } catch {
    // not transferred, or this would have been the end of it
    const fresh = canvas.cloneNode();
    canvas.replaceWith(fresh);
    send = fly(done);
    send({ canvas: fresh, view: view() });
  }
  const resize = () => send({ view: view() });
  addEventListener('resize', resize);

  /* First the code, for the name needs nothing else: so far the bots go by that. */
  const code = new Set(
    [
      ...document.querySelectorAll(
        'link[rel=modulepreload], script[type=module], link[rel=stylesheet]:not([media=print])'
      ),
    ].map(e => e.href || e.src)
  );
  const came = () =>
    performance.getEntriesByType('resource').filter(e => code.has(e.name));
  const watch = new PerformanceObserver(
    () =>
      code.size && send({ goal: 0.05 + (0.7 * came().length) / code.size })
  );
  watch.observe({ type: 'resource' });

  /* Then what the workstation is made of, once load() is called. PACKS comes
     from vite.config.js: what a loader will ask for, the gzipped file that has
     it (or itself, when developing) and its size. null means that the loader
     has to get it the ordinary way. */
  const files = {};
  const total = PACKS.reduce((n, p) => n + p[2], 0);
  let got = 0;
  let load;
  const asked = new Promise(resolve => (load = resolve));
  const fetchPack = async ([url, pack]) => {
    await asked;
    const packed = pack !== url;
    const unzip = packed && new DecompressionStream('gzip');
    const r = await fetch(pack, { priority: 'low' });
    if (!r.ok) throw r;
    const count = new TransformStream({
      transform(chunk, out) {
        got += chunk.length;
        if (total) send({ goal: 0.75 + 0.2 * Math.min(1, got / total) });
        out.enqueue(chunk);
      },
    });
    let body = r.body.pipeThrough(count);
    if (packed) body = body.pipeThrough(unzip);
    const file = new Response(body);
    return url.endsWith('.js') ? file.text() : file.arrayBuffer();
  };
  for (const pack of PACKS) files[pack[0]] = fetchPack(pack).catch(() => null);

  /* how many ms the rest will take, at the speed the code came in */
  const left = () => {
    const all = came();
    const bytes = all.reduce((n, e) => n + e.encodedBodySize, 0);
    if (!bytes) return 0;
    const since = Math.min(...all.map(e => e.startTime));
    const until = Math.max(...all.map(e => e.responseEnd));
    return ((total - got) * (until - since)) / bytes;
  };

  window.__boot = {
    el,
    files,
    built,
    load,
    left,
    share: () => (total ? got / total : 0),
    ready: () => send({ rush: true }),
    end() {
      watch.disconnect();
      removeEventListener('resize', resize);
      worker?.terminate();
      el.remove();
    },
  };
})();
