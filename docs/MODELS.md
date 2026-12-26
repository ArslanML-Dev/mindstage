# The 3D library

Everything under `/explore` is built from code: no model files, no 3D library, no new dependency. The pictures are made of grains, like the rest of MindStage: scattered while something is not understood, sharp once it is.

| File | What it does |
| --- | --- |
| `frontend/lib/solid.ts` | WebGL engine: up to 12 parts, turning, opening (`open`), cutting (`cutFrom`), one live setting (`lab`), scatter (`clarity`), picking a part |
| `frontend/lib/shapes.ts` | Shapes a part can be made of: `ball`, `tube`, `lathe`, `section`, `join` and others |
| `frontend/lib/models.ts` | The models: names, facts in English and Hindi, colours, and `words`, the pattern that leads from a topic to a model |
| `frontend/components/SolidView.tsx` | The canvas, its labels, touch and keyboard. Shows the ready-made picture when there is no WebGL |
| `frontend/components/ModelPage.tsx`, `ModelWall.tsx` | A model's own page, and the same model over a lesson |

## Add a model
1. Add an entry in `lib/models.ts` and put it in `MODELS`. Use textbook facts only, in both languages.
2. Run the site, then `node scripts/model-pictures.mjs http://localhost:3000 <id>` (needs Playwright on the machine).
3. Add the id to `MODELS` in `public/sw.js` and raise the number in `PAGES`, so it works offline.

A topic finds its model with `modelFor(...)`: on the first screen, in lesson setup, on the board (key `3`) and for students in class.
