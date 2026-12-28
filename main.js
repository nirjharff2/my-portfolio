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

// One folded sheet in local coordinates. X points towards the nose,
// positive Z towards the viewer. The two creases meet along the keel.
function paperPlane(ctx, yaw, bank, pitch, light) {
  const { cos, sin } = Math;
  const size = ctx.canvas.width;
  const model = [
    [0.72, 0, 0],
    [-0.53, -0.1, -0.52],
    [-0.32, 0, -0.035],
    [-0.54, 0.255, 0],
    [-0.32, 0, 0.035],
    [-0.53, -0.1, 0.52],
  ];
  function turn([x, y, z]) {
    const height = y * cos(bank) + z * sin(bank);
    const depth = z * cos(bank) - y * sin(bank);
    const forward = x * cos(yaw) + depth * sin(yaw);
    return [
      forward * cos(pitch) + height * sin(pitch),
      height * cos(pitch) - forward * sin(pitch),
      depth * cos(yaw) - x * sin(yaw),
    ];
  }
  const view = model.map(turn);
  const points = view.map(([x, y, z]) => {
    const scale = (size * 0.48) / (1 - z / 3.4);
    return [size * 0.5 + x * scale, size * 0.5 + y * scale];
  });
  ctx.clearRect(0, 0, size, size);
  const tint = (day, night) =>
    "rgb(" + day.map((v, i) => Math.round(v + (night[i] - v) * light)).join(",") + ")";
  const paper = tint([255, 254, 242], [252, 254, 255]);
  const edge = tint([255, 230, 193], [218, 237, 255]);
  const shadow = tint([113, 94, 135], [60, 91, 146]);
  const bounce = tint([238, 162, 126], [128, 186, 238]);
  const mid = tint([228, 181, 157], [180, 201, 240]);
  const faces = [
    [2, 3, [bounce, mid, shadow]],
    [1, 2, [paper, edge, mid]],
    [3, 4, [bounce, shadow, "#49436b"]],
    [4, 5, [paper, paper, edge]],
  ];
  // The inner fold is always behind the wing on the camera side.

  for (const [a, b, ramp] of faces) {
    const [x0, y0] = points[0],
      [x1, y1] = points[a],
      [x2, y2] = points[b];
    const g = ctx.createLinearGradient(x0, y0, x2 * 0.55 + x1 * 0.45, y2 * 0.55 + y1 * 0.45);
    g.addColorStop(0, ramp[0]);
    g.addColorStop(0.64, ramp[1]);
    g.addColorStop(1, ramp[2]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.82;
    ctx.strokeStyle = g;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = a === 3 ? "#665570" : "#fff6eb";
    ctx.lineWidth = size * 0.0018;
    ctx.stroke();
  }
}

// Cubic interpolation keeps the plane banking smoothly through cuts.
// Each pose specifies progress, screen position, size, yaw, bank and pitch.
const poses = [
  [-0.12, 0.68, 0.39, 0.96, 0.38, 0.62, 0.37],
  [0, 0.705, 0.392, 1, 0.52, 0.73, 0.35],
  [0.135, 0.733, 0.345, 0.84, 0.85, 0.57, 0.19],
  [0.25, 0.718, 0.403, 0.65, 1.12, 0.41, -0.08],
  [0.365, 0.665, 0.466, 0.82, 0.73, 1.05, 0.125],
  [0.5, 0.701, 0.424, 1.08, 0.33, 0.55, 0.27],
  [0.624, 0.728, 0.404, 0.96, 0.51, 0.51, 0.08],
  [0.75, 0.726, 0.383, 0.66, 1.16, 0.34, 0.07],
  [0.87, 0.65, 0.293, 0.85, 0.86, 0.95, 0.21],
  [1, 0.694, 0.28, 0.73, 0.59, 0.63, 0.38],
  [1.15, 0.783, 0.21, 0.24, 1.17, 0.55, 0.13],
];
function poseAt(p) {
  let i = 1;
  while (i < poses.length - 1 && p > poses[i][0]) i++;
  const a = poses[Math.max(0, i - 2)],
    b = poses[i - 1],
    c = poses[i],
    d = poses[Math.min(poses.length - 1, i + 1)];
  const t = (p - b[0]) / (c[0] - b[0]);
  return b.slice(1).map((v, k) => {
    const j = k + 1,
      u = c[j],
      m = (u - a[j]) / 2,
      n = (d[j] - v) / 2;
    return v + t * (m + t * (3 * (u - v) - 2 * m - n + t * (2 * (v - u) + m + n)));
  });
}
function flight() {
  const enabled = matchMedia(
    "(prefers-reduced-motion: no-preference) and (min-height:316px) and (min-width:311px)",
  );
  const track = document.getElementById("flight");
  const stage = track.querySelector(".stage");
  const view = track.querySelector(".view");
  const shade = track.querySelector(".twilight");
  const canvas = stage.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scenes = [];
  const captions = Array.from(stage.querySelectorAll(".caption"));
  const jumps = Array.from(stage.querySelectorAll("button"));
  const depth = [5.8, 2.4, 1.65, 1.65];
  const copy = stage.querySelector(".scenes");
  let w,
    h,
    phone,
    size,
    range,
    frame = 0,
    active = -1,
    offset = 0,
    entryLimit;
  let position,
    last = 0,
    visible = false;
  function show(i) {
    if (i === active) return;
    active = i;
    captions.forEach((caption, j) => {
      caption.classList.toggle("current", i === j);
      jumps[j].setAttribute("aria-pressed", String(i === j));
    });
  }
  const clamp = (a, b, x) => Math.min(b, Math.max(a, x));
  function dissolve(start, end, p) {
    const t = clamp(0, 1, (p - start) / (end - start));
    return t * t * (3 - 2 * t);
  }
  function render(p) {
    const first = dissolve(0.214, 0.286, p),
      second = dissolve(0.714, 0.786, p);
    const level = [1, first, second];
    const night = first - second;
    show(Math.round(2 * p));
    const fade = 1 - dissolve(0, 0.103, Math.abs(((p + 0.5) % 0.5) - 0.25));
    shade.style.opacity = fade * 0.75;
    for (const [i, { scene, layers }] of scenes.entries()) {
      const opacity = level[i + 1] === 1 ? 0 : level[i];
      scene.style.opacity = opacity;
      if (!opacity) continue;
      const local = p * 2 - i;
      // The camera advances faster while crossing between views. Keep the
      // near and far planes on the same vanishing point, including the train.
      const travel = local * 0.33 + 0.94 * local ** 3;
      for (const [j, image] of layers.entries()) {
        const scale = depth[j] / (depth[j] - 0.39 - travel);
        const dx = (0.15 + local) * -(scale - 1) * 0.077;
        // The track rises 0.117 units per unit of horizontal travel.
        // Its image crops the bottom 445 units of the 1600-wide scene.
        const shift = image.classList.contains("train") ? local * 29 - 14 : 0;
        image.style.transform =
          "translate3d(" +
          (shift * scale + dx * 100) +
          "%," +
          ((-shift * 0.117 * 1600) / 445) * scale +
          "%,0) scale(" +
          scale +
          ")";
      }
    }
    const [x, y, s, yaw, bank, pitch] = poseAt(p);
    const cx = w * (phone ? 0.5 + (x - 0.7) * 1.72 : x);
    const cy = (phone ? h * 0.624 : h) * y - offset;
    canvas.style.transform =
      "translate3d(" + (cx - size / 2) + "px," + (cy - size / 2) + "px,0) scale(" + s + ")";
    paperPlane(ctx, yaw, bank, pitch, night);
  }
  function draw(time) {
    frame = 0;
    const top = track.getBoundingClientRect().top;

    // Keep the first caption framed in the visible area under the bio.
    const lead = phone ? 0 : Math.max(0, top);
    offset = Math.min(lead * 0.24, entryLimit);
    view.style.translate = "0 " + -offset + "px";
    copy.style.translate = "0 " + -Math.min(lead * 0.425, h * (h < 580 ? 0.13 : 0.285)) + "px";
    const distance = -top / range;
    const target = clamp(
      -0.12,
      1.15,
      distance < 0 ? distance * 0.44 : distance > 1 ? 1 + (distance - 1) * 0.52 : distance,
    );
    if (position === target && !lead) return;
    const diff = target - position;
    const dt = last ? Math.min(time - last, 64) : 16;
    last = time;
    if (position === undefined || Math.abs(diff) < 0.00032 || Math.abs(diff) > 0.39) {
      position = target;
    } else {
      position += diff * (1 - Math.exp(-dt / 49));
      schedule();
    }
    render(position);
  }
  function schedule() {
    if (visible && !frame && !document.hidden && enabled.matches) frame = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(frame);
    position = undefined;
    frame = last = 0;
  }
  function resize() {
    stop();
    if (track.hidden || !stage.clientHeight) return;
    w = stage.clientWidth;
    h = stage.clientHeight;
    range = track.offsetHeight - h;
    phone = w <= h;
    size = phone ? Math.min(w * 0.595, h * 0.39) : Math.min(w * 0.278, h * 0.438);
    canvas.style.width = canvas.style.height = size + "px";
    canvas.width = canvas.height = Math.ceil(size * Math.min(devicePixelRatio * 1.5, 2.5));
    const fullHeight = view.clientHeight;
    view.style.setProperty("--horizon", fullHeight * 0.6 + "px");
    entryLimit = Math.max(0, h * 0.32 - fullHeight * 0.2);
    draw(performance.now());
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
    else stop();
  });
  const sizeObserver = new ResizeObserver(resize);
  function setup() {
    stop();
    track.hidden = !enabled.matches;
    if (track.hidden) {
      observer.disconnect();
      sizeObserver.disconnect();
      window.removeEventListener("scroll", schedule);
      return;
    }
    if (!view.childElementCount) {
      view.append(document.querySelector("#landscapes").content.cloneNode(true));
      for (const scene of view.children) scenes.push({ scene, layers: Array.from(scene.children) });
    }
    observer.observe(track);
    sizeObserver.observe(stage);

    window.addEventListener("scroll", schedule, { passive: true });
    resize();
  }
  jumps.forEach((button, i) =>
    button.addEventListener("click", () => {
      const start = scrollY + track.getBoundingClientRect().top;
      window.scrollTo({ top: start + (range * i) / 2, behavior: "smooth" });
    }),
  );
  enabled.addEventListener("change", setup);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : schedule()));
  setup();
}
if ("IntersectionObserver" in window && "ResizeObserver" in window) flight();
