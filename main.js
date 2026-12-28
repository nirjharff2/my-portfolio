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

// A horizontal rule unfolds into a twisted ribbon as the reader scrolls.
// Project the threads in perspective. At rest the canvas is cleared and
// the original CSS rule takes over, including without JS or in reduced motion.
function paintRibbon(ctx, width, height, phase, lift) {
  const { sin, cos, PI } = Math;
  const steps = width > 600 ? 128 : 72;
  const threads = width > 600 ? 42 : 28;
  const span = width > 600 ? 11.3 : 8.8;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#1638ac";
  ctx.lineWidth = 0.85;
  for (let j = 0; j < threads; j++) {
    const v = (2 * j) / (threads - 1) - 1;
    ctx.globalAlpha = (0.2 + (v + 1) * 0.14) * lift;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = u * span + phase;
      const taper = sin(u * PI);
      const twist = 1.6 * cos(4.3 * u - phase * 0.4) + 0.9 * sin(6.7 * u + phase * 0.5);
      const depth = (v * cos(twist) + sin(a * 1.35) * 0.38) * taper;
      const projection = 1 / (1 - 0.15 * depth);
      const wave = 0.46 * sin(a + 0.6 * v) + 0.48 * v * sin(twist) + 0.12 * sin(1.65 * a + v);
      const x = width * (0.5 + (u - 0.5) * projection);
      const y = height * (0.5 + 0.39 * wave * taper * lift * projection);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function scrollArt() {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const strips = Array.from(document.querySelectorAll(".horizon"), (element, index) => ({
    element,
    index,
    ctx: element.querySelector("canvas").getContext("2d"),
  })).filter((strip) => strip.ctx);
  const visible = new Set();
  let frame = 0,
    last = 0,
    lift = 0,
    lastScroll = -Infinity;
  let position = scrollY,
    phase = position * 0.007;
  function clear({ element, ctx }) {
    if (!element.classList.contains("active")) return;
    element.classList.remove("active");
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = last = lift = 0;
    phase = scrollY * 0.007;
    visible.forEach(clear);
  }

  function draw(now) {
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    const age = Math.max(0, now - lastScroll);
    const target = age < 105 ? 1 : 0;
    lift += (target - lift) * (1 - Math.exp(-dt / (target ? 60 : 115)));
    phase += (scrollY * 0.007 - phase) * (1 - Math.exp(-dt / 70));
    if (lift < 0.015 && !target) {
      stop();
      return;
    }
    for (const { element, ctx, index } of visible) {
      element.classList.add("active");
      const { width, height } = ctx.canvas;
      const density = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(density, 0, 0, density, 0, 0);
      paintRibbon(ctx, width / density, height / density, phase + index * 2.13, lift);
    }
    frame = requestAnimationFrame(draw);
  }
  function onScroll() {
    if (position === scrollY) return;
    position = scrollY;
    if (reduced.matches || document.hidden || !visible.size) {
      phase = position * 0.007;
      return;
    }
    lastScroll = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const strip = strips.find((s) => s.element === entry.target);
      if (entry.isIntersecting) visible.add(strip);
      else {
        visible.delete(strip);
        clear(strip);
      }
    }
    if (!visible.size) stop();
  });
  const size = new ResizeObserver((entries) => {
    const density = Math.min(2, devicePixelRatio || 1);
    for (const { target, contentRect } of entries) {
      const canvas = target.querySelector("canvas");
      canvas.width = Math.round(contentRect.width * density);
      canvas.height = Math.round(contentRect.height * density);
    }
  });
  strips.forEach(({ element }) => {
    visibility.observe(element);
    size.observe(element);
  });
  document.addEventListener("visibilitychange", stop);
  reduced.addEventListener("change", stop);
  addEventListener("scroll", onScroll, { passive: true });
}
if ("IntersectionObserver" in window && "ResizeObserver" in window) scrollArt();
