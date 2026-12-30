// V2 visual effects only: tap hearts and scroll reveal. No business logic.
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.9 1.1 5.4 3.1 1.500-2 3.3-3.1 5.400-3.100 3.600 0 5.700 3.800 4.200 7.200C19.500 16.400 12 21 12 21z"/></svg>';

function popHeart(x, y) {
  const el = document.createElement("span");
  el.className = "fx-heart";
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.innerHTML = HEART;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 700);
}

if (!calm) {
  // touchend also fires after a swipe; mouse clicks use pointerup
  document.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0];
    popHeart(t.clientX, t.clientY);
  }, { passive: true });
  document.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse" && e.button === 0) popHeart(e.clientX, e.clientY);
  });
}

if (!calm && "IntersectionObserver" in window) {
  const SEL = ".section-header,.category-card,.product-card,.collection-card,.review-card,.brand-intro-grid";
  const seen = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      io.unobserve(e.target);
      e.target.style.animationDelay = `${Math.min(i, 5) * 60}ms`;
      e.target.classList.replace("fx-wait", "fx-in");
      e.target.addEventListener("animationend", () => e.target.classList.remove("fx-in"), { once: true });
    });
  }, { threshold: 0.08 });
  const scan = () => document.querySelectorAll(SEL).forEach((el) => {
    if (seen.has(el)) return;
    seen.add(el);
    el.classList.add("fx-wait");
    io.observe(el);
  });
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
}

// Soft fade when a highlight story image changes
document.addEventListener("load", (e) => {
  if (!calm && e.target.id === "story-main-img") e.target.animate([{ opacity: 0 }, { opacity: 1 }], 280);
}, true);
