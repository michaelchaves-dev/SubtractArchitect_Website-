# Site source

The homepage (`/index.html`) is generated from these files. Edit here, then rebuild:

```
python3 site-src/build.py     # homepage: index.tpl.html + home.base.css + steward.js + form.js + globe
python3 site-src/pages.py     # /privacy/ and /site-index/
python3 site-src/marks.py     # ™ / ® on every page (see /TRADEMARKS.md)
```

- `site.css` is published as `/assets/sas.css`, shared by every page (fonts, colors, header, footer, cards).
- Fonts: Instrument Sans and Instrument Serif, self-hosted in `/media/fonts` (SIL Open Font License).
- `site-src/` is not deployed (see `/.vercelignore`).
