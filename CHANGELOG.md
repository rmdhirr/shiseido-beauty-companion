# Changelog

## Real 3D face-studio revision

- Switched to the current HumanForge 0.9.0 SDK with the pinned v0.5.0 CC0 asset package.
- Reworked makeup overlays to raycast onto the current morph-shaped face surface and use soft procedural colour stamps for eye, cheek and lip previews.
- Added responsive live makeup colour and intensity controls directly beneath the 3D preview.
- Disposes decal textures when preview modes change to reduce repeated-preview GPU memory use.

- Replaced the procedural sphere-built character with HumanForge's MakeHuman/MPFB-derived CC0 human mesh and facial morph targets.
- Added a face-first portrait-bust viewer inside the current page, with no iframe, popup or external avatar-maker tab.
- Added morph-driven facial customisation controls for face/head shape, eyes, brows, nose, mouth, skin, hair and headwear.
- Added diverse skin-family/tone options, multiple hair assets and hijab/al-amira headwear from the pinned HumanForge asset package.
- Integrated the live 3D face into skincare and makeup quiz stages, with baseline, skincare-surface and makeup-decal preview modes.
- Rebuilt the quiz as a question-first flow with the 3D face in the middle and multi-select answers where appropriate.
- Expanded final Beauty Passport with skincare and makeup signatures, summary insights, expandable in-depth analysis and the same 3D face preview.
- Added tone-preserving skincare texture/roughness simulation; the natural selected skin tone is not lightened.
- Kept data local, Bahasa Indonesia default, English switch, light/dark theme, XP/badges, palette tools and share exports.
- Documented the upstream SDK and CC0 asset licences in `THIRD_PARTY_ASSETS.md`.
