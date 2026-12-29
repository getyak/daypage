"use strict";

// The paper follows the hand only after a horizontal gesture is unambiguous.
// Touch scrolling, zoom, editing, links and text selection stay native.
function swipe(surface, advance, preview) {
  let drag;
  function stop() {
    drag = null;
    surface.classList.remove("held");
    surface.style.removeProperty("--bend");
  }
  surface.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest("a, button, textarea, .writing")) {
      stop();
      return;
    }
    if (event.pointerType === "mouse" && event.target.closest("article")) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, locked: false };
  });
  surface.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.locked) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5) return stop();
      drag.locked = true;
      surface.setPointerCapture(drag.id);
      surface.classList.add("held");
    }
    if (!preview || motion.matches) return;
    const bend = Math.max(-32, Math.min(32, -dx / 4));
    surface.style.setProperty("--hinge", dx < 0 ? "left center" : "right center");
    surface.style.setProperty("--bend", bend + "deg");
  });
  surface.addEventListener("pointerup", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const commit = drag.locked && Math.abs(dx) >= Math.min(56, surface.clientWidth * .14);
    const bend = parseFloat(surface.style.getPropertyValue("--bend")) || 0;
    stop();
    if (commit) advance(dx < 0 ? 1 : -1, Math.abs(bend));
  });
  surface.addEventListener("pointercancel", stop);
  // Touch starts with implicit capture on a child. Its bubbling release
  // during the transfer to the sheet must not cancel the horizontal drag.
  surface.addEventListener("lostpointercapture", event => {
    if (event.target === surface && drag?.id === event.pointerId) stop();
  });
  surface.addEventListener("pointerleave", () => { if (!drag?.locked) stop(); });
}

swipe(notebook, turn, true);
const modified = event => event.altKey || event.metaKey || event.ctrlKey || event.shiftKey;
notebook.addEventListener("keydown", event => {
  if (writing || modified(event)) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    turn(event.key === "ArrowLeft" ? -1 : 1);
  }
});

function tilt(surface) {
  let rect;
  const reset = () => {
    surface.style.removeProperty("--rx");
    surface.style.removeProperty("--ry");
    rect = null;
  };
  surface.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || motion.matches || event.buttons || surface.matches(".writing")) {
      if (rect) reset();
      return;
    }
    rect ??= surface.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    surface.style.setProperty("--ry", (x * 7).toFixed(2) + "deg");
    surface.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg");
  });
  surface.addEventListener("pointerleave", reset);
  surface.addEventListener("focusin", reset);
  motion.addEventListener("change", reset);
  window.addEventListener("resize", reset);
  window.addEventListener("scroll", reset, { passive: true });
}
tilt(notebook);
tilt(document.querySelector(".stage"));

const light = byId("light");
function toggleSky() {
  const night = document.documentElement.classList.toggle("night");
  light.setAttribute("aria-pressed", String(night));
  light.querySelector("use").setAttribute("href", "./media/icons.svg#" + (night ? "sun" : "moon"));
  document.querySelector('meta[name="theme-color"]').content = night ? "#112639" : "#cfdfeb";
}
light.onclick = () => {
  if (motion.matches || !document.startViewTransition) return toggleSky();
  const rect = light.getBoundingClientRect();
  const root = document.documentElement;
  root.style.setProperty("--light-x", rect.left + rect.width / 2 + "px");
  root.style.setProperty("--light-y", rect.top + rect.height / 2 + "px");
  // A following tap can skip the animation. The theme change still commits.
  document.startViewTransition(toggleSky).ready.catch(() => {});
};

const chapters = Array.from(document.querySelectorAll(".chapters button"));
if ("IntersectionObserver" in window) {
  const prefetch = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      for (const image of screenshots) image.loading = "eager";
      prefetch.disconnect();
    }
  }, { rootMargin: "240px" });
  prefetch.observe(byId("screens"));
}
let activeScreen = 0;
function reveal(next) {
  if (next === activeScreen) return;
  const direction = next > activeScreen ? 1 : -1;
  activeScreen = next;
  for (const [i, button] of chapters.entries()) {
    button.setAttribute("aria-pressed", String(i === activeScreen));
    screenshots[i].hidden = i !== activeScreen;
  }
  if (!motion.matches && byId("screens").animate) {
    byId("screens").getAnimations().forEach(animation => animation.cancel());
    byId("screens").animate([
      { transform: "translateZ(-24px) rotateY(" + direction * 14 + "deg)" },
      { transform: "translateZ(0) rotateY(" + -direction * 1.5 + "deg)", offset: .72 },
      { transform: "none" },
    ], { duration: 440, easing: "ease-out" });
  }
}
for (const [i, button] of chapters.entries()) {
  button.disabled = false;
  button.onclick = () => reveal(i);
  button.onkeydown = event => {
    if (modified(event) || !["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const step = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
    const next = (i + step + chapters.length) % chapters.length;
    reveal(next);
    chapters[next].focus();
  };
}
swipe(byId("screens"), step => reveal((activeScreen + step + chapters.length) % chapters.length), false);

motion.addEventListener("change", () => {
  if (motion.matches) {
    notebook.querySelector(".leaf")?.remove();
    byId("screens").getAnimations?.().forEach(animation => animation.cancel());
  }
});
