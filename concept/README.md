# LocalWorks visual reference

A proposal, separate from the live app in `public/`. Nothing here is wired to the server.

- `index.html`: home page. Six things in the kitchen are broken. Tap them.
- `app.html`: eleven phone screens for customers, workers and bad moments. The buttons move the example along.
- `kit.html`: colour, type, icons, motion and parts.

## See it

```bash
npx serve concept
```

## The idea

One kitchen in Shivaji Nagar supplies everything. The wall is the page, the cupboard doors are the main button, the jaali light is the logo and the loading state, and a repair moves like a repair. If a new screen can’t point to something in the room, it doesn’t belong.

## The picture

`scene/kitchen.py` models every object and renders it with Blender’s path tracer. There are no stock photos and no image generator. Paint, light, time of day and what’s broken are all settings:

```bash
pip install bpy numpy pillow
```

```bash
python concept/scene/kitchen.py out.png --paint rani --hour 16 --state fixed
```

`scene/render_all.py <folder>` renders the full set and `scene/pack.py <folder> concept/img` turns it into the web files.

## What is real and what isn’t

The fifteen repairs, the visit windows, the booking steps and the answers come from the app. The people, reviews and prices are examples and say so on the page.

Type: Familjen Grotesk (SIL Open Font License, `fonts/OFL.txt`). Scroll steps and the list reshuffle use GSAP (`vendor/`, GSAP standard licence).
