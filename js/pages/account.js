/**
 * Customer Account page controller — Profile editing, Multiple Saved Addresses CRUD,
 * Quick links to Cart, Wishlist, and Orders.
 */
import { state, subscribeState } from "../state.js";
import { esc, showToast } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell, openLoginModal } from "../components/shell.js";
import {
  saveCustomerProfile,
  saveAddress,
  deleteAddress,
  setPrimaryAddress,
  logoutUser,
} from "../services/auth.js";

let editingAddressId = null;
let showingAddrForm = false;

async function initAccount() {
  const root = document.getElementById("account-root");
  await bootShell();

  const render = () => {
    if (!state.user) {
      root.innerHTML = `<div class="empty-state" style="max-width:520px;margin-inline:auto">
        <div class="empty-state-icon">${UI_ICONS.user}</div>
        <h2>Your Dua and Doodles Account</h2>
        <p>Sign in with Google to view your profile, saved addresses, wishlist, cart, and order history.</p>
        <button type="button" class="btn btn-primary" id="acct-signin-btn">Sign in with Google</button>
      </div>`;
      root.querySelector("#acct-signin-btn").onclick = () => openLoginModal();
      return;
    }

    const editingAddr = editingAddressId
      ? state.addresses.find((a) => a.id === editingAddressId) || null
      : null;

    const addressesHtml = state.addresses.length
      ? `<div class="address-grid">${state.addresses
          .map(
            (a) => `<div class="address-card ${a.isPrimary ? "is-selected" : ""}">
              <div class="address-card-head">
                <strong>${esc(a.recipientName)}</strong>
                ${a.isPrimary ? `<span class="tag-badge tag-badge--blush">Primary</span>` : ""}
              </div>
              <div style="color:var(--ink-secondary)">
                ${esc(a.house)}, ${esc(a.street)}${a.landmark ? `, ${esc(a.landmark)}` : ""}<br>
                ${esc(a.city)}, ${esc(a.state)} — ${esc(a.pin)}<br>
                ${esc(a.country || "India")}
              </div>
              <div class="field-hint">Mobile: ${esc(a.mobile)}</div>
              <div class="address-card-actions">
                ${!a.isPrimary ? `<button type="button" class="btn btn-secondary btn-sm" data-set-primary="${esc(a.id)}">Set Primary</button>` : ""}
                <button type="button" class="btn btn-ghost btn-sm" data-edit-addr="${esc(a.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-addr="${esc(a.id)}">Delete</button>
              </div>
            </div>`
          )
          .join("")}</div>`
      : `<p class="field-hint">No saved addresses yet. Add one below for faster checkout.</p>`;

    root.innerHTML = `
      <div class="account-tabs">
        <a href="account.html" class="chip is-active">Profile &amp; Addresses</a>
        <a href="orders.html" class="chip">My Orders</a>
        <a href="wishlist.html" class="chip">Wishlist</a>
        <a href="cart.html" class="chip">Cart</a>
        <button type="button" class="chip" id="acct-logout-btn" style="margin-left:auto">Sign out</button>
      </div>

      <div class="split-layout">
        <section class="panel" style="display:grid;gap:14px">
          <div style="display:flex;align-items:center;gap:12px">
            ${
              state.user.photoURL
                ? `<img src="${esc(state.user.photoURL)}" alt="" width="52" height="52" style="border-radius:50%;border:1.5px solid var(--border-blush)" referrerpolicy="no-referrer">`
                : `<div class="empty-state-icon">${UI_ICONS.user}</div>`
            }
            <div>
              <h2 style="font-size:var(--text-xl)">Profile Details</h2>
              <p class="field-hint">Signed in with Google</p>
            </div>
          </div>

          <form id="acct-profile-form" style="display:grid;gap:12px">
            <div class="field">
              <label for="p-email">Email address</label>
              <input id="p-email" class="input" type="email" value="${esc(state.user.email || "")}" readonly>
              <span class="field-hint">Retrieved from Google Authentication and cannot be edited.</span>
            </div>
            <div class="field">
              <label for="p-name">Full name <span class="req">*</span></label>
              <input id="p-name" class="input" required minlength="2" value="${esc(state.profile?.fullName || state.user.displayName || "")}">
            </div>
            <div class="field">
              <label for="p-mobile">Mobile number <span class="req">*</span></label>
              <input id="p-mobile" class="input" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" required value="${esc(state.profile?.mobile || "")}" placeholder="10-digit Indian mobile number">
            </div>
            <div id="acct-profile-err" class="field-error" hidden></div>
            <button type="submit" class="btn btn-primary" style="width:fit-content">Save Profile</button>
          </form>
        </section>

        <section class="panel" style="display:grid;gap:14px">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <h2 style="font-size:var(--text-xl)">Saved Addresses</h2>
            <button type="button" class="btn btn-secondary btn-sm" id="add-new-addr-btn">
              ${showingAddrForm && !editingAddressId ? "Cancel" : "+ Add Address"}
            </button>
          </div>

          ${addressesHtml}

          ${
            showingAddrForm
              ? `<form id="acct-addr-form" style="display:grid;gap:10px;padding-top:14px;border-top:1px solid var(--border-blush)">
                  <h3 style="font-size:var(--text-lg)">${editingAddr ? "Edit Address" : "New Delivery Address"}</h3>
                  <div class="form-grid-2">
                    <div class="field"><label for="a-name">Recipient name <span class="req">*</span></label><input id="a-name" class="input" required value="${esc(editingAddr?.recipientName || state.profile?.fullName || "")}"></div>
                    <div class="field"><label for="a-mobile">Mobile number <span class="req">*</span></label><input id="a-mobile" class="input" type="tel" maxlength="10" pattern="[6-9][0-9]{9}" required value="${esc(editingAddr?.mobile || state.profile?.mobile || "")}"></div>
                  </div>
                  <div class="field"><label for="a-house">House / flat / building <span class="req">*</span></label><input id="a-house" class="input" required value="${esc(editingAddr?.house || "")}"></div>
                  <div class="field"><label for="a-street">Street / area <span class="req">*</span></label><input id="a-street" class="input" required value="${esc(editingAddr?.street || "")}"></div>
                  <div class="field"><label for="a-landmark">Landmark (optional)</label><input id="a-landmark" class="input" value="${esc(editingAddr?.landmark || "")}"></div>
                  <div class="form-grid-2">
                    <div class="field"><label for="a-city">City <span class="req">*</span></label><input id="a-city" class="input" required value="${esc(editingAddr?.city || "")}"></div>
                    <div class="field"><label for="a-state">State <span class="req">*</span></label><input id="a-state" class="input" required value="${esc(editingAddr?.state || "")}"></div>
                  </div>
                  <div class="form-grid-2">
                    <div class="field"><label for="a-pin">PIN code <span class="req">*</span></label><input id="a-pin" class="input" inputmode="numeric" maxlength="6" pattern="[1-9][0-9]{5}" required value="${esc(editingAddr?.pin || "")}"></div>
                    <div class="field"><label for="a-country">Country</label><input id="a-country" class="input" value="India" readonly></div>
                  </div>
                  <label style="display:inline-flex;align-items:center;gap:8px;font-size:var(--text-sm);cursor:pointer">
                    <input type="checkbox" id="a-primary" ${editingAddr?.isPrimary || state.addresses.length === 0 ? "checked" : ""}> Make this my primary address
                  </label>
                  <div id="acct-addr-err" class="field-error" hidden></div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button type="submit" class="btn btn-primary">${editingAddr ? "Update Address" : "Save Address"}</button>
                    <button type="button" class="btn btn-ghost" id="cancel-addr-form">Cancel</button>
                  </div>
                </form>`
              : ""
          }
        </section>
      </div>
    `;

    root.querySelector("#acct-logout-btn")?.addEventListener("click", async () => {
      await logoutUser();
      window.location.href = "index.html";
    });

    root.querySelector("#acct-profile-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = root.querySelector("#acct-profile-err");
      errEl.hidden = true;
      try {
        await saveCustomerProfile({
          fullName: root.querySelector("#p-name").value,
          mobile: root.querySelector("#p-mobile").value,
        });
        showToast("Profile updated");
      } catch (err) {
        errEl.textContent = err.message || "Could not update profile.";
        errEl.hidden = false;
      }
    });

    root.querySelector("#add-new-addr-btn")?.addEventListener("click", () => {
      if (showingAddrForm && !editingAddressId) {
        showingAddrForm = false;
      } else {
        editingAddressId = null;
        showingAddrForm = true;
      }
      render();
    });

    root.querySelector("#cancel-addr-form")?.addEventListener("click", () => {
      editingAddressId = null;
      showingAddrForm = false;
      render();
    });

    root.querySelectorAll("[data-edit-addr]").forEach((btn) => {
      btn.onclick = () => {
        editingAddressId = btn.dataset.editAddr;
        showingAddrForm = true;
        render();
      };
    });

    root.querySelectorAll("[data-set-primary]").forEach((btn) => {
      btn.onclick = async () => {
        await setPrimaryAddress(btn.dataset.setPrimary);
        showToast("Primary address updated");
        render();
      };
    });

    root.querySelectorAll("[data-del-addr]").forEach((btn) => {
      btn.onclick = async () => {
        if (!window.confirm("Delete this saved address?")) return;
        await deleteAddress(btn.dataset.delAddr);
        showToast("Address deleted");
        render();
      };
    });

    root.querySelector("#acct-addr-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = root.querySelector("#acct-addr-err");
      errEl.hidden = true;
      try {
        await saveAddress(
          {
            recipientName: root.querySelector("#a-name").value,
            mobile: root.querySelector("#a-mobile").value,
            house: root.querySelector("#a-house").value,
            street: root.querySelector("#a-street").value,
            landmark: root.querySelector("#a-landmark").value,
            city: root.querySelector("#a-city").value,
            state: root.querySelector("#a-state").value,
            pin: root.querySelector("#a-pin").value,
            country: "India",
            isPrimary: root.querySelector("#a-primary").checked,
          },
          editingAddressId
        );
        editingAddressId = null;
        showingAddrForm = false;
        showToast("Address saved");
        render();
      } catch (err) {
        errEl.textContent = err.message || "Could not save address.";
        errEl.hidden = false;
      }
    });
  };

  subscribeState((evt) => {
    if (evt === "auth" || evt === "profile") render();
  });
  render();
}

initAccount();
