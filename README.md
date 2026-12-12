# Shiseido Beauty Companion — prototype

A self-contained, responsive, AI-free browser prototype for Vintage Girls' `#CantikGakHarusSama` campaign.

## Features

- Multi-step questionnaire with selectable profile, concerns, goals, lifestyle and makeup preferences.
- Manually customizable illustrated SVG avatar (skin tone, face shape, hairstyle/hijab, hair color, accessories, blush, lips and eyes).
- Harmony and Opposites Attract look exploration.
- Deterministic Beauty Signature and rule-based product discovery.
- Curated Shiseido Indonesia catalogue snapshot with prices, shade counts where listed, and retailer product links.
- Result card export as PNG and share-caption copy.
- Responsive layout for mobile, tablet and desktop.
- No backend, AI, face upload, camera access, analytics, or external JavaScript dependencies.

## Run locally

The simplest route is to open `index.html` in a modern browser. If your browser restricts local files, run a static server from this folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Deploy

This is a static site. Upload the entire folder to any static hosting provider:

- **Netlify Drop:** drag the folder (or its ZIP) into Netlify Drop.
- **GitHub Pages:** put the files in a repository and enable Pages for the branch/root folder.
- **Vercel:** import the repository; framework preset `Other`, build command empty, output directory `.`.
- **Cloudflare Pages:** connect the repository; build command empty, output directory `.`.

Keep `index.html` and `products.js` in the same directory.

## Edit the catalogue

Edit `products.js`. Each item contains a product id, title, category, type, retailer-snapshot price, listed shade count (when the listing showed one), short neutral description and product link. The app reads `window.BEAUTY_CATALOGUE` from this file.

## Catalogue provenance and limitations

The product selection, listed prices and shade counts are a snapshot of product listings on Sephora Indonesia's Shiseido brand pages checked on **10 December 2026**:

- https://www.sephora.co.id/brands/shiseido
- https://www.sephora.co.id/brands/shiseido/skincare
- https://www.sephora.co.id/brands/shiseido/makeup

Retailer prices, stock, products and links can change. These are not a live inventory feed and should not be presented as an official Shiseido price list. The Shiseido Indonesia storefront showed a maintenance page during verification. Confirm products, claims, ingredients, prices, shade availability and brand approval with Shiseido before production use.

## Recommendation logic

All recommendations are deterministic rules in `index.html` and are based on broad product roles, selected routine goals and preferred makeup finish. The app does not diagnose skin, infer skin condition from images, claim ingredient suitability, or match an exact foundation shade. Skin tone is never treated as a problem to fix.

## Privacy

The prototype keeps questionnaire answers in in-memory JavaScript state only. It does not send them to a backend or persist them to local storage. Reloading the page clears the answers. No face images, camera, microphone or biometric data are collected.

## Brand and medical disclaimer

This is an independent concept prototype, not an official Shiseido website or endorsed product. It is not medical advice. Users should review current product information and ingredient lists and consult the brand or a qualified professional about allergies, pregnancy/breastfeeding or specific skin conditions.

## Adaptive questionnaire paths

- **Skincare:** skin type, concerns, lifestyle, skin goals and optional health/allergy notes; makeup questions and look exploration are skipped.
- **Makeup:** complexion depth and optional undertone are collected as visual context; skincare concern/goal questions are skipped; makeup preferences and look exploration remain available.
- **Both:** the full experience is available.

The optional health/allergy notes are only shown as user-entered context. They do not affect product eligibility and are not interpreted as medical or ingredient-safety checks.

## Prototype checks

JavaScript syntax and scripted user-flow smoke tests were run for all three questionnaire paths, avatar changes, look selection and catalogue recommendations.
