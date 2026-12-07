# Seed Vault

A seed inventory for home growers. Log your seed packs, count down as you pop them, keep grow notes and ratings, and see how your strains are related.

**Your data never leaves your browser.** There are no accounts, no server and no tracking. The vault is saved in your browser's local storage. Back it up to a file whenever you like.

## Features

- **The vault map.** Every strain is drawn as a shape. Its lean picks the shape (Indica a circle, Sativa a triangle, Hybrid a half-moon). Its seed type picks the colour (photoperiod blue, autoflower pink, regular yellow). The seeds you have left set its size, and a striped shape means you're down to the last seed. Filters fade the shapes that don't match.
- **Pack art.** Each strain gets its own generated seed-pack cover, drawn from its traits. The little seeds on it are the seeds you have left.
- **Inventory table.** Search, filter by seed type, lean, effects, flavours and terpenes, and sort by seeds left, flower time, THC, yield, ratings or difficulty.
- **Grow log.** Seed counts, regrow flags, grow and smoke ratings, starts, notes, and 16 traits per strain.
- **Family tree.** Pedigrees three generations back, relatives in your vault, and the bloodlines that run through your collection. It ships with 70 reference lineages (with sources) for common parents such as OG Kush, Chemdog and Girl Scout Cookies.
- **Backups.** Export a JSON backup or a CSV spreadsheet. Import either one, including a spreadsheet you already keep.
- **Light and dark themes.** Works on phones.

## Use it

Open the hosted copy, or run it locally. It's plain HTML, CSS and JavaScript with no build step and no dependencies.

```sh
git clone https://github.com/dose2x/seed-vault.git
cd seed-vault
python -m http.server 8000
# open http://localhost:8000
```

New here? Choose **Try the sample vault** on the first screen to see it filled in.

## Importing a spreadsheet

Save your sheet as CSV with a header row. A `name` (or `strain`) column is required. These columns are recognised:

`name, breeder, qty, type, dominance, flower, lineage, thc, cbd, yield, height, stretch, difficulty, terpenes, flavors, effects, resistance, tips, description, growRating, smokeRating, regrow, starts, notes`

Common variations work too, such as `seeds`, `seed type`, `lean`, `flower time` and `genetics`. List columns (terpenes, flavors, effects) are comma separated. Write lineage as `Parent x Parent`.

## Privacy and security

- Everything is stored in `localStorage` under the key `seed-vault:v1`. Clearing your browser data clears the vault, so keep a backup.
- A strict Content Security Policy blocks every network connection and inline script. Fonts are bundled.
- Imported files are validated and cleaned before anything is saved. Text is escaped when shown, links are limited to http(s), and spreadsheet exports guard against formula injection.
- The **Photos** button opens a Google image search for the strain in a new tab. That is the only time the app sends a strain name anywhere, and only when you click it.

Seed Vault is for adults where growing cannabis is legal. Check your local laws.

## Project layout

```
index.html        the page
css/app.css       all styles (Memphis design tokens at the top)
js/app.js         views, filters, the detail panel, the family tree
js/art.js         the shape language: glyphs, the vault map, pack art
js/store.js       local storage, backups, CSV, the sample vault
js/ancestors.js   bundled reference lineages
fonts/            Bungee and Rubik (SIL Open Font License)
```

## Credits

- Typefaces: [Bungee](https://github.com/djrrb/Bungee) by David Jonathan Ross and [Rubik](https://github.com/googlefonts/rubik) by Hubert and Fischer, both under the SIL Open Font License (see `fonts/`).
- Each reference lineage in `js/ancestors.js` names its source.
- Design inspired by the Memphis Group.

## License

MIT. See [LICENSE](LICENSE).
