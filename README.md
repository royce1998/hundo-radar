# Hundo Radar 🎯

A mobile-friendly website that shows a live map of nearby **100% IV (perfect) Pokémon**
for Pokémon GO, with combat power, level, type, distance and a live despawn countdown.

**Live demo:** _(your GitHub Pages URL will go here after deploy)_

## Features
- 🗺️ Interactive dark map (Leaflet + CARTO tiles) centred on your location
- ⭐ **100% IV filter** front-and-centre, plus an adjustable minimum-IV slider
- ⏱️ Live despawn countdowns that turn red under 2 minutes
- 🔎 Search by species, radius selector, "hide expiring" toggle
- 📱 Responsive: right sidebar on desktop, draggable bottom-sheet on phones
- ✨ Perfect-IV markers glow gold; shinies get a sparkle
- 🧮 Authentic Pokémon GO CP formula + CP-multiplier table

## Important note on data
Niantic does **not** provide a public API, and live scanning of the game violates
their Terms of Service. This project therefore uses a **realistic spawn simulator**
(`js/spawns.js`) so the site is fully functional and safe to host. The data layer is
isolated — replace `generateSpawns()` with a call to any real feed you're allowed to
use and everything else keeps working.

## Run locally
Just open `index.html`, or serve it:

```bash
python3 -m http.server 8080
# then visit http://localhost:8080
```

## Deploy to GitHub Pages
```bash
git init && git add . && git commit -m "Hundo Radar"
git branch -M main
git remote add origin https://github.com/<you>/hundo-radar.git
git push -u origin main
```
Then in the repo: **Settings → Pages → Source: Deploy from a branch → main / root**.
Your site will be live at `https://<you>.github.io/hundo-radar/`.

## Files
| File | Purpose |
|------|---------|
| `index.html` | Page structure |
| `css/style.css` | Styling + responsive layout |
| `js/pokedex.js` | Species base stats, types, sprites |
| `js/spawns.js` | CP/IV math + spawn simulator |
| `js/app.js` | Map, list, filters, timers |

Not affiliated with Niantic, Nintendo, Creatures, or GAME FREAK.
