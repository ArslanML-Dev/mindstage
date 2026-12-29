# The 3D library

Everything under `/explore` is built from code: no model files, no 3D library, no new dependency. Each model is a lit solid surface with its own material (rock, muscle, metal, a planet's map). The surface comes together from loose grains when a model opens.

| File | What it does |
| --- | --- |
| `frontend/lib/solid.ts` | WebGL engine: up to 12 parts, turning, opening (`open`), cutting (`cutFrom`), one live setting (`lab`), scatter (`clarity`), picking a part |
| `frontend/lib/surface.ts` | Turns a part into a surface: its mesh, its material and the light on it |
| `frontend/lib/shapes.ts` | Shapes a part can be made of: `ball`, `tube`, `lathe`, `section`, `join` and others |
| `frontend/lib/models.ts` | The models: names, facts in English and Hindi, colours, and `words`, the pattern that leads from a topic to a model |
| `frontend/components/SolidView.tsx` | The canvas, its labels, touch and keyboard. Shows the ready-made picture when there is no WebGL |
| `frontend/components/ModelPicture.tsx` | A model as the picture of a lesson scene (`type: "model"`), with only the parts the scene talks about named |
| `frontend/components/ModelPage.tsx`, `ModelWall.tsx` | A model's own page, and the same model over a lesson |

## Add a model
1. Add an entry in `lib/models.ts` and put it in `MODELS`. Use textbook facts only, in both languages.
2. Run the site, then `node scripts/model-pictures.mjs http://localhost:3000 <id>` (needs Playwright on the machine).
3. Add the id and its parts to `backend/app/library.py`, so a lesson can use it.
4. Add the id to `MODELS` in `public/sw.js` and raise the number in `PAGES`, so it works offline.

A topic finds its model with `modelFor(...)`: on the first screen, in lesson setup, on the board (key `3`) and for students in class.

## Planet maps
The surfaces in `public/planets` are reduced copies of maps by [Solar System Scope](https://www.solarsystemscope.com/textures/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Saturn's bands and rings, and the way sea and land shine differently on the Earth, are our own work. The credit is also shown beside the model.
