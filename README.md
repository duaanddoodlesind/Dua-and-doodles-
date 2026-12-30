# Dua and Doodles — Customer Website

Customer-facing e-commerce storefront for **Dua and Doodles** (*Paper · Prayer · Purpose*), built with pure **HTML5, CSS3, and Vanilla JavaScript (ES modules)** — zero frontend frameworks.

This storefront connects to the exact same Firebase project (`dua-and-doodles`) as the separate Admin Panel.

---

## Features Implemented

- **Brand Identity & Design System**
  - Derived from the official Dua and Doodles logo (warm cream paper canvas, subtle vertical pink notebook lines, blush pink accents, deep espresso ink `#3b1e1a`).
  - Typography inspired by playful stationery stores (*Fredoka* display headings, *Nunito* legible body text, *Lora* italic editorial labels & brand tagline).
  - Shortbread-inspired wishlist heart interaction: outlined → brief subtle pop animation (`.adding-wishlist`) → persistent filled rose heart (`aria-pressed` synced with wishlist state, no popups or modals).
  - Responsive across narrow mobile screens (320px–430px), tablets (768px–1024px), and desktop (1280px–1440px+).
- **Zero Application Browser Storage**
  - No `localStorage`, `sessionStorage`, custom cookies, or custom IndexedDB used anywhere.
  - Guest cart and wishlist live only in temporary JavaScript memory (disappear when page reloads/ends).
  - Signed-in customer data persists in Cloud Firestore under the authenticated Firebase UID and merges guest in-memory items cleanly on sign-in without duplicates.
- **Google Sign-In Only**
  - Firebase Authentication with Google provider only (no email/password, no anonymous login, no guest checkout).
  - First-time sign-in requires profile completion (Full Name + Indian Mobile Number; email prefilled & read-only from Google).
  - Multiple saved delivery addresses (add, edit, delete, set primary) under `users/{uid}/addresses/{addressId}`.
- **Catalog & Replacement Variants**
  - 5 fixed main categories: `journals-planners`, `bookmarks`, `notebooks-notepads`, `sticker-sheets`, `keychains`.
  - Dynamic seasonal/special `collections`, `banners` (flexible container ready for future banner reference adjustments), Instagram-style `highlights` + `stories` viewer, and approved-only `reviews`.
  - Product variants completely **replace** base product price, images (1–5), short description, and full description (never added together).
  - No stock tracking or out-of-stock restrictions.
- **Checkout & Manual UPI Payment**
  - Live price & shipping re-fetch from Firestore before committing orders (default shipping ₹100 from `settings/public.shippingCharge`).
  - Order saved as `status: "Pending"` and `paymentStatus: "pending_verification"` with immutable snapshots under `orders/{orderId}/items/{itemId}`.
  - Pure local JavaScript ISO/IEC 18004 QR generator (`js/vendor/qrcode.js`) — **zero external QR API services**.
  - Download QR PNG, Copy UPI ID, Open UPI app deep link, and Continue to WhatsApp with prefilled order details.
  - Payment is **never** automatically marked as paid.
- **Reviews & Cloudinary Photo Uploads**
  - Only customers with a `Delivered` order can submit a review for purchased items.
  - Photos are optional; if added, a minimum of **2 photos** is required (max 5).
  - Direct unsigned Cloudinary upload (`dyt6fwvw0`, preset `Wb_mobile_products`) with validation, progress bar, previews, and duplicate-upload protection.
  - New reviews start as `status: "pending"`, `approved: false` and remain hidden until admin approval.
- **EmailJS Notifications**
  - Sends non-blocking Admin New Order Alert (`template_fvayvfv`) after a Pending order is committed.
  - Customer Order Confirmation (`template_wgrpxwf`) is **never** sent by this storefront — it belongs solely in the Admin Panel after manual UPI payment verification.

---

## Project Structure

```text
customer-website/
  index.html
  shop.html
  product.html
  collections.html
  collection.html
  about.html
  wishlist.html
  cart.html
  checkout.html
  account.html
  orders.html
  order-details.html
  firestore.rules
  firestore.indexes.json
  css/
    tokens.css
    layout.css
    components.css
    pages.css
  js/
    config.js
    firebase.js
    state.js
    utils.js
    vendor/qrcode.js
    services/
      store.js
      auth.js
      cart.js
      wishlist.js
      orders.js
      reviews.js
      cloudinary.js
      email.js
    components/
      shell.js
      product-card.js
      story-viewer.js
      qr-panel.js
    pages/
      home.js
      shop.js
      product.js
      collections.js
      collection.js
      about.js
      wishlist.js
      cart.js
      checkout.js
      account.js
      orders.js
      order-details.js
  images/
    logo.jpg
    mascot.jpg
    favicon.png
  assets/
    category-icons.js
```

