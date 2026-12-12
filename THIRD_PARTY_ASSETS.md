# Third-party code and 3D asset credits

This prototype uses externally hosted libraries and authored human assets. Versions and URLs are pinned in `index.html` and `app.js`.

## HumanForge

- Project: https://github.com/abdulrehman043/humanforge
- SDK version used: `humanforge@0.9.0`
- SDK module URL: https://esm.sh/humanforge@0.9.0/human?external=three
- Code licence: MIT (see the HumanForge repository's `LICENSE` file).
- Asset package URL: https://cdn.jsdelivr.net/gh/abdulrehman043/humanforge@v0.5.0/assets/human
- The HumanForge asset manifest identifies the human model and included MakeHuman/MPFB-derived assets as CC0-1.0. The HumanForge project lists per-item authors and source pages in its `LICENSE.ASSETS.md`.

The HumanForge asset package includes the MakeHuman/MPFB base mesh, morph targets, rig, skin textures, eyes, brows, lashes, hairstyles and clothing proxies. The `v0.5.0` manifest reports a 26,756-triangle base human body and 200 morph targets. It includes young, middle-aged and older skin-texture families across African, Asian and Caucasian source families, multiple hairstyles, and generated CC0 headwear including hijab and al-amira options.

The model is loaded from the pinned CDN path at runtime; its binary geometry and textures are not bundled in this ZIP. The code does not use the HumanForge selfie-fit/photo flow.

## Three.js

- Project: https://threejs.org/
- Version: `0.186.0`
- CDN: https://cdn.jsdelivr.net/npm/three@0.186.0/
- Licence: MIT.

## Product packshots

Product image source URLs and attribution are stored alongside each item in `products.js`. They are hotlinked from Shiseido regional sources and third-party retailers; product photography is not embedded in the project and is not claimed to be approved campaign collateral.

## Notes for reuse

Keep the relevant upstream licences and attribution if the SDK or model assets are later copied into the repository instead of loaded from the pinned CDN. Confirm any additional third-party assets' licence individually; do not assume every asset in a broader MakeHuman community pack is CC0 merely because some listed items are CC0.
