# Asset credits

- **Type:** [Familjen Grotesk](https://github.com/Familjen-Grotesk/Familjen-Grotesk), [SIL Open Font Licence](../public/fonts/familjen-OFL.txt), as Latin, extended Latin and Vietnamese subsets. Devanagari uses [Anek](https://github.com/EkType/Anek) by Ek Type, [SIL Open Font Licence](../public/fonts/anek-OFL.txt).
- **Kitchen:** modelled in code for this project and rendered with Blender’s path tracer. No stock photo or image generator was used.
- **Icons, tap diagram and mark:** drawn as SVG for this project in [icons.js](../public/icons.js), [tap.js](../public/tap.js) and [mark.svg](../public/mark.svg).
- **Test fixture:** [the walkthrough](../scripts/browser.cjs) uploads two kitchen pictures as worker photos. The names, phone number and ratings in the captures are fictional.

## Change the kitchen

Paint, hour, light and what’s broken are settings in [kitchen.py](../scene/kitchen.py). It was rendered with Python 3.13 and Blender 5.3.1:

```bash
pip install bpy==5.3.1 numpy pillow
```

Render one picture:

```bash
python scene/kitchen.py out.png --paint rani --hour 16 --state fixed
```

Render every picture, then turn them into the web files. Finished renders are skipped, so you can stop and start again:

```bash
python scene/render_all.py renders
```

```bash
python scene/pack.py renders public/img
```

The last command also prints where each moving part sits. Paste that into [kitchen-map.js](../public/kitchen-map.js) if you moved the camera or an object.

## Unused files

`public/assets` holds the stock photos and Lucide licences from earlier versions. No page loads them, so the folder can be deleted.
