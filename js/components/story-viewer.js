/**
 * Accessible Instagram-style Story Viewer for Highlights.
 */
import { esc, optimizeImageUrl } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";

const STORY_DURATION_MS = 5500;
let viewerEl = null;
let stories = [];
let highlightMeta = null;
let currentIndex = 0;
let timer = null;
let rafId = null;
let startedAt = 0;

function ensureViewerDom() {
  if (viewerEl) return viewerEl;
  viewerEl = document.createElement("div");
  viewerEl.className = "story-viewer";
  viewerEl.id = "story-viewer";
  viewerEl.hidden = true;
  viewerEl.setAttribute("role", "dialog");
  viewerEl.setAttribute("aria-modal", "true");
  viewerEl.setAttribute("aria-label", "Highlight story viewer");

  viewerEl.innerHTML = `
    <div class="story-stage">
      <div class="story-progress" id="story-progress"></div>
      <div class="story-header">
        <div class="story-header-meta">
          <img id="story-cover-thumb" src="images/mascot.jpg" alt="">
          <span id="story-highlight-title">Highlight</span>
        </div>
        <button type="button" class="story-close" id="story-close-btn" aria-label="Close story">${UI_ICONS.close}</button>
      </div>
      <img id="story-main-img" class="story-image" src="" alt="">
      <button type="button" class="story-tap-left" id="story-tap-prev" aria-label="Previous story"></button>
      <button type="button" class="story-tap-right" id="story-tap-next" aria-label="Next story"></button>
      <p class="story-caption" id="story-caption" hidden></p>
    </div>
    <button type="button" class="story-nav-btn story-nav-btn--prev" id="story-prev-btn" aria-label="Previous story">${UI_ICONS.chevronLeft}</button>
    <button type="button" class="story-nav-btn story-nav-btn--next" id="story-next-btn" aria-label="Next story">${UI_ICONS.chevronRight}</button>
  `;

  document.body.appendChild(viewerEl);

  viewerEl.querySelector("#story-close-btn").onclick = closeStoryViewer;
  viewerEl.querySelector("#story-tap-prev").onclick = () => stepStory(-1);
  viewerEl.querySelector("#story-prev-btn").onclick = () => stepStory(-1);
  viewerEl.querySelector("#story-tap-next").onclick = () => stepStory(1);
  viewerEl.querySelector("#story-next-btn").onclick = () => stepStory(1);
  viewerEl.addEventListener("click", (e) => {
    if (e.target === viewerEl) closeStoryViewer();
  });

  document.addEventListener("keydown", (e) => {
    if (!viewerEl || viewerEl.hidden) return;
    if (e.key === "Escape") closeStoryViewer();
    else if (e.key === "ArrowRight") stepStory(1);
    else if (e.key === "ArrowLeft") stepStory(-1);
  });

  return viewerEl;
}

function clearTimers() {
  if (timer) clearTimeout(timer);
  if (rafId) cancelAnimationFrame(rafId);
  timer = null;
  rafId = null;
}

function renderStoryFrame() {
  clearTimers();
  const s = stories[currentIndex];
  if (!s) return closeStoryViewer();

  const imgEl = viewerEl.querySelector("#story-main-img");
  const capEl = viewerEl.querySelector("#story-caption");
  const progEl = viewerEl.querySelector("#story-progress");

  const src = optimizeImageUrl(s.image || s.imageUrl || s.mediaUrl, 960, "images/logo.jpg");
  imgEl.src = src;
  imgEl.alt = s.caption || highlightMeta?.title || "Story image";

  const caption = String(s.caption || s.text || "").trim();
  capEl.textContent = caption;
  capEl.hidden = !caption;

  progEl.innerHTML = stories
    .map(
      (_, i) =>
        `<div class="story-progress-track"><div class="story-progress-fill" data-fill="${i}" style="width:${i < currentIndex ? "100" : "0"}%"></div></div>`
    )
    .join("");

  startedAt = performance.now();
  const activeFill = progEl.querySelector(`[data-fill="${currentIndex}"]`);

  const tick = (now) => {
    const pct = Math.min(100, ((now - startedAt) / STORY_DURATION_MS) * 100);
    if (activeFill) activeFill.style.width = `${pct}%`;
    if (pct < 100) rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
  timer = setTimeout(() => stepStory(1), STORY_DURATION_MS);
}

function stepStory(delta) {
  const next = currentIndex + delta;
  if (next < 0) {
    currentIndex = 0;
    renderStoryFrame();
    return;
  }
  if (next >= stories.length) {
    closeStoryViewer();
    return;
  }
  currentIndex = next;
  renderStoryFrame();
}

export function openStoryViewer(highlight, storyList) {
  if (!Array.isArray(storyList) || storyList.length === 0) return;
  ensureViewerDom();
  highlightMeta = highlight;
  stories = storyList;
  currentIndex = 0;

  viewerEl.querySelector("#story-highlight-title").textContent = highlight?.title || "Highlight";
  viewerEl.querySelector("#story-cover-thumb").src = optimizeImageUrl(
    highlight?.coverImage || highlight?.image,
    120,
    "images/mascot.jpg"
  );

  viewerEl.hidden = false;
  document.body.style.overflow = "hidden";
  renderStoryFrame();
  viewerEl.querySelector("#story-close-btn").focus();
}

export function closeStoryViewer() {
  clearTimers();
  if (!viewerEl) return;
  viewerEl.hidden = true;
  document.body.style.overflow = "";
}
