# SHISEIDO BEAUTY COMPANION — #CantikGakHarusSama

A responsive, browser-based campaign prototype for Vintage Girls. This is an independent concept, not an official Shiseido website or production service.

## What this revision changes

- **One integrated journey:** name → age range → optional city/region → daily activity → real 3D face/bust customisation → skincare preference quiz → makeup identity quiz → Beauty Passport.
- **Question-first quiz layout:** each question sits above the interactive 3D model; answer cards sit below. Several questions allow multiple selections.
- **Real authored 3D human assets:** the rounded, sphere-built placeholder has been removed. The app uses HumanForge's MakeHuman/MPFB-based human mesh and asset package, with 200 morph targets in the selected v0.5.0 asset manifest.
- **Face-centred customisation:** face shape, head proportions, eyes, brows, nose, lips/mouth, skin tone, hair and headwear controls are generated from HumanForge's editor schema. The model is framed as a portrait bust, can be rotated by dragging, and has a real rigged human mesh.
- **Inclusive asset selection:** the source package includes multiple skin-texture families and tones, a range of hairstyles (including textured hair and braids), and headwear options such as hijab and al-amira. The available options depend on the version-pinned asset manifest.
- **Before/preview modes:** toggle the baseline face, a skincare appearance simulation, and a makeup preview on the same 3D model. The skincare simulation adjusts surface roughness and lightly blends high-frequency texture variation. It deliberately preserves the chosen base skin tone; it does not whiten or recolour the skin.
- **Makeup overlays:** makeup preview uses facial decals for selected eye, cheek and lip areas. The controls are illustrative look previews, not product shade matching.
- **Profile-style result:** the final Beauty Passport combines a shareable card with separate skincare and makeup signatures, a summary analysis, and expandable in-depth analysis for each.
- **No separate avatar tab/window/popup:** Three.js and HumanForge run inside the current page. The avatar is integrated in the pipeline, the avatar editor, the quiz previews, and the results page.
- **Saved and editable sections:** profile, avatar, skincare and makeup data are stored locally. After completion, every section remains accessible in the navigation and can be revisited.
- **Responsive and accessible presentation:** portrait-oriented face previews reflow for phones, tablets, desktop and large screens; navigation has a fixed layout, language is Bahasa Indonesia by default with English available, and light/dark themes are included.
- **Gamification:** XP, badges, section progress and saved preferences.
- **Palette Studio:** hue, saturation, lightness and alpha controls, with saved palettes.
- **Product Cabinet:** 14 Shiseido catalogue entries with real product-packshot image URLs and image-source links. Product data is a retailer snapshot, not live inventory; photos are not represented as brand-approved campaign assets.
- **Shareable outputs:** local PNG Beauty Passport and optional short WebM video where supported by the browser.

## 3D model, SDK and asset loading

This build uses:

- **HumanForge SDK:** `humanforge@0.9.0`, loaded as an ES module from `https://esm.sh/humanforge@0.9.0/human?external=three`.
- **Human asset package:** HumanForge's `v0.5.0` MakeHuman/MPFB asset bundle, loaded from `https://cdn.jsdelivr.net/gh/abdulrehman043/humanforge@v0.5.0/assets/human`.
- **Three.js:** `0.186.0`, with the matching examples/addons path for the face makeup decals.

The HumanForge SDK code is MIT-licensed. The base human mesh, morph targets, rig, skins, hair and listed garments are identified by HumanForge as CC0 1.0 MakeHuman/MPFB/community assets. See [THIRD_PARTY_ASSETS.md](THIRD_PARTY_ASSETS.md) for attribution and licensing notes.

**The 3D binary asset pack is not copied into this ZIP.** It is loaded from the pinned jsDelivr GitHub release at runtime, and the SDK module is loaded from esm.sh. This keeps the application download small, but the 3D experience requires an internet connection and the external hosts to remain available. The app itself stays on one page; no external avatar-maker site is opened.

## Run locally

Use a local HTTP server (not `file://`):

```bash
cd beauty-companion-prototype
python -m http.server 8000
```

Open <http://localhost:8000> in a modern browser. The application loads Three.js, HumanForge and the 3D assets from their pinned CDN URLs. Product photos are loaded from their linked image hosts. If those hosts cannot be reached, the rest of the application remains available, but the live 3D face or product photos may not load.

## Deploy to GitHub Pages

1. Create a repository.
2. Upload the **contents** of this folder to the repository root. `index.html`, `app.js`, `products.js`, `THIRD_PARTY_ASSETS.md` and `.nojekyll` should be at the root.
3. Open **Settings → Pages**.
4. Choose **Deploy from a branch**, then select `main` and `/(root)`.
5. Save and use the HTTPS URL provided by GitHub Pages.

Updates require a commit/push to the publishing branch. The page is public when deployed as a public GitHub Pages site; do not add secrets or personal data to the repository.

## Local data and privacy

- No account, backend or cloud sync.
- No face photo upload, camera access, facial recognition or photo-based analysis is used. The 3D face is assembled from a manually selected model and controls.
- Skin tone is used only to represent the manually selected avatar appearance. It is not scored or used to rank beauty or match products.
- Skincare and makeup answers are self-reported preferences. The skincare preview is an artistic surface/finish simulation; it is not a medical prediction, skin diagnosis or guaranteed product result.
- Product matching is deterministic and non-clinical; it is not a shade-matching service or ingredient-safety assessment.
- Browser storage is device/browser-specific. Clearing site data removes the profile and saved preferences.

## Product photography

Product names, retailer price snapshots and packshot links are in `products.js`. Each card credits the image source. Some photos are from Shiseido regional websites and some from third-party retailers. They are hotlinked rather than bundled; URLs may change or block hotlinking. Confirm product variants, prices, stock and image-use permissions before public/commercial use. Obtain brand approval for any Shiseido campaign use.

## Technical notes and current limitations

- Static HTML/CSS/JavaScript modules. No login, backend, AI model or face-photo upload.
- The human model and the editor controls are integrated into the current page; no iframe, popup or new tab is used.
- The face is a real MakeHuman/MPFB-derived mesh with morph-driven facial customisation. It is not a freehand sculpting tool or a complete The Sims 4-style character creator.
- The skincare appearance preview changes the model's material roughness and applies a low-strength, tone-preserving texture blend. It does not predict actual biological changes or alter a person's natural skin colour.
- Makeup is previewed with projected colour decals on eyes, cheeks and lips. Placement and appearance should be visually QA-tested on a range of face configurations before campaign use.
- The app has passed JavaScript syntax and archive-integrity checks in this environment. A complete browser/WebGL integration test against the external CDN could not be completed here; verify the 3D renderer, asset loading, decal placement and mobile performance after deployment.
- PNG and WebM exports are generated in-browser; WebM availability depends on MediaRecorder support.

## Campaign identity

**#CantikGakHarusSama**  
**Beda Wajah, Sama Berharganya.**  
Different faces. Equal beauty.
