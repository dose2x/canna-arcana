# Canna Arcana

[![License: MIT](https://img.shields.io/badge/license-MIT-c9a45a.svg)](LICENSE)
[![Live site](https://img.shields.io/badge/live-canna--arcana.com-9fb083.svg)](https://canna-arcana.com)
[![No build step](https://img.shields.io/badge/build-none-151a2c.svg)](#use-it)

**Try it: [canna-arcana.com](https://canna-arcana.com)** · [Open the app](https://canna-arcana.com/app/) · [User guide](https://canna-arcana.com/guide.html)

A seed inventory for home growers. Log your seed packs, count down as you pop them, keep grow notes and ratings, and see how your strains are related.

**Your vault never leaves your browser.** There are no accounts, no server and no tracking. The vault is saved in your browser's local storage. Back it up to a file whenever you like.

## Features

- **A leaf for every strain.** Its lean picks the leaf: a broad, thick-fingered fan leaf for Indica, a thin-fingered one for Sativa, and one in between for Hybrid, with leaflets halfway between broad and thin. A gold seed means the lean is still a mystery.
- **A card for every strain.** Each strain is drawn as its own tarot-style card: its leaf in a gold halo, one moon for each week of flower (hollow when the time is counted from seed to harvest), a star for each parent, and the seeds you have left.
- **Seed types.** Fem (feminized photoperiod), Reg (regular photoperiod) and Auto (autoflower). The Photoperiod filter shows Fem and Reg together, or either one on its own.
- **Inventory table.** Search, filter by seed type, lean, effects, flavours and terpenes, and sort by seeds left, flower time, THC, yield, ratings or difficulty.
- **Grow log.** Seed counts, regrow flags, grow and smoke ratings, starts, notes, and 16 traits per strain.
- **Family tree.** Pedigrees three generations back, relatives in your vault, and the bloodlines that run through your collection. It ships with 70 reference lineages (with sources) for common parents such as OG Kush, Chemdog and Girl Scout Cookies.
- **Backups.** Export a JSON backup or a CSV spreadsheet. Import either one, including a spreadsheet you already keep.
- **Light and dark themes** in a warm, garden-inspired look. Works on phones.

![The Canna Arcana home page: a tarot-style strain card with moons, stars, seeds and a hybrid leaf](docs/screenshots/home.png)

| Your inventory | Family tree |
| --- | --- |
| ![The All strains view with counts of strains, seeds in stock, breeders and strains down to one seed](docs/screenshots/inventory.png) | ![A pedigree for Slurricane traced back to great-grandparents, with sources](docs/screenshots/family-tree.png) |

## Use it

Open the hosted copy, or run it locally. It's plain HTML, CSS and JavaScript with no build step and no dependencies.

```sh
git clone https://github.com/dose2x/canna-arcana.git
cd canna-arcana
python -m http.server 8000
# open http://localhost:8000/app/ for the app, or http://localhost:8000 for the website
```

New here? Choose **Try the sample vault** on the first screen to see it filled in.

## Importing a spreadsheet

Save your sheet as CSV with a header row. A `name` (or `strain`) column is required. These columns are recognised:

`name, breeder, qty, type, dominance, flower, lineage, thc, cbd, yield, height, stretch, difficulty, terpenes, flavors, effects, resistance, tips, description, growRating, smokeRating, regrow, starts, notes`

Common variations work too, such as `seeds`, `seed type`, `lean`, `flower time` and `genetics`. For `type`, write Fem, Reg or Auto (feminized, regular and autoflower work too). A plain "photo" is read as Fem. List columns (terpenes, flavors, effects) are comma separated. Write lineage as `Parent x Parent`.

## Privacy and security

- Everything is stored in `localStorage` under the key `seed-vault:v1`. Clearing your browser data clears the vault, so keep a backup.
- To keep it safe, the app asks the browser for persistent storage, tracks when you last backed up (`seed-vault:meta`) and reminds you often (after the first couple of changes, then 3 days or 10 changes after each backup, whichever comes first), and can be installed as an app. On iPhone, iPad and Safari, installing matters: Safari can erase a site's data after 7 days without a visit, but not an installed app's. An installed app has its own vault, so back up in the browser and import in the app.
- A strict Content Security Policy blocks every network connection and inline script. Fonts are bundled.
- Imported files are validated and cleaned before anything is saved. Text is escaped when shown, links are limited to http(s), and spreadsheet exports guard against formula injection.
- The **Photos on Google** button opens a Google image search in a new tab. That is the only time the app sends a strain or breeder name anywhere, and only when you click it.

Canna Arcana is for adults where growing cannabis is legal. Check your local laws.

## Project layout

The repository holds two things: the app in `app/`, and its website (home page and user guide) at the root. Served together, the website is at `/` and the app at `/app/`. The live copy runs on Cloudflare as a static site (`wrangler.jsonc`), which also sends the security headers in `_headers`. The extra addresses (canna-arcana.app and the www names) are sent to canna-arcana.com by a tiny redirect Worker in `redirect/`, so each grower's vault always lives under one address. Any static host works; GitHub Pages ignores `_headers`, and the app's own page rules and frame check still protect it there.

```
index.html             the website's home page
guide.html             the user guide
css/site.css           the website's styles
js/site.js             the website's interactive parts, and its LINKS block
media/                 the demo video on the home page, and its still image
favicon.svg            the website's icon

app/index.html         the app
app/css/app.css        base layout and components
app/css/styles.css     the Canna Arcana look: palette, dark sidebar, count cards, strain cards
app/js/app.js          views, filters, the detail panel, the family tree
app/js/art.js          the drawings: leaves, tiger-striped seeds, count-card emblems and strain cards
app/js/store.js        local storage, backups, CSV, the sample vault
app/js/ancestors.js    bundled reference lineages
app/fonts/             bundled typefaces (SIL Open Font License)
app/manifest.webmanifest, app/icons/   lets the app be installed to a Home Screen, Dock or desktop
```

The website draws its cards with the app's own `app/js/art.js` and uses the app's fonts, so the two always match. Its GitHub links are set in the `LINKS` block at the top of `js/site.js`.

## How it was made

Canna Arcana was vibe-coded: designed by a person and built with [Claude Code](https://claude.com/claude-code).

## Credits

- Typefaces: [Fraunces](https://github.com/undercasetype/Fraunces) by Undercase Type and [Rubik](https://github.com/googlefonts/rubik) by Hubert and Fischer. Both are under the SIL Open Font License (see `app/fonts/`).
- Each reference lineage in `app/js/ancestors.js` names its source.
- The look draws on tarot decks: numbered cards, gold frames, moons and stars, around real cannabis leaves and tiger-striped seeds.
- The music in the demo video (`media/demo.mp4`) is a lo-fi trip-hop track by Musinova, from Pixabay. It stays under its own license and is not covered by this repository's MIT license.

## License

MIT. See [LICENSE](LICENSE).
