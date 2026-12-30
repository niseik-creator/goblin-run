# Det egyptiske elektrobeat, første udgave

Beatet spiller ved totempælen og bliver der (besluttet 30. december 2026). Her ligger den første udgave med den gamle bas over 8 takter, så den ikke går tabt, når bassen bliver skiftet ud med en simpel, tør basgang.

- 96 BPM, lige sekstendedele uden swing. Toneart: F frygisk (F Gb Ab Bb C Db Eb).
- `beat808.mp3`: begge beats (1 = trommer, 2 = med bas over 8 takter), lavet af `beat808.py`.
- `beat808.js`: hvilke lyde der spiller hvornår, og hvilket ansigt på totempælen der hører til.
- `oud.js`: den egyptiske fodsporsmelodi, 32 toner, én pr. skridt.
- `berries808.mp3`: bærrenes rytmer til beatet.

Sådan spillede det hele sammen i spillet: se commit b6e4f20.

## Fodsporsmelodien
`oud.js` er den første egyptiske melodi, præcis som den lå online den 30. december 2026. Den er gemt, fordi brugeren vil prøve en anden. I `basgange/egypt-bas-1a.mp3` til `1h.mp3` kan man høre den sammen med de nye basgange (i 1g følger den med en halv tone ned).

## De to ekkodyr må ikke ændres
Det lyder helt vildt godt, når de popper op, lige efter at beatet er startet.
- Det grønne med horn (`horns`) kommer ét slag inde i beatet, og det lyserøde med spire (`sprout`) et slag senere.
- Hvert dyr synger sit ekko, 16 toner i beatets toneart og i takt med det, og de kan sparkes i gang igen.
- Når beatet stopper, snurrer de væk.
- Koden: `GUESTS` i `balls.js` og ekkoet i `audio.js`, begge fra commit b6e4f20.
