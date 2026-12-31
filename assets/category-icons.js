/**
 * Minimal cohesive line-art SVG icons for Dua and Doodles.
 * Consistent stroke weight (1.75px) matching the hand-drawn brand aesthetic.
 */

export const CATEGORY_ICONS = {
  "journals-planners": `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="9" y="6" width="22" height="28" rx="3" fill="#ffffff"/>
    <path d="M14 6v28"/>
    <path d="M18.5 14h8M18.5 19h8M18.5 24h5"/>
    <path d="M6.5 11h4M6.5 16h4M6.5 21h4M6.5 26h4"/>
    <path d="M26 29.5c.6-1 2.2-1 2.8 0 .6 1-.3 2.1-1.4 2.8-1.1-.7-2-1.8-1.4-2.8z" fill="#f7d6df" stroke="none"/>
  </svg>`,

  bookmarks: `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M13 6h14v27l-7-5-7 5V6z" fill="#ffffff"/>
    <circle cx="20" cy="12" r="2" fill="#f7d6df"/>
    <path d="M17 19h6M17 23h6"/>
    <path d="M20 5v2"/>
  </svg>`,

  "notebooks-notepads": `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="8" y="9" width="24" height="25" rx="2.5" fill="#ffffff"/>
    <path d="M8 14h24"/>
    <path d="M14 6v6M20 6v6M26 6v6"/>
    <path d="M13 20h14M13 25h10M13 29h6" stroke="#c78295"/>
  </svg>`,

  "sticker-sheets": `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9 7h22v19l-7 7H9V7z" fill="#ffffff"/>
    <path d="M24 26h7l-7 7v-7z" fill="#f7d6df"/>
    <circle cx="16" cy="15" r="3" fill="#f7d6df"/>
    <path d="M23.5 13l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3 1-2z" fill="#fceef2"/>
    <path d="M13 23h7"/>
  </svg>`,

  keychains: `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="20" cy="11" r="5"/>
    <path d="M20 16v4"/>
    <path d="M13 25a7 7 0 0 1 14 0c0 4.5-3.5 7.5-7 9-3.5-1.5-7-4.5-7-9z" fill="#f7d6df"/>
    <path d="M18 24.5h4M20 22.5v4" stroke="#3b1e1a"/>
  </svg>`,

  cards: `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 9l15-3 3 23-15 3z" fill="#f7d6df"/>
    <rect x="9" y="10" width="18" height="23" rx="2" fill="#ffffff"/>
    <path d="M14.5 18c.8-1.4 2.8-1.4 3.5 0 .7-1.4 2.7-1.4 3.5 0 1 1.8-.8 3.7-3.5 5.4-2.7-1.7-4.5-3.6-3.5-5.4z" fill="#f7d6df" stroke="none"/>
  </svg>`,
};

export const UI_ICONS = {
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`,
  heart: `<svg class="heart-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M12 20.4s-7.4-4.7-9.5-9.1C.8 7.8 3.2 4 6.9 4c2.1 0 3.7 1.1 5.1 2.8C13.4 5.1 15 4 17.1 4c3.7 0 6.1 3.8 4.4 7.3-2.1 4.4-9.5 9.1-9.5 9.1z"/></svg>`,
  heartFilled: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.2s-7.2-4.6-9.5-8.9C.7 8.9 2.7 4.4 6.9 4.4c2.1 0 3.7 1.1 5.1 2.9 1.4-1.8 3-2.9 5.1-2.9 4.2 0 6.2 4.5 4.4 7.9-2.3 4.3-9.5 8.9-9.5 8.9z"/></svg>`,
  bag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 6 9 12 15 18"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2.5 14.9 8.6 21.6 9.5 16.7 14.2 17.9 20.9 12 17.6 6.1 20.9 7.3 14.2 2.4 9.5 9.1 8.6 12 2.5"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="10" x2="12" y2="16"/><circle cx="12" cy="7" r="0.7" fill="currentColor"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><polyline points="7 11 12 16 17 11"/><path d="M5 20h14"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/></svg>`,
  instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z"/></svg>`,
  squiggle: `<svg class="footer-squiggle" viewBox="0 0 200 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 15c10-12 22-8 20 0-2 7-10 4-6-3 5-9 30-10 38-2 8 8-2 14-6 6-4-8 20-12 40-3 20 9 38-12 46-4 5 5-1 13-6 7-5-6 18-13 56-4"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>`,
};
