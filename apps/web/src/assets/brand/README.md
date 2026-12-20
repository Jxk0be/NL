Rift League logo: a purple, black and silver "R" emblem with blade-like spikes and a violet glow
(supplied artwork, `import/rift-logo-source.webp`, painted on a gray and white checkerboard).

`python scripts/render-brand.py import/rift-logo-source.webp` removes the checkerboard (keeping the art's
colors), trims it into the master `logo.png` and writes every derived file. Without an argument it
rebuilds from the existing master.

- `logo.png` is the master. Everything else is generated from it.
- `logo-960.webp` / `logo-480.webp`: the artwork for `BrandLogo variant="full"` (the name is set in
  text under it).
- `emblem.png` / `emblem-192.webp`: square crops for `lockup` (header, menus) and `emblem`.
- `apps/web/public` icons (favicon, apple-touch, 192, 512: art on ink) and `og.png` (1200×630: emblem
  left, name in Big Shoulders Display right, accent rule) and the 256px emblem copies for link previews
(`netlify/og/emblem.png`, `public/og-assets/emblem.png`) come from the same master.

In the UI use the tokens from `main.css`, not hex values from the artwork.
