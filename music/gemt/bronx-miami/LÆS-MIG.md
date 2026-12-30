# Bronx/Miami-beatet (på lager)

Et færdigt beat til totempælen, "Bronx Electro 1982", som er taget ud af spillet igen, fordi det egyptiske beat skal blive. Intet af det er smidt væk.

## Hvad er det
- 96 slag i minuttet, fire takter, efter opskriften i `spec.md`.
- 1. hop: kun trommer. 2. hop: samme trommer med bas og små robotlyde. 3. hop: det skøre farvel.
- Baslinjen ligger på F, F, Db og Eb. Alt, der spiller med (venner, bær, ekkodyr), følger takten.
- Hvert skridt spiller en tone af en Miami-melodi, som passer til bassen.
- Et langt orkesterstab med rum, som man spiller ved at hoppe på orkestret.

## Hvad brugeren har valgt
- Melodi nr. 2 (spørgsmål og svar med oktavspring). Den ligger i `kode/miami.js`. Alle tre står i `kode/melodier.mjs`.
- Stabs skal være lange og have rum, og de er sænket ca. 4,5 dB i forhold til den første prøve.

## Filerne
- `beat.patch`: alt på én gang. Den passer på goblin-run 278841a + organ3.patch (orkestret og spillepladen).
- `kode/`: beatet (`beat808.js`), lydene (`beat808.py`, `berries.py`), stabbet (`stab.js`) og melodien.
- `lyd/beat1`, `beat2`: uden og med bas. `gaa`: med den gamle egyptiske melodi.
- `lyd/miami-1`, `-2`, `-3`: de tre melodier. `miami-stab`: nr. 1 med stabs. `miami-2-stab`: nr. 2, den valgte, med stabs, optaget fra den færdige version.
- `lyd/stab-alene`: tre stabs alene, så man kan høre rummet.

## Færdigt og ikke prøvet
- Alle spillets tests var grønne på den færdige version.
- Det har aldrig været prøvet på en rigtig telefon, og det har aldrig været i den udgave, der ligger på nettet.
- `kode/` kan ikke køre alene; brug `beat.patch`, hvis beatet skal ind i spillet.
