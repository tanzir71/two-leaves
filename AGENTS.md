# Two Leaves: rules for Codex

Build a browser game from the files in this folder. Read `handover/02-milestones.md` first, then the other handover files as each milestone needs them.

## Must hold at all times

- **Runs fully in the browser.** Static files only. No server, login, install, database or paid service. It must work from GitHub Pages in a subfolder.
- **Build first, test last.** Every milestone but the last is for building. Do not write unit tests, end-to-end tests, screenshot checks or benchmarks before then. Before each push, only confirm that the build finishes and the page opens and plays without console errors.
- **Always playable.** Every push to `main` is a game the owner can open and play. Never leave a half-built screen reachable: hide it until it works.
- **Keep going.** Do not stop to ask. Take the simplest reading, write it in `handover/STATUS.md`, and carry on.
- Show a small `tanziro.com` link in the bottom right corner on every screen, always, including menus, pause and the share card. Style: `.mark` in `reference/ui/pixel.css`.

## Stack

- Vite, TypeScript (strict), Three.js 0.187.0 pinned, `WebGLRenderer` with GLSL. No WebGPU, no physics library, no UI framework.
- DOM and CSS for all UI. Port `reference/ui`. Do not draw UI in WebGL.
- Custom motion at a fixed 60 Hz step, with drawing interpolated between steps.
- `src/sim` and `src/jobs` never import Three.js, so they can be saved, resumed and tested.
- Every number a designer may change goes in `src/tuning.ts`, with the unit in the name. `reference/missions/tuning.js` is the start of it.

```
src/main.ts        boot, loop, screens
src/tuning.ts      all numbers
src/sim/           foot, CNG, boats, traffic, needs, weather, tea, stones
src/jobs/          generator, run, rng, save (port of reference/missions)
src/world/         chunk loading, edge, ground, height, road lookup
src/render/        terrain, water, props, people, light, fog, camera
src/ui/            pixel kit, HUD, screens, text.en.ts
src/audio/
public/            world data and models, loaded at run time
```

## Publishing

- Build into `/docs` on `main` with `base: './'` and an empty `docs/.nojekyll`. GitHub Pages serves `main` + `/docs`.
- Push straight to `main` after every milestone, and more often if the page still plays. Never use GitHub Actions.
- Keep the handover files out of `/docs`.

## Look

- World: flat-shaded low poly, vertex colours, one shared material, calm natural colours, no texture images. Port the colours and shaders from `reference/lookdev/look.js` as they are.
- UI: pixel art. One UI pixel is 2 CSS px. Only the type sizes in `pixel.css`. Stepped corners, no rounded corners, no blur, no gradients, no italics. Panels stay small and hug their content.
- Mustard marks the one main action on a screen. Red means danger only.
- Do not add decoration, extra colours or glow.

## The world must feel big

- At least 70% of the frame must be ground the player can enter, in normal play. Lean the camera toward open ground.
- The map is final. Do not scale it, regenerate it or narrow its rivers.
- Never show an empty frame: in any view at least six things are visible besides open ground.

## People

- Nobody is hurt and nobody is armed. You stop a thief by getting in the way.
- The stone thieves are an invented gang with no name, party or badge. The river keepers are local volunteers. No real police, army, border force, flag, faith, estate owner, case or name does harm or appears.
- The border is a rope of floats on water and a row of pillars on land. A whistle blows and you turn back. Nobody shoots.
- Tea workers are skilled people at work. No jokes about poverty, no labels for their community.

## Performance targets (checked in the last milestone, but build with them in mind)

- Phone: 60 fps, at most 120 draw calls and 200k triangles. Laptop: 250 calls, 600k triangles.
- Instance everything that repeats, tea bushes first. Three detail levels for anything common. Nothing allocates per frame.
- First playable view within 5 MB.

## Known traps

- Use `THREE.Timer`, not `Clock`; `PCFShadowMap`, not the soft variant.
- Models have the front at +Z and the origin where they touch the ground or water.
- Some model parts are spare and must start hidden: `lower_sit`, `hat_mathal`, `hat_gamcha`, `leaf`, `load`.
- The chunk planes hold distance to the water's edge, not height. Above 128 is water. Use `edge()` in `world.js` for drawing and for movement, so what looks like water is water.
- The season moves the water. Never cache walkable ground across a season change.
- Shown kilometres are game metres / 100. Shown km/h is the real speed in game, m/s x 3.6.

## Keep this file current

Write `handover/STATUS.md` after every milestone: done, changed from the plan, next. If you resume after a break, read it first.
