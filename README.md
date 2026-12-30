# World of Sofie

Et lille mobilspil i three.js. Figuren, løbecyklussen (40 frames ved 60 fps) og banen er 100 % kode, uden eksterne modeller.

- **Borgpladsen**: her starter man. Knapperne ved podiet ruller hjulene på tårnet og vælger, hvor portalen fører hen (`src/arena.js`, `src/castle.js`, `src/reels.js`, `src/yard.js`)
- **Playground**: den grå platform fra referencevideoen (direkte: `#playground`)
- **Baneverden** (direkte: `#bane`): svævende øer med krystaller, hoppesvamp, flåde, roterende bom og portal
- **Tekstur**: slår teksturer på figuren til og fra

Musikken er en original melodi, renderet af `tools/music.py` med samples fra FluidR3 GM (Frank Wen, via [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), CC BY 3.0). Spillelydene laves i `src/audio.js`.

Styring: gennemsigtigt joystick og hop-knap. Træk på resten af skærmen for at dreje kameraet. På computer: WASD/piletaster og mellemrum.

```sh
npm install
npm run dev
npm run build   # dist/ udgives på gh-pages-branchen
```

## Banens verden

Slikverdenen er bygget i kode i `src/candy.js` (figurer, materialer, himmel) og `src/world.js` (banens opbygning). `src/glow.js` giver det bløde skær, `src/magic.js` hoppets magi og `src/trail.js` fodsporene. Tøjet males i `src/textures.js`.

## Figurens mål

`src/figure.json` indeholder kroppens og løbets mål. De er tilpasset automatisk ved at sammenligne figuren pixel for pixel med referencevideoen (`tools/fit.mjs`, `tools/fit.html`).
