/**
 * About page controller — populates authentic store copy & contacts from settings/public
 * without inventing brand history.
 */
import { state } from "../state.js";
import { esc, sanitizeWhatsAppNumber } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell } from "../components/shell.js";

async function initAbout() {
  await bootShell();
  const aboutEl = document.getElementById("about-story-text");
  const contactEl = document.getElementById("about-contact-card");
  const s = state.settings || {};

  if (aboutEl && (s.aboutText || s.brandIntro)) {
    aboutEl.textContent = String(s.aboutText || s.brandIntro).trim();
  }

  if (contactEl) {
    const lines = [];
    const wa = sanitizeWhatsAppNumber(s.whatsappNumber || "");
    if (wa) lines.push(`<a class="btn btn-secondary btn-sm" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">${UI_ICONS.phone}<span>WhatsApp: +${esc(wa)}</span></a>`);
    if (s.email || s.contactEmail) {
      const email = String(s.email || s.contactEmail).trim();
      lines.push(`<a class="btn btn-secondary btn-sm" href="mailto:${esc(email)}">${UI_ICONS.mail}<span>${esc(email)}</span></a>`);
    }
    if (s.instagram || s.instagramUrl) {
      const ig = String(s.instagramUrl || s.instagram).trim();
      const igUrl = ig.startsWith("http") ? ig : `https://instagram.com/${ig.replace(/^@/, "")}`;
      lines.push(`<a class="btn btn-secondary btn-sm" href="${esc(igUrl)}" target="_blank" rel="noopener">${UI_ICONS.instagram}<span>Instagram</span></a>`);
    }
    contactEl.innerHTML = lines.length
      ? `<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">${lines.join("")}</div>`
      : `<p class="field-hint">Contact links will appear here once updated in store settings.</p>`;
  }
}

initAbout();
