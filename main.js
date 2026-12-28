// Sweep a circular cross-section along each space curve. All coordinates are
// computed once on selection, so the animation only needs a camera transform.
const tau = 2 * Math.PI;
const { sin, cos } = Math;
const figures = [
  {
    name: "Trefoil knot",
    rings: 192,
    radius: 0.755,
    size: 3.74,
    angles: [0.25, -0.22, 0.46],
    path: (t) => [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -sin(3 * t)],
  },
  {
    name: "Toroidal wave",
    rings: 132,
    radius: 0.82,
    size: 3.1,
    angles: [0.76, 0.32, -0.15],
    path: (t) => [2.15 * cos(t), 2.15 * sin(t), 1.03 * sin(3 * t)],
  },
  {
    name: "Cinquefoil knot",
    rings: 200,
    radius: 0.47,
    size: 3.6,
    angles: [-0.28, -0.26, 0.12],
    path: (t) => [
      (2.14 + 0.94 * cos(5 * t)) * cos(2 * t),
      (2.14 + 0.94 * cos(5 * t)) * sin(2 * t),
      0.84 * sin(5 * t),
    ],
  },
];

function unit(x, y, z) {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}
const sides = 48;
const fillColors = Array.from({ length: 33 }, (_, i) => "hsl(225 100% " + (88 + i / 2) + "%)");
function makeTube({ path, rings, radius }) {
  const mesh = [];
  for (let i = 0; i < rings; i++) {
    const t = (tau * i) / rings;
    const [x, y, z] = path(t);
    const before = path(t - 0.0001);
    const [u, v, w] = unit(...path(t + 0.0001).map((n, j) => n - before[j]));
    const [a, b] = unit(-v, u, 0);
    const vertices = new Float32Array(sides * 3);
    for (let j = 0; j < sides; j++) {
      const c = radius * cos((tau * j) / sides);
      const s = radius * sin((tau * j) / sides);
      vertices[3 * j] = x + a * c - w * b * s;
      vertices[3 * j + 1] = y + b * c + w * a * s;
      vertices[3 * j + 2] = z + (u * b - v * a) * s;
    }
    mesh.push({ x, y, z, vertices, xy: new Float32Array(sides * 2), depth: 0, start: 0 });
  }
  mesh.forEach((ring, i) => (ring.next = mesh[(i + 1) % rings]));
  return mesh;
}

function render(ctx, mesh, angles, zoom) {
  const [pitch, yaw, roll] = angles;
  const a = cos(pitch),
    b = sin(pitch),
    c = cos(yaw),
    d = sin(yaw);
  const e = cos(roll),
    f = sin(roll);
  const xx = c * e,
    xy = b * d * e - a * f,
    xz = a * d * e + b * f;
  const yx = c * f,
    yy = b * d * f + a * e,
    yz = a * d * f - b * e;
  const zx = -d,
    zy = b * c,
    zz = a * c;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const ring of mesh) {
    const v = ring.vertices,
      p = ring.xy;
    ring.depth = ring.x * zx + ring.y * zy + ring.z * zz;
    let nearest = -Infinity;
    for (let j = 0, k = 0; j < v.length; j += 3, k += 2) {
      const x = v[j],
        y = v[j + 1],
        z = v[j + 2];
      const depth = x * zx + y * zy + z * zz;
      if (depth > nearest) {
        nearest = depth;
        ring.start = (k + sides * 1.5) % (sides * 2);
      }
      const px = (p[k] = x * xx + y * xy + z * xz);
      const py = (p[k + 1] = x * yx + y * yy + z * yz);
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
  }
  const { width, height } = ctx.canvas;
  const scale = Math.min(zoom, (width - 6) / (maxX - minX), (height - 6) / (maxY - minY));
  ctx.resetTransform();
  ctx.clearRect(0, 0, width, height);
  ctx.translate((width - scale * (maxX + minX)) / 2, (height - scale * (maxY + minY)) / 2);
  ctx.scale(scale, scale);
  // A one-pixel hairline avoids expensive wide stroke joins on high-DPI screens.
  ctx.lineWidth = Math.min(0.018, 0.998 / scale);
  ctx.strokeStyle = "#123ac3";

  // Paint only the front half of each ring, from the back of the knot towards the viewer.
  mesh.sort((a, b) => a.depth - b.depth);
  for (const ring of mesh) {
    const { xy: p, start, next } = ring;
    const q = next.xy;
    ctx.fillStyle = fillColors[Math.round(16 + 4 * ring.depth)];
    ctx.beginPath();
    ctx.moveTo(p[start], p[start + 1]);
    for (let j = 2; j <= sides; j += 2) {
      const i = (start + j) % (2 * sides);
      ctx.lineTo(p[i], p[i + 1]);
    }
    for (let j = sides; j >= 0; j -= 2) {
      const i = (start + j) % (2 * sides);
      ctx.lineTo(q[i], q[i + 1]);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p[start], p[start + 1]);
    for (let j = 2; j <= sides; j += 2) {
      const i = (start + j) % (2 * sides);
      ctx.lineTo(p[i], p[i + 1]);
    }
    for (let j = 0; j <= sides; j += 2) {
      const i = (start + j) % (2 * sides);
      ctx.moveTo(p[i], p[i + 1]);
      ctx.lineTo(q[i], q[i + 1]);
    }
    ctx.stroke();
  }
}

