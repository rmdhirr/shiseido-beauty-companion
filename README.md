# SHISEIDO BEAUTY COMPANION — #CantikGakHarusSama

A responsive, browser-based campaign prototype for Vintage Girls. This is an independent concept, not an official Shiseido website or production service.

## What this revision changes

- **One guided pipeline:** name → age range → city/region (optional) → daily activity → in-page 3D avatar creator → skincare preferences → makeup preferences → completion.
- **No separate avatar tab, window or popup:** the avatar editor is part of the same application view. There is no external avatar-maker handoff.
- **Cute, lightweight 3D character:** the avatar is procedurally assembled from low-poly Three.js primitives. The base model is not a downloaded GLB/VRM asset. It is intentionally small, adjustable and animated with idle bobbing, a subtle arm motion and blinking.
- **Mouldable customisation:** face width, head size, body proportions and eye size, plus skin/hair/eye/outfit/lip/blush colours, hairstyle, glasses and earrings.
- **Skincare and makeup as separate saved journeys:** each is a one-question-at-a-time flow. Completed answers can be revisited and changed from the permanent menu.
- **Persistent, stable navigation:** fixed-height header and horizontal menu, with responsive layouts from phones and tablets through desktop and large TV/4K screens.
- **Bahasa Indonesia by default**, with an English switch.
- **Light and dark themes**, gradient surfaces, animated transitions and a compact gamification layer (XP, badges and progress).
- **Palette Studio:** hue, saturation, lightness and alpha controls, with saved palettes.
- **Product Cabinet:** 14 Shiseido catalogue entries with real product-packshot image URLs and image-source links. Product data is a retailer snapshot, not live inventory; photos are not represented as brand-approved campaign assets.
- **Shareable outputs:** local PNG Beauty Passport and optional short WebM video where supported by the browser.
- **Local-first saving:** profile, quiz responses, avatar settings, palette, badges and saved products live in localStorage. No login or backend is required.

## Run locally

Use a local HTTP server (not `file://`):

```bash
cd beauty-companion-prototype
python -m http.server 8000
```

Open <http://localhost:8000> in a modern browser. Three.js is loaded from jsDelivr, and product photos are loaded from their linked image hosts, so those features require an internet connection. If Three.js cannot load, the rest of the application remains available and the avatar editor displays a fallback message.

## Deploy to GitHub Pages

1. Create a repository.
2. Upload the **contents** of this folder to the repository root. `index.html`, `app.js`, `products.js` and `.nojekyll` should be at the root.
3. Open **Settings → Pages**.
4. Choose **Deploy from a branch**, then select `main` and `/(root)`.
5. Save and use the HTTPS URL provided by GitHub Pages.

Updates require a commit/push to the publishing branch. The page is public when deployed as a public GitHub Pages site; do not add secrets or personal data to the repository.

## Local data and privacy

- No account, backend or cloud sync.
- No face photo upload, camera access, facial recognition or photo-based analysis.
- Skin tone is only used to colour the manually customised avatar. It is not scored or used to rank beauty or match products.
- All answers are self-reported preferences. Product matching is deterministic and non-clinical; it is not a skin diagnosis, shade recommendation or ingredient-safety assessment.
- Browser storage is device/browser-specific. Clearing site data removes the profile and saved preferences.

## Product photography

Product names, retailer price snapshots and packshot links are in `products.js`. Each card credits the image source. Some photos are from Shiseido regional websites and some from third-party retailers. They are hotlinked rather than bundled; URLs may change or block hotlinking. Confirm product variants, prices, stock and image-use permissions before public/commercial use. Obtain brand approval for any Shiseido campaign use.

## Technical notes

- Static HTML/CSS/JavaScript modules.
- Three.js is the only 3D runtime dependency; no avatar-editor iframe, popup or new tab.
- Avatar geometry is procedurally created from spheres and other low-poly primitives and rebuilt when customisation changes.
- Theme, language, current pipeline step and completed sections are persisted locally.
- PNG and WebM exports are generated in-browser; WebM availability depends on MediaRecorder support.

## Campaign identity

**#CantikGakHarusSama**  
**Beda Wajah, Sama Berharganya.**  
Different faces. Equal beauty.
