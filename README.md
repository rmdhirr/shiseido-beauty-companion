# SHISEIDO BEAUTY COMPANION — #CantikGakHarusSama

A responsive, static web-app prototype for a playful beauty discovery experience. It is an **independent campaign concept**, not an official Shiseido website or a production Shiseido service.

## What changed in this revision

- **Multi-menu experience:** Home, Avatar Studio, Fortune Quiz, Lookbook, Palette Lab, Product Cabinet and Beauty Passport.
- **Name-first onboarding:** the visitor enters a name/nickname, meets the 3D avatar studio, then chooses Skin Rituals, Makeup Playground or the full journey.
- **A deeper adaptive quiz:** routine, texture, skin preferences, environment, sun-care habits, makeup mood, finish, colour story, self-expression and beauty-culture values. Skin-care-only and makeup-only paths skip irrelevant question groups.
- **Fortune-teller reveal:** animated question cards and a flip-to-reveal Beauty Signature. Results are playful style reflections, not diagnoses or beauty rankings.
- **Gamification:** XP, quest progress and unlockable badges.
- **3D avatar handoff:** a genuine VRM humanoid can be created in the open-source VRM Avatar Maker and returned to the app through a browser `postMessage` handoff. The app previews the model using Three.js / three-vrm, including the rigged model's supported motion and spring bones.
- **Colour laboratory:** adjustable hue, saturation, lightness and alpha, plus hue rotation, random palettes and locally saved colour stories.
- **Personal product suggestions:** transparent, deterministic tag matching from quiz preferences. No AI, face scan, diagnosis, automated shade matching or ingredient-safety assessment.
- **Share outputs:** a locally generated PNG passport card and an optional short animated WebM video (where supported by the browser).
- **Local persistence:** the profile, quiz progress, palettes, XP, badges and saved products use `localStorage`; the VRM file uses IndexedDB. No login or app backend is required.

## Run locally

Use a local HTTP server rather than opening `index.html` as a `file://` URL. Pop-ups, module imports and the 3D avatar handoff need a secure browser origin.

```bash
cd beauty-companion-prototype
python -m http.server 8000
```

Open <http://localhost:8000> in a current Chromium-based browser or Firefox. Allow pop-ups for the site when opening the Avatar Studio.

## Deploy to GitHub Pages

1. Create a GitHub repository.
2. Upload the **contents** of this folder to the repository root (make sure `index.html`, `app.js` and `products.js` are at the root).
3. Open **Settings → Pages**.
4. Choose **Deploy from a branch**, then select `main` and `/(root)`.
5. Save and open the published HTTPS URL shown by GitHub.

Updates require a commit/push to the publishing branch. The browser refreshes after GitHub Pages finishes deploying the new commit.

## 3D avatar creator and licensing

The prototype uses [VRM Avatar Maker](https://github.com/ffunch/vrm-avatar-maker) by `ffunch` as the separate avatar-authoring tool. The repository describes its code as MIT-licensed and its MakeHuman community avatar parts as CC0/public domain (see the project's `LICENSE` and `ASSETS.md`). The avatar creator exports VRM 1.0 and can hand a model to a host website via `postMessage`; this prototype uses that browser handoff and stores the received `.vrm` file locally.

- Live editor: <https://avatars.somanyrooms.com/editor/>
- Source: <https://github.com/ffunch/vrm-avatar-maker>
- Handoff documentation: <https://github.com/ffunch/vrm-avatar-maker/blob/main/docs/handoff.md>
- Asset credits: <https://github.com/ffunch/vrm-avatar-maker/blob/main/ASSETS.md>
- 3D rendering dependencies: Three.js and `@pixiv/three-vrm` are loaded from jsDelivr via the import map in `index.html`.

**Important privacy distinction:** Beauty Companion does not ask for, request or process face photos. The separate avatar maker has an optional photo-based beta feature of its own; visitors should skip it and use the manual sliders, preset parts and customisation controls. The popup editor is a separate service/site, so read its own privacy and licensing information before public deployment.

## Product catalogue and photography

The catalogue in `products.js` contains 14 Shiseido skincare and makeup entries. Product names and Indonesian retailer prices were checked against the [Sephora Indonesia Shiseido listing](https://www.sephora.co.id/brands/shiseido) on **12 December 2026**. The values are a retailer snapshot, not live inventory, official Shiseido pricing or a guarantee of availability.

The catalogue uses real product-packshot image files rather than generated placeholders. Each card links to its image source; some photos come from official Shiseido regional websites and others from independent retailers/marketplaces. These remote image files are hotlinked and are not bundled into this repository. **They are not represented as Shiseido-approved campaign assets.** Get brand approval and image-use permission before public or commercial campaign use. Retail product pages and image URLs may change, block hotlinking or disappear.

## Data and technical notes

- Static front end: plain HTML, CSS and JavaScript modules.
- No backend, analytics endpoint, account system, or AI model call.
- Profile / quiz / settings: browser `localStorage`.
- Avatar binary: browser IndexedDB.
- Avatar popup integration: only accepts messages from `https://avatars.somanyrooms.com` and the window it opened; the returned VRM is stored locally.
- PNG: generated in-browser with Canvas.
- Video: generated locally using `MediaRecorder` and Canvas capture, output format WebM (not MP4); capability depends on browser support.
- Dependencies and product photography require an internet connection. The avatar authoring tool is a separate hosted site.
- Clearing browser site data will remove this device's saved Beauty Companion profile and avatar. There is no cloud sync or recovery.

## Prototype limitations / production checklist

1. Test the VRM popup handoff, IndexedDB quota and WebM export on the intended mobile devices and browsers.
2. Confirm product names, variants, prices and stock directly with the brand / authorised retailer before launch.
3. Secure written permission for Shiseido product images, trademarks and any third-party imagery used in campaign materials.
4. Review the external avatar maker, its data practices and dependency availability before embedding the experience in a brand-operated environment.
5. Add formal accessibility testing (keyboard, screen reader, reduced motion), privacy notice, retention controls and analytics consent only if analytics are later introduced.
6. Keep recommendations as non-clinical browsing suggestions. Do not present the questionnaire as dermatological assessment or as evidence that a product is safe for a particular condition/allergy.

## Campaign identity

**#CantikGakHarusSama**  
**Beda Wajah, Sama Berharganya.**  
Different faces. Equal beauty.
