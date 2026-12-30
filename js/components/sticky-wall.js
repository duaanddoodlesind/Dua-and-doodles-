// Little Notes Wall: static quotes, drag to rearrange. No backend, no storage.
// Edit the quotes here: [text, source (can be empty), colour]
const NOTES = [
  ["So which of the favours of your Lord would you deny?", "Qur’an 55:13", "#f7d6df"],
  ["Alhamdulillah for the little things", "", "#fff3c4"],
  ["Running on duas & coffee", "", "#fceef2"],
  ["Indeed, with hardship comes ease.", "Qur’an 94:6", "#f2c0cf"],
  ["Set your niyyah, then start your page", "", "#ffffff"],
  ["Paper · Prayer · Purpose", "Dua and Doodles", "#f7d6df"],
  ["Small, sincere steps, one day at a time", "", "#fff3c4"],
];

// Start positions as [x, y] fractions of the free space, one list per screen size
const LAYOUTS = {
  5: [[0.03, 0.04], [0.97, 0.13], [0.45, 0.45], [0.02, 0.86], [0.96, 0.95]],
  6: [[0.03, 0.06], [0.5, 0.14], [0.97, 0.05], [0.05, 0.9], [0.52, 0.82], [0.95, 0.92]],
  7: [[0.02, 0.07], [0.34, 0.2], [0.66, 0.05], [0.98, 0.22], [0.14, 0.88], [0.5, 0.76], [0.84, 0.91]],
};
const TILTS = [-5, 4, -2, 5, -4, 3, -3];

const wall = document.getElementById("note-wall");
let top = 1;
let shown = 0;

const clamp = (v) => Math.min(1, Math.max(0, v));
const countFor = () => (window.innerWidth < 600 ? 5 : window.innerWidth < 1000 ? 6 : 7);

// Percent + calc keeps every note inside the wall at any width
function place(note, x, y) {
  note.dataset.x = x;
  note.dataset.y = y;
  const size = note.offsetWidth;
  note.style.left = `${x * (wall.clientWidth - size)}px`;
  note.style.top = `${y * (wall.clientHeight - size - 10) + 10}px`;
}

function makeDraggable(note) {
  let grab = null;

  note.addEventListener("pointerdown", (e) => {
    grab = { x: e.clientX - note.offsetLeft, y: e.clientY - note.offsetTop };
    note.setPointerCapture(e.pointerId);
    note.classList.remove("is-moving");
    note.classList.add("is-held");
    note.style.zIndex = ++top;
  });

  note.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const freeX = wall.clientWidth - note.offsetWidth;
    const freeY = wall.clientHeight - note.offsetHeight - 10;
    place(note, clamp((e.clientX - grab.x) / freeX), clamp((e.clientY - grab.y - 10) / freeY));
  });

  const drop = (e) => {
    grab = null;
    note.classList.remove("is-held");
    e.stopPropagation(); // stops the site's tap-heart effect while dragging
  };
  note.addEventListener("pointerup", drop);
  note.addEventListener("pointercancel", drop);
  note.addEventListener("touchend", (e) => e.stopPropagation(), { passive: true });

  note.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key];
    if (!step) return;
    e.preventDefault();
    note.style.zIndex = ++top;
    place(note, clamp(+note.dataset.x + step[0]), clamp(+note.dataset.y + step[1]));
  });
}

function build() {
  shown = countFor();
  wall.textContent = "";
  NOTES.slice(0, shown).forEach(([text, source, colour], i) => {
    const note = document.createElement("div");
    note.className = "note";
    note.tabIndex = 0;
    note.style.setProperty("--note-bg", colour);
    note.style.setProperty("--tilt", `${TILTS[i]}deg`);
    note.append(Object.assign(document.createElement("span"), { textContent: text }));
    if (source) note.append(Object.assign(document.createElement("small"), { textContent: source }));
    wall.append(note);
    place(note, ...LAYOUTS[shown][i]);
    makeDraggable(note);
  });
}

function shuffle() {
  const spots = [...LAYOUTS[shown]].sort(() => Math.random() - 0.5);
  [...wall.children].forEach((note, i) => {
    note.classList.add("is-moving");
    place(note, ...spots[i]);
  });
}

if (wall) {
  build();
  document.getElementById("wall-shuffle")?.addEventListener("click", shuffle);
  window.addEventListener("resize", () => {
    if (countFor() !== shown) return build();
    [...wall.children].forEach((n) => place(n, +n.dataset.x, +n.dataset.y));
  });
}