---

## Configuration

### 1. Firebase (`dua-and-doodles`)
1. Already configured in `js/config.js` and `js/firebase.js`.
2. In **Firebase Console → Authentication → Sign-in method**, enable **Google**.
3. In **Firebase Console → Authentication → Settings → Authorized domains**, add your local test host (`localhost`) and production domain (e.g., `yourusername.github.io`).
4. Ensure Firestore document `settings/public` exists with:
   - `storeName` (e.g. `"Dua and Doodles"`)
   - `announcement` (optional banner text)
   - `shippingCharge` (number, e.g. `100`)
   - `upiId` (e.g. your fixed UPI ID; falls back to `shifaimtiaz7869@okhdfcbank` from the starter archive)
   - `whatsappNumber` (e.g. `"919876543210"`)
   - `email`, `instagramUrl`, `instagramHandle`, `aboutText`, `shippingPolicy`, `returnsPolicy`, `privacyPolicy` (optional)
5. Deploy `firestore.rules` and `firestore.indexes.json`:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
   > **Important Security Note:** Review `isAdmin()` in `firestore.rules` to match how your Admin Panel grants admin rights (`admin: true` custom claim or `/admins/{uid}` document). Note that client-side Firestore order creation rules check individual item prices and shipping charge, **but cannot sum an arbitrary number of subcollection items atomically** — always verify the exact received UPI amount manually before confirming an order (or add a server-side Cloud Function later if desired).

### 2. Cloudinary
Configured in `js/config.js`:
- Cloud Name: `dyt6fwvw0`
- Upload Endpoint: `https://api.cloudinary.com/v1_1/dyt6fwvw0/image/upload`
- Unsigned Upload Preset: `Wb_mobile_products`
- No API secret is stored in frontend code.
- **Limitation:** Unsigned browser uploads do not allow secure asset deletion from the client. Removing an image in Firestore removes its website reference; delete unused assets manually in the Cloudinary dashboard or via a signed backend endpoint.

### 3. EmailJS
Configured in `js/config.js`:
- Service ID: `service_t4fqk3k`
- Admin New Order Alert Template: `template_fvayvfv`
- Customer Order Confirmation Template (Admin Panel only): `template_wgrpxwf`
- Public Key: `eGYLReEf8nP5k2z7w`
- **Verify template variable names** in your EmailJS dashboard (`order_id`, `order_date`, `date`, `customer_name`, `customer_email`, `customer_mobile`, `address`, `items`, `subtotal`, `shipping_charge`, `shipping`, `total_amount`, `total`, `status`, `payment_status`).
- **Security Note:** Public browser-side EmailJS integrations do not have server-side abuse guarantees. In your EmailJS dashboard, enable **domain allow-listing** and **rate limiting/reCAPTCHA** where supported.

---

## Adjusting Hero Banner Proportions
Because final banner reference images have not yet been supplied, hero sizing is isolated in CSS variables inside `css/tokens.css`:
```css
--hero-max-width: 1220px;
--hero-aspect-desktop: 16 / 7;
--hero-aspect-tablet: 16 / 9;
--hero-aspect-mobile: 4 / 3;
--hero-radius: 16px;
```
Update these four lines once final banner artwork dimensions are confirmed.

---

## Running Locally
Because this project uses ES modules (`type="module"`), serve it over HTTP rather than opening `index.html` via `file://`.

```bash
cd customer-website
python3 -m http.server 8080
```
Then visit `http://localhost:8080`.

---

## Deploying to GitHub Pages
1. Push the contents of `customer-website/` to a GitHub repository (separate from the Admin Panel repository).
2. In **GitHub → Settings → Pages**, select the main branch root (`/`).
3. Add the resulting `https://<user>.github.io` domain to **Firebase Authorized Domains** and **EmailJS Allowed Origins**.

---

## Quality Assurance Notes
- **Verified locally (static & runtime checks):** No `localStorage`/`sessionStorage`/`cookie` usage, all JS modules pass syntax/import checks, local QR matrix encoder verified, all 12 HTML pages verified across mobile (320px–430px), tablet (768px–1024px), and desktop (1280px–1440px) viewports in headless check.
- **Requires live Firebase/Console/real-device testing:** Live Google Sign-In popup/redirect flow on your authorized domain, writing real Firestore documents against deployed `firestore.rules`, scanning the generated UPI QR with Google Pay / PhonePe / Paytm, Cloudinary upload preset permissions, and verifying EmailJS inbox delivery & template variable mapping.
