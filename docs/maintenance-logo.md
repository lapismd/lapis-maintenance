# Maintenance logo assets

The user supplied `Gemini_Generated_Image_5aq5tp5aq5tp5aq5.jpeg` on 2026-12-05.
The built-in image generation tool removed its baked-in checkerboard to create
`src/assets/maintenance-logo.png`. The source file in Downloads is unchanged.

Prompt: remove only the baked-in checkerboard, including holes and negative
spaces, and JPEG edge contamination; preserve the existing blue book, feather,
gears and wrench, silhouette, shapes, proportions, layout and colour; return a
centered square with actual alpha transparency and no added text, background,
shadow or redesign.

Run `pnpm pwa:icons` to regenerate transparent 32/48 favicons, regular 192/512
icons, opaque Apple touch and safely padded opaque maskable 512 icons from that
master. Manifest identity/start URL/scope remain the hosted app's existing values.
