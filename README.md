# Goblin Run

Et lille mobilspil i three.js. Figuren, løbecyklussen (40 frames ved 60 fps) og banen er 100 % kode, uden eksterne modeller.

- **Original**: den grå platform fra referencevideoen
- **Bane**: svævende øer med krystaller, hoppesvamp, flåde, roterende bom og portal
- **Tekstur**: slår teksturer på figuren til og fra

Al lyd (vind, fugle, bæk, musik og effekter) laves i `src/audio.js` med Web Audio.

Styring: gennemsigtigt joystick og hop-knap. Træk på resten af skærmen for at dreje kameraet. På computer: WASD/piletaster og mellemrum.

```sh
npm install
npm run dev
npm run build   # dist/ udgives på gh-pages-branchen
```
