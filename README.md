# Etymon

**A vocabulary builder that teaches words through their families.** Learn a
root once, and every word built from it becomes easier to guess, remember and
use.

Live at <https://updownupdown.github.io/etymon/> (installable as an app).
The concept, screens and plan are in [docs/BRIEF.md](docs/BRIEF.md).

## Develop

```sh
npm install
npm run dev        # local server
npm test           # unit tests
npm run typecheck
npm run build      # production build in dist/
npm run icons      # regenerate PWA icons (needs Python + Pillow)
```

Pushing to `main` runs checks and deploys to GitHub Pages.

## Credits

Word data from [Wiktionary](https://en.wiktionary.org/) (CC BY-SA 4.0) and
[WordNet](https://wordnet.princeton.edu/). Etymonline is linked, never copied.