// Rendering runs on the same schedule in a worker and in the compatibility path.
function createRenderer(surface) {
  const ctx = surface.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  let view,
    mesh,
    frame,
    lastTime = 0,
    phase = 0,
    dirty = true;
  let interval = 1000 / 30;
  let averageCost = 0;

  function tick(now) {
    const elapsed = now - lastTime;
    if (dirty || elapsed >= interval - 1) {
      if (lastTime && view.moving) phase += Math.min(elapsed, 70) * 0.00042;
      const figure = figures[view.index];
      const [x, y, z] = figure.angles;
      const start = performance.now();
      render(
        ctx,
        mesh,
        [
          x + view.pitch + 0.24 * sin(phase),
          y + view.yaw + 0.25 * sin(phase * 0.71),
          z + 0.27 * sin(phase * 0.9),
        ],
        surface.width / (2 * figure.size),
      );
      // Smooth out single slow frames. Restore the usual rate after load drops.
      averageCost += (Math.min(performance.now() - start, 50) - averageCost) / 10;
      if (averageCost > 16) interval = 1000 / 20;
      else if (averageCost < 11) interval = 1000 / 30;
      lastTime = now;
      dirty = false;
    }
    frame = view.moving ? requestAnimationFrame(tick) : null;
  }

  return function updateView(next) {
    if (next.index !== view?.index) mesh = makeTube(figures[next.index]);
    if (next.reset) phase = 0;
    if (next.width !== view?.width) {
      surface.width = next.width;
      surface.height = Math.round(next.width * 0.85);
    }
    if (next.moving !== view?.moving || next.reset) lastTime = 0;
    dirty ||=
      next.reset || next.width !== view?.width || next.pitch !== view?.pitch || next.yaw !== view?.yaw;
    view = next;
    if (!view.visible || (!dirty && !view.moving)) {
      cancelAnimationFrame(frame);
      frame = null;
      lastTime = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  };
}

// Transfer the small canvas when supported. Only user input and visibility
// changes cross the thread boundary. The rest of the page never waits for a frame.
function attachViewer() {
  const drawing = document.querySelector(".drawing");
  const canvas = drawing.querySelector("canvas");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.querySelector("#motion");
  const caption = document.querySelector("#caption");
  const controls = document.querySelector("#controls");
  let index = 0,
    pitch = 0,
    yaw = 0,
    width = 0;
  let auto = !reduced.matches,
    visible = false,
    drag = null;
  let send, worker;
  canvas.hidden = false;
  canvas.tabIndex = 0;
  controls.hidden = false;

  function update(reset = false) {
    send({
      index,
      pitch,
      yaw,
      width,
      reset,
      moving: auto && !drag,
      visible: visible && !document.hidden && width > 0,
    });
  }
  function useLocalRenderer() {
    worker?.terminate();
    const local = canvas.cloneNode();
    canvas.replaceWith(local);
    if (!local.getContext("2d")) {
      const img = new Image();
      img.src = "assets/trefoil.webp";
      img.alt = "Blue wireframe drawing of a trefoil knot";
      local.replaceWith(img);
      controls.hidden = true;
      send = () => {};
      return;
    }
    send = createRenderer(local);
    update(true);
  }
  if (
    window.Worker &&
    window.OffscreenCanvas &&
    canvas.transferControlToOffscreen &&
    location.protocol !== "file:"
  ) {
    try {
      worker = new Worker(document.currentScript.src);
      worker.onerror = useLocalRenderer;
      const surface = canvas.transferControlToOffscreen();
      worker.postMessage({ surface }, [surface]);
      send = (state) => worker.postMessage(state);
    } catch {
      useLocalRenderer();
    }
  } else {
    useLocalRenderer();
  }
  function resize() {
    // Limit raster work independently of screen resolution.
    width = Math.min(540, Math.round(drawing.clientWidth * Math.min(devicePixelRatio || 1, 2)));
    update();
  }
  function selectFigure(step) {
    index = (index + step + figures.length) % figures.length;
    pitch = yaw = 0;
    caption.textContent = "Fig. " + (index + 1) + " — " + figures[index].name;
    update(true);
  }
  function setMotion(value) {
    auto = value;
    toggle.title = auto ? "Pause animation" : "Play animation";
    toggle.setAttribute("aria-label", toggle.title);
    toggle.querySelector("use").setAttribute("href", auto ? "#pause" : "#play");
    update();
  }
  function rotate(dx, dy) {
    yaw += dx;
    pitch -= dy;
    update();
  }
  document.querySelector("#prev").addEventListener("click", () => selectFigure(-1));
  document.querySelector("#next").addEventListener("click", () => selectFigure(1));
  toggle.addEventListener("click", () => setMotion(!auto));
  drawing.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[
      event.key
    ];
    if (step) rotate(...step);
    else if (event.key === " ") setMotion(!auto);
    else if (event.key === "Home") selectFigure(0);
    else return;
    event.preventDefault();
  });
  drawing.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drawing.setPointerCapture(event.pointerId);
    drag = event;
    update();
  });
  drawing.addEventListener("pointermove", (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    rotate((event.clientX - drag.clientX) * 0.009, (event.clientY - drag.clientY) * 0.009);
    drag = event;
  });
  drawing.addEventListener("lostpointercapture", () => {
    drag = null;
    update();
  });

  reduced.addEventListener("change", () => setMotion(!reduced.matches));
  document.addEventListener("visibilitychange", () => update());
  new ResizeObserver(resize).observe(drawing);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(drawing);
  resize();
  setMotion(auto);
}

if (typeof document === "undefined") {
  let update;
  self.onmessage = ({ data }) => {
    if (data.surface) update = createRenderer(data.surface);
    else update(data);
  };
} else {
  attachViewer();
  const clock = document.querySelector("#clock");
  const dhaka = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  function updateClock() {
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = dhaka.format(now);
    clock.hidden = false;
    setTimeout(updateClock, 60050 - (Date.now() % 60000));
  }
  updateClock();

  const copy = document.querySelector("#copy");
  if (navigator.clipboard) {
    copy.hidden = false;
    let timer;
    copy.addEventListener("click", async () => {
      const mail = document.querySelector("#email");
      const notice = document.querySelector("#notice");
      try {
        await navigator.clipboard.writeText(mail.textContent);
        notice.textContent = "Copied";
      } catch {
        getSelection().selectAllChildren(mail);
        notice.textContent = "Address selected. Use Copy to save it.";
      }
      clearTimeout(timer);
      timer = setTimeout(() => (notice.textContent = ""), 2500);
    });
  }
}
