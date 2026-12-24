(() => {
  'use strict';

  const canvas = document.querySelector('#scene');

  const ctx = canvas.getContext('2d', {
    alpha: false
  });

  if (!ctx) {
    return;
  }

  const TAU = Math.PI * 2;

  const palettes = {
    emerald: {
      body: ['#1b806e', '#48bc91', '#a8f3bf'],
      light: ['#ffd17f', '#fff1c4', '#e6a759'],
      tint: '22,105,83',
      star: '#ffe1a0'
    },
    frost: {
      body: ['#206c9e', '#58bdeb', '#bfeaff'],
      light: ['#c9eeff', '#ffffff', '#92d8ff'],
      tint: '27,91,144',
      star: '#d9f7ff'
    },
    ruby: {
      body: ['#793c59', '#c06177', '#efa6a2'],
      light: ['#f5ba88', '#ffe5bc', '#ef9698'],
      tint: '132,45,77',
      star: '#ffe4b2'
    }
  };

  let theme = 'emerald';
  let palette = palettes[theme];
  let w = 0;
  let h = 0;
  let dpr = 1;
  let angle = 0.16;
  let targetAngle = angle;
  let zoom = 1;
  let targetZoom = 1;
  let pitch = 0.08;
  let targetPitch = 0.08;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = 0;
  let last = 0;
  let dirty = true;
  let drag = null;

  const rand = (() => {
    let seed = 21926;

    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  })();

  const particles = [];
  const snow = [];
  const stars = [];
  const ribbons = [];
  const ornaments = [];

  const H = 3.56;

  for (let i = 0; i < 10500; i++) {
    const u = Math.pow(rand(), 0.72);
    const y = u * H;
    const a = rand() * TAU;

    const branch = Math.pow(
      (Math.sin(a * 7 + y * 9) + 1) / 2,
      3
    );

    const tier = 0.81 + 0.19 * Math.cos(y * 13.8);
    const max = (1 - u) * 1.48 * tier * (0.84 + 0.16 * branch) + 0.02;
    const rad = max * (0.72 + 0.28 * Math.pow(rand(), 0.38));
    const sub = (rand() - 0.5) * 0.11 * (1 - u);

    particles.push({
      x: Math.cos(a) * rad,
      z: Math.sin(a) * rad,
      y: y + sub,
      r: 0.43 + rand() * 1.25,
      c: Math.floor(rand() * 3),
      gain: 0.24 + rand() * 0.58,
      phase: rand() * TAU,
      light: rand() < 0.055
    });
  }

  for (let i = 0; i < 5300; i++) {
    const p = i / 5299;
    const y = p * H;
    const a = p * TAU * 7.6;
    const rad = (1 - p) * 1.49 + 0.035;

    ribbons.push({
      x: Math.cos(a) * rad,
      z: Math.sin(a) * rad,
      y: y + 0.025 * Math.sin(a * 2),
      r: 0.48 + rand() * 0.95,
      phase: rand() * TAU,
      c: i % 3,
      gain: 0.45 + rand() * 0.47,
      light: true
    });
  }

  for (let i = 0; i < 110; i++) {
    const u = 0.08 + rand() * 0.88;
    const y = u * H;
    const a = rand() * TAU;

    const rad =
      (1 - u) * 1.46 *
      (0.84 + 0.16 * Math.cos(y * 13.8)) +
      0.035;

    ornaments.push({
      x: Math.cos(a) * rad,
      z: Math.sin(a) * rad,
      y,
      r: 2.7 + rand() * 4.1,
      c: i % 3,
      phase: rand() * TAU
    });
  }

  for (let i = 0; i < 200; i++) {
    snow.push({
      x: rand(),
      y: rand(),
      r: 0.45 + Math.pow(rand(), 2) * 3.1,
      s: 0.006 + rand() * 0.036,
      phase: rand() * TAU,
      depth: rand()
    });
  }

  for (let i = 0; i < 240; i++) {
    stars.push({
      x: rand(),
      y: rand() * 0.81,
      r: 0.25 + rand() * 0.95,
      a: 0.10 + rand() * 0.51,
      phase: rand() * TAU
    });
  }

  const sprites = new Map();

  function sprite(color) {
    if (sprites.has(color)) {
      return sprites.get(color);
    }

    const c = document.createElement('canvas');

    c.width = 64;
    c.height = 64;

    const g = c.getContext('2d');

    const grad = g.createRadialGradient(
      32, 32, 0,
      32, 32, 32
    );

    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.14, color);
    grad.addColorStop(0.32, color + '99');
    grad.addColorStop(0.65, color + '20');
    grad.addColorStop(1, color + '00');

    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);

    sprites.set(color, c);

    return c;
  }

  function dot(g, x, y, r, color, a, glow = false) {
    g.globalAlpha = a;

    if (glow) {
      g.drawImage(
        sprite(color),
        x - r * 3,
        y - r * 3,
        r * 6,
        r * 6
      );
    } else {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
  }

  function layout(W, Hh, exporting = false) {
    const mobile = !exporting && W <= 650;

    return {
      cx: mobile ? W * 0.5 : W * 0.717,
      base: mobile ? Hh * 0.775 : Hh * 0.82,
      scale: mobile
        ? Math.min(W * 0.289, Hh * 0.105)
        : Math.min(Hh * 0.185, W * 0.138),
      mobile
    };
  }

  function render(g, W, HH, time, exporting = false) {
    const L = layout(W, HH, exporting);
    const cx = L.cx;
    const base = L.base;
    const scale = L.scale * (exporting ? 1 : zoom);

    g.globalAlpha = 1;

    const bg = g.createLinearGradient(0, 0, W, HH);

    bg.addColorStop(0, '#070d17');
    bg.addColorStop(0.55, '#091625');
    bg.addColorStop(1, '#040a13');

    g.fillStyle = bg;
    g.fillRect(0, 0, W, HH);

    const aura = g.createRadialGradient(
      cx,
      base - scale * 1.6,
      0,
      cx,
      base - scale * 1.6,
      scale * 3.0
    );

    aura.addColorStop(0, 'rgba(' + palette.tint + ',0.35)');
    aura.addColorStop(0.45, 'rgba(' + palette.tint + ',0.10)');
    aura.addColorStop(1, 'rgba(' + palette.tint + ',0)');

    g.fillStyle = aura;
    g.fillRect(0, 0, W, HH);

    for (const s of stars) {
      dot(
        g,
        s.x * W,
        s.y * HH,
        s.r,
        '#d7eafb',
        s.a * (0.78 + 0.22 * Math.sin(time * 0.7 + s.phase))
      );
    }

    const ground = g.createRadialGradient(
      cx, base, 0,
      cx, base, scale * 2
    );

    ground.addColorStop(0, 'rgba(' + palette.tint + ',0.32)');
    ground.addColorStop(0.5, 'rgba(' + palette.tint + ',0.07)');
    ground.addColorStop(1, 'transparent');

    g.save();
    g.translate(cx, base);
    g.scale(1, 0.27);
    g.fillStyle = ground;

    const floor = g.createRadialGradient(
      0, 0, 0,
      0, 0, scale * 2.35
    );

    floor.addColorStop(0, 'rgba(' + palette.tint + ',0.32)');
    floor.addColorStop(0.5, 'rgba(' + palette.tint + ',0.06)');
    floor.addColorStop(1, 'transparent');

    g.fillStyle = floor;
    g.beginPath();
    g.arc(0, 0, scale * 2.35, 0, TAU);
    g.fill();

    for (let i = 0; i < 8; i++) {
      g.globalAlpha = 0.23 - i * 0.023;
      g.strokeStyle = palette.body[1];
      g.lineWidth = 0.85;

      g.beginPath();
      g.arc(0, 0, scale * (0.46 + i * 0.24), 0, TAU);
      g.stroke();
    }

    g.restore();

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    function project(p) {
      const x = p.x * cos - p.z * sin;
      const z = p.x * sin + p.z * cos;
      const yy = p.y * cp - z * sp;
      const zz = z * cp + p.y * sp;
      const depth = 6.9 / (6.9 - zz);

      return {
        x: cx + x * scale * depth,
        y: base - yy * scale * depth,
        z: zz,
        d: depth
      };
    }

    const items = [];

    for (const p of particles) {
      const q = project(p);

      items.push({
        p,
        q,
        type: 0
      });
    }

    for (const p of ribbons) {
      const q = project(p);

      items.push({
        p,
        q,
        type: 1
      });
    }

    for (const p of ornaments) {
      const q = project(p);

      items.push({
        p,
        q,
        type: 2
      });
    }

    items.sort((a, b) => a.q.z - b.q.z);

    const ratio = Math.max(0.56, scale / 140);

    for (const { p, q, type } of items) {
      if (q.x < 0 || q.x > W || q.y < 0 || q.y > HH) {
        continue;
      }

      const tw =
        0.76 +
        0.24 * Math.sin(time * (type === 2 ? 1.9 : 1.1) + p.phase);

      const dep =
        0.62 +
        0.38 * Math.min(1, (q.z + 1.6) / 3.2);

      if (type === 2) {
        const r = p.r * ratio * q.d;

        dot(
          g, q.x, q.y, r,
          palette.light[p.c],
          0.8 * tw,
          true
        );

        const grad = g.createRadialGradient(
          q.x - r * 0.3,
          q.y - r * 0.4,
          0,
          q.x,
          q.y,
          r
        );

        grad.addColorStop(0, '#fff7e2');
        grad.addColorStop(0.25, palette.light[p.c]);
        grad.addColorStop(1, palette.light[p.c] + '22');

        g.globalAlpha = 0.91;
        g.fillStyle = grad;
        g.beginPath();
        g.arc(q.x, q.y, r * 0.73, 0, TAU);
        g.fill();
      } else if (type === 1 || p.light) {
        dot(
          g,
          q.x,
          q.y,
          p.r * ratio * q.d * (type === 1 ? 1.05 : 1.5),
          palette.light[p.c],
          p.gain * tw * dep,
          true
        );

        if (type === 1 && p.r > 1.0) {
          dot(
            g,
            q.x,
            q.y,
            p.r * 0.38 * ratio * q.d,
            '#fff1c4',
            0.65 * tw * dep
          );
        }
      } else {
        dot(
          g,
          q.x,
          q.y,
          p.r * ratio * q.d,
          palette.body[p.c],
          p.gain * tw * dep
        );
      }
    }

    const top = project({
      x: 0,
      z: 0,
      y: H + 0.11
    });

    const sr = scale * 0.18;

    dot(
      g,
      top.x,
      top.y,
      sr * 1.5,
      palette.star,
      0.54 + 0.12 * Math.sin(time),
      true
    );

    g.save();
    g.translate(top.x, top.y);
    g.rotate(0.06 * Math.sin(angle));
    g.globalAlpha = 1;

    const gold = g.createLinearGradient(
      -sr, -sr,
      sr, sr
    );

    gold.addColorStop(0, '#fffaf0');
    gold.addColorStop(0.45, palette.star);
    gold.addColorStop(1, palette.light[2]);

    g.fillStyle = gold;
    g.beginPath();

    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2;
      const r = i % 2 ? sr * 0.42 : sr * 1.2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;

      if (i) {
        g.lineTo(x, y);
      } else {
        g.moveTo(x, y);
      }
    }

    g.closePath();
    g.fill();
    g.strokeStyle = '#fff4c9';
    g.lineWidth = 0.65;
    g.stroke();
    g.restore();

    for (const s of snow) {
      const y = ((s.y + time * s.s) % 1) * HH;

      const x =
        (
          s.x * W +
          Math.sin(time * 0.31 + s.phase) * 35 +
          W
        ) % W;

      dot(
        g,
        x,
        y,
        s.r * (0.75 + W / 2800),
        '#e1f4ff',
        0.20 + s.depth * 0.50,
        s.r > 1.5
      );
    }

    g.globalAlpha = 1;
  }

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;

    dpr = Math.min(devicePixelRatio || 1, 2);

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    dirty = true;
  }

  function frame(now) {
    const dt = last
      ? Math.min(0.045, (now - last) / 1000)
      : 0;

    last = now;

    if (playing) {
      t += dt;

      if (!drag) {
        targetAngle += dt * 0.15;
      }

      dirty = true;
    }

    if (
      Math.abs(targetAngle - angle) > 0.0001 ||
      Math.abs(targetZoom - zoom) > 0.0001 ||
      Math.abs(targetPitch - pitch) > 0.0001
    ) {
      angle += (targetAngle - angle) * 0.12;
      zoom += (targetZoom - zoom) * 0.12;
      pitch += (targetPitch - pitch) * 0.12;

      dirty = true;
    }

    if (dirty && w && h) {
      render(ctx, w, h, t);
      dirty = false;
    }

    requestAnimationFrame(frame);
  }

  const pause = document.querySelector('#pause');

  function pauseIcon() {
    pause.setAttribute(
      'aria-label',
      playing ? 'Pause animation' : 'Resume animation'
    );

    pause.title = playing
      ? 'Pause animation'
      : 'Resume animation';

    pause.innerHTML = playing
      ? '<svg viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="m8 5 12 7-12 7z"/></svg>';
  }

  pause.addEventListener('click', () => {
    playing = !playing;
    pauseIcon();
  });

  document.querySelectorAll('.swatch').forEach(button => {
    button.addEventListener('click', () => {
      theme = button.dataset.theme;
      palette = palettes[theme];

      document.querySelectorAll('.swatch').forEach(b => {
        b.classList.toggle('selected', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });

      dirty = true;
    });
  });

  canvas.addEventListener('pointerdown', e => {
    drag = {
      x: e.clientX,
      y: e.clientY
    };

    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', e => {
    if (!drag) {
      return;
    }

    targetAngle += (e.clientX - drag.x) * 0.009;

    targetPitch = Math.max(
      -0.12,
      Math.min(
        0.21,
        targetPitch + (e.clientY - drag.y) * 0.001
      )
    );

    drag = {
      x: e.clientX,
      y: e.clientY
    };
  });

  const stop = () => {
    drag = null;
  };

  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('lostpointercapture', stop);

  canvas.addEventListener(
    'wheel',
    e => {
      e.preventDefault();

      targetZoom = Math.max(
        0.76,
        Math.min(
          1.19,
          targetZoom - e.deltaY * 0.0007
        )
      );
    },
    {
      passive: false
    }
  );

  document.querySelector('#reset').addEventListener('click', () => {
    targetAngle = angle + (0.16 - angle % TAU);
    targetZoom = 1;
    targetPitch = 0.08;

    dirty = true;
  });

  let toastTimer;

  function toast(msg) {
    const el = document.querySelector('#toast');

    el.textContent = msg;
    el.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 2800);
  }

  document.querySelector('#fullscreen').addEventListener(
    'click',
    async () => {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else {
          toast('Fullscreen is not supported on this device.');
        }
      } catch {
        toast('Fullscreen is not available in this browser.');
      }
    }
  );

  document.querySelector('#download').addEventListener('click', () => {
    const button = document.querySelector('#download');

    button.disabled = true;

    const card = document.createElement('canvas');

    card.width = 1920;
    card.height = 1080;

    const g = card.getContext('2d');

    render(g, 1920, 1080, t, true);

    const overlay = g.createLinearGradient(0, 0, 1200, 0);

    overlay.addColorStop(0, '#050b13e8');
    overlay.addColorStop(0.7, '#050b1350');
    overlay.addColorStop(1, '#050b1300');

    g.fillStyle = overlay;
    g.fillRect(0, 0, 1920, 1080);

    g.fillStyle = '#e5c28a';
    g.font = '600 23px Arial';
    g.fillText('CHRISTMAS IN LIGHT  /  2026', 130, 120);

    g.fillStyle = '#f6f1e7';
    g.font = '140px Georgia';
    g.fillText('Let there', 120, 366);

    g.fillStyle = '#e5c28a';
    g.fillText('be light.', 120, 510);

    g.fillStyle = '#f6f1e7';
    g.font = '40px Arial';
    g.fillText('Merry Christmas', 130, 620);

    g.fillStyle = '#bcc8cf';
    g.font = '24px Arial';
    g.fillText(
      'May the season bring you warmth, wonder,',
      130,
      689
    );
    g.fillText(
      'and a brighter year ahead.',
      130,
      727
    );

    g.fillStyle = '#e5c28a';
    g.fillRect(130, 840, 44, 2);

    g.fillStyle = '#f6f1e7';
    g.font = 'bold 27px Arial';
    g.fillText('Mahmoud Najmeh', 192, 851);

    card.toBlob(blob => {
      button.disabled = false;

      if (!blob) {
        toast('Could not generate the card.');
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');

      a.href = url;
      a.download = 'Christmas-in-Light-2026.png';

      document.body.appendChild(a);

      a.click();
      a.remove();

      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 4000);

      toast('Your 1920 × 1080 Christmas card is ready.');
    }, 'image/png');
  });

  window.addEventListener('resize', resize);

  pauseIcon();
  resize();

  requestAnimationFrame(frame);
})();