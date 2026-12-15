const $ = (selector) => document.querySelector(selector);
const header = $(".masthead");
const nav = $("#navigation");
const menu = $(".menu-toggle");
const links = [...nav.querySelectorAll("a"), $(".talk")];
const sections = links.map((link) => document.getElementById(link.hash.substring(1)));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("open", open);
}

menu.addEventListener("click", (event) => {
  const open = !nav.classList.contains("open");
  setMenu(open);
  if (open && event.detail === 0) links[0].focus();
});
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener("focusin", (event) => {
  if (!header.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});
function positionHeader() {
  header.classList.toggle("solid", window.scrollY > 30);
  const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  let index = 0;
  sections.forEach((section, i) => {
    if (bottom || section.getBoundingClientRect().top <= innerHeight * 0.36) index = i;
  });
  links.forEach((link, i) => {
    if (i === index) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
addEventListener("scroll", positionHeader, { passive: true });
addEventListener("resize", () => {
  if (!matchMedia("(max-width: 740px)").matches) setMenu(false);
  positionHeader();
});
positionHeader();

const mail = $(".email a");
let messageTimeout;
$("#copy-email").addEventListener("click", async () => {
  const notice = $("#notice");
  try {
    await navigator.clipboard.writeText(mail.textContent.trim());
    notice.textContent = "Email address copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(mail);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    notice.textContent = "Address selected. Use Copy to save it.";
  }
  clearTimeout(messageTimeout);
  messageTimeout = setTimeout(() => (notice.textContent = ""), 3200);
});

// The stills and the animated sparks share a 3D curve and camera for each piece.
const pieces = [
  { name: "Solar knot", accent: "#ff642b", light: "#ffbc83", rotation: [0.44, 0.35, 0.49], scale: 0.895 },
  { name: "Polar orbit", accent: "#89bcff", light: "#c2e3ff", rotation: [0.99, -0.25, 0.3], scale: 1.06 },
  { name: "Golden fold", accent: "#ffb648", light: "#ffe39d", rotation: [0.33, 0.27, 0.67], scale: 0.92 },
];
const hero = $(".hero");
const artwork = $(".art");
const motion = $(".motion");
let userPaused = false;
motion.addEventListener("click", () => {
  userPaused = !userPaused;
  play();
});
const plates = [...artwork.querySelectorAll("img")];
let current = 0;
function selectArtwork(step) {
  current = (current + step + pieces.length) % pieces.length;
  const piece = pieces[current];
  document.documentElement.style.setProperty("--accent", piece.accent);
  document.documentElement.style.setProperty("--contact-art", 'url("' + plates[current].src + '")');
  plates.forEach((img, i) => img.classList.toggle("active", i === current));
  $("#current").textContent = String(current + 1).padStart(2, "0");
  $("#piece").textContent = piece.name + ", artwork ";
  $(".track i").style.transform = "translateX(" + current * 100 + "%)";
  draw();
}
$(".next").addEventListener("click", () => selectArtwork(1));
$(".prev").addEventListener("click", () => selectArtwork(-1));
$(".gallery").addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    selectArtwork(event.key === "ArrowLeft" ? -1 : 1);
  }
});

const canvas = $("#sparks");
const ctx = canvas.getContext("2d");
const { sin, cos, PI, random } = Math;
const dust = Array.from({ length: 840 }, (_, i) => ({
  t: random() * PI * 2,
  a: random() * PI * 2,
  radius: 0.08 + random() ** 2 * (i < 650 ? 0.82 : 2.25),
  speed: 0.035 + random() * 0.08,
  size: 0.35 + random() ** 3 * 1.22,
  glow: random(),
}));

function curve(t, mode) {
  if (mode === 1) return [2 * cos(t), 2 * sin(t), 0.12 * sin(t * 3)];
  if (mode === 2) return [1.6 * cos(t), 1.6 * sin(t), 1.05 * sin(2 * t)];
  const r = 1.65 + 0.72 * cos(3 * t);
  return [r * cos(2 * t), r * sin(2 * t), 1.12 * sin(3 * t)];
}
// Project a small lookup table once. The animation then interpolates in screen space.
const steps = 1024;
const paths = pieces.map((piece, mode) => {
  const [sx, sy, sz] = piece.rotation.map(sin);
  const [cx, cy, cz] = piece.rotation.map(cos);
  return Array.from({ length: steps + 1 }, (_, i) => {
    let [x, y, z] = curve((i / steps) * PI * 2, mode);
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, z] = [x * cy + z * sy, z * cy - x * sy];
    const k = piece.scale / (6.7 - 0.55 * z);
    return { x: (x * cz - y * sz) * k, y: -(x * sz + y * cz) * k, z };
  });
});
let width,
  height,
  side,
  centerX,
  centerY,
  frame,
  visible = false;
let mouseX = 0,
  mouseY = 0,
  shiftX = 0,
  shiftY = 0,
  time = 0,
  lastTime = 0;

function resize() {
  if (!ctx) return;
  const density = Math.min(window.devicePixelRatio, 1.5);
  width = canvas.offsetWidth;
  height = canvas.offsetHeight;
  canvas.width = width * density;
  canvas.height = height * density;
  ctx.setTransform(density, 0, 0, density, 0, 0);
  side = artwork.offsetWidth;
  centerX = artwork.offsetLeft;
  centerY = artwork.offsetTop;
  draw();
}
function draw() {
  if (!ctx || !side) return;
  const piece = pieces[current];
  const path = paths[current];
  const scale = side / 720;
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  for (const point of dust) {
    const t = point.t + point.speed * time * (current === 1 ? 1.8 : 1);
    const n = ((t / (2 * PI)) % 1) * steps,
      i = Math.floor(n);
    const p = path[i],
      q = path[i + 1],
      f = n - i;
    const orbit = point.a + 0.12 * time;
    const r = point.radius * 0.14;
    const x = centerX + (p.x + (q.x - p.x) * f + r * cos(orbit)) * side + shiftX * (0.9 + r * 6);
    const y = centerY + (p.y + (q.y - p.y) * f + r * sin(orbit)) * side + shiftY * (0.9 + r * 6);
    const pulse = 0.48 + 0.36 * cos(point.t * 11 + time * (point.glow * 2 + 0.6));
    const opacity = pulse * (0.45 + 0.5 * point.glow) * (1 - 0.4 * r) * (0.8 + p.z * 0.12);
    const radius = point.size * Math.max(0.67, scale);
    if (radius > 1) {
      ctx.globalAlpha = opacity * 0.09;
      ctx.fillStyle = piece.accent;
      ctx.beginPath();
      ctx.arc(x, y, radius * 3, 0, 2 * PI);
      ctx.fill();
    }
    ctx.globalAlpha = opacity;
    ctx.fillStyle = point.glow > 0.65 ? piece.light : piece.accent;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * PI);
    ctx.fill();
  }
}
function animate(now) {
  frame = requestAnimationFrame(animate);
  if (now - lastTime < 30) return;
  time += Math.min(0.06, (now - lastTime) / 1000);
  lastTime = now;
  shiftX += (mouseX - shiftX) * 0.065;
  shiftY += (mouseY - shiftY) * 0.065;
  artwork.style.transform =
    "translate(" +
    shiftX +
    "px," +
    shiftY +
    "px) rotate(" +
    (sin(time * 0.3) * 1.25 + shiftX * 0.075) +
    "deg)";
  draw();
}
function play() {
  cancelAnimationFrame(frame);
  motion.hidden = reduced.matches || !ctx;
  motion.classList.toggle("paused", userPaused);
  const label = userPaused ? "Play animation" : "Pause animation";
  motion.setAttribute("aria-label", label);
  motion.title = label;
  hero.classList.toggle("paused", userPaused || !visible || document.hidden);
  if (reduced.matches) {
    artwork.style.transform = "";
    shiftX = shiftY = 0;
    draw();
  } else if (ctx && visible && !userPaused && !document.hidden) {
    frame = requestAnimationFrame(animate);
  }
}
hero.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || reduced.matches || userPaused) return;
  mouseX = (event.clientX / width - 0.5) * 20;
  mouseY = (event.clientY / height - 0.5) * 20;
});
hero.addEventListener("pointerleave", () => {
  mouseX = mouseY = 0;
});
const measure = new ResizeObserver(resize);
measure.observe(hero);
measure.observe(artwork);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  play();
}).observe(hero);
document.addEventListener("visibilitychange", play);
reduced.addEventListener("change", play);
resize();

// The wall clock is always in the engineer's time zone, regardless of visitor location.
const clock = $(".local-time");
const dhakaTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Dhaka",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
function updateClock() {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = dhakaTime.format(now);
  setTimeout(updateClock, 60000 - (Date.now() % 60000) + 50);
}
updateClock();

// Keep final figures in the HTML for screen readers and visitors without JavaScript.
const numbers = [...document.querySelectorAll("[data-count]")];
for (const number of numbers) {
  const label = document.createElement("span");
  label.className = "sr";
  label.textContent = number.textContent;
  number.setAttribute("aria-hidden", "true");
  number.after(label);
}
const numericFormat = new Intl.NumberFormat("en-US");
const metricView = new IntersectionObserver(
  ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (reduced.matches || userPaused) return;
    const start = performance.now();
    function tick(now) {
      const t = reduced.matches || userPaused ? 1 : Math.min(1, Math.max(0, (now - start) / 920));
      for (const number of numbers) {
        number.textContent = numericFormat.format(
          Math.round(Number(number.dataset.count) * (1 - (1 - t) ** 4)),
        );
      }
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  },
  { threshold: 0.22 },
);
metricView.observe($(".outcomes"));

// Let readers trace one change through the runner, with no live agent calls.
const stages = $(".stages");
const stageButtons = [...stages.querySelectorAll("button")];
function showStage(index) {
  stageButtons.forEach((button, i) => {
    const active = i === index;
    button.setAttribute("aria-pressed", String(active));
    document.getElementById(button.getAttribute("aria-controls")).setAttribute("aria-hidden", String(!active));
  });
}
stageButtons.forEach((button, index) => {
  button.addEventListener("click", () => showStage(index));
  button.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const count = stageButtons.length;
    const next = (index + (event.key === "ArrowLeft" ? -1 : 1) + count) % count;
    stageButtons[next].focus();
    showStage(next);
  });
});
showStage(0);
stages.hidden = false;

// Retention percentages are from the thesis stability experiment, dataset version 1.
const scoring = $(".score-switch");
const methodButtons = [...scoring.querySelectorAll("button")];
const bars = [...document.querySelectorAll(".chart .bar")];
const domainOnly = bars.map((bar) => bar.querySelector("strong").textContent);
const combined = ["89.9%", "93.7%", "93.3%", "93.5–93.7%"];
scoring.hidden = false;
methodButtons.forEach((button, index) => {
  button.addEventListener("click", () => {
    methodButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(index === i)));
    const scores = index ? combined : domainOnly;
    bars.forEach((bar, i) => {
      bar.querySelector("strong").textContent = scores[i];
      bar.style.setProperty("--value", parseFloat(scores[i]) + "%");
    });
    $("#chart-note").textContent = index
      ? "With text similarity, all four methods retained at least 89.9% of matches."
      : "Scores use the 19 learned research domains.";
  });
});
