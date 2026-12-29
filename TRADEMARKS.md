# Trademark symbols on SubtractArchitect.com

Every Subtract Architect Studios brand, product, publication and method name on the site carries ™.

- The list of names lives in `site-src/marks.py` (`MARKS`).
- When a registration is granted, move that name from `MARKS` to `REGISTERED` in the same file, then run:

```
python3 site-src/build.py && python3 site-src/pages.py && python3 site-src/marks.py
```

That switches the name from ™ to ® on every page. The footer line on every page reads:
"© 2026 Michael F. Chaves / Subtract Architect Studios. All rights reserved."
