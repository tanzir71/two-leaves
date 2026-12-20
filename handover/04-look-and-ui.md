# Look and UI

Two layers that stay separate: a calm low-poly world, and a crisp pixel-art interface on top.

Figma: https://www.figma.com/design/aXkMHefpNmBLVyhFbDlgyQ/Sylhet

| Page | What | Link |
|---|---|---|
| Screens | 24 desktop screens, 1440 x 810 | [Screens](https://www.figma.com/design/aXkMHefpNmBLVyhFbDlgyQ/Sylhet?node-id=0-1) |
| Phone | 6 layouts, 844 x 390 | [Phone](https://www.figma.com/design/aXkMHefpNmBLVyhFbDlgyQ/Sylhet?node-id=2-25) |
| Pixel kit | Colours, type, panels, controls, HUD parts, icons and sprites, as components | [Pixel kit](https://www.figma.com/design/aXkMHefpNmBLVyhFbDlgyQ/Sylhet?node-id=2-26) |
| Map and places | The whole map with its 24 places, and an engine frame of each | [Map and places](https://www.figma.com/design/aXkMHefpNmBLVyhFbDlgyQ/Sylhet?node-id=2-27) |
| Models | All 115 models | [Models](https://www.figma.com/design/aXkMHefpNmBLVyhFbDlgyQ/Sylhet?node-id=2-28) |

The same screens are live HTML in `reference/ui`. **Where Figma and the HTML differ, follow the HTML.** PNGs are in `handover/screens`.

## The pixel UI

Port `pixel.css`, `pixel.js`, `parts.js` and `icons.js`. Take markup from `screens.js`.

- **Grid.** One UI pixel is 2 CSS px. On screens under 900 px wide, keep 2 px and use the phone layouts. Over 2,200 px wide, scale the whole UI by 1.5 or 2, nothing between.
- **Size.** Panels hug their content. Make room by cutting words, not by growing the panel. In play the HUD is four small corner pieces and one strip, nothing else.
- **Type.** Jersey 10 at 18.667 for detail, 37.333 for scores and card titles, 56 for page titles, 74.667 for the final score. Jersey 15 at 27 px for names, labels and buttons. These sizes land on whole pixels. Use no others.
- **Other scripts.** `bangla()` draws a bold font at 14, 18 or 20 px, keeps only solid pixels and scales them up. Cache the result per string. Always set `aria-label`.
- **Panels.** `panelCss()` gives nine 9-slice borders: ink, paper, line, pick, slot, mustard, red, teal, mint. Generate once at start. The frame is drawn 12 px deep and takes 8 px of layout.
- **Vertical centring.** Centre text on the face you can see. Flat panels (ink, line, pick, slot) get equal padding above and below. Bevelled ones (paper, mustard, red, teal, mint) get 4 px more below, because the lip eats 4 px. `pd()` in `parts.js` does this. Put text in a flex row, never as bare inline text, or the browser adds stray line height.
- **Buttons, chips and one-line tags** are 38 to 42 px high. A score pop is a small ink tag for about a second, not a banner.
- **Icons** are 24 px, drawn on a 12 by 12 grid. Pickers may use 48 px.
- **Sprites** are made from the 3D models and always shown at their own size, so one sprite pixel is 2 px. Never scale them.
- **Motion.** Steps, not easing: 2 to 4 frames for a press, a blink or a panel opening. Numbers count up in steps.
- **On a phone** only six layouts are drawn. Build the rest from the same panels: one panel at a time, at its desktop size, the action button bottom left, lists that scroll inside the panel.
- **Clear type.** A setting that swaps the pixel fonts for a plain one at 16 px and up.

| Colour | Hex | Use |
|---|---|---|
| ink | #0E2A2E | Panels, outlines |
| raise | #1B464A | Insets |
| paper | #F1EDDD | Cards, main text |
| shade | #CFC7A6 | Lower edge of paper |
| muted | #A3BDB5 | Second text on ink |
| muted on paper | #4F6966 | Second text on paper |
| mustard | #F0B32E | The one main action, rewards |
| red | #E2502F | Danger only |
| teal | #1E7A78 | Water on the chart, calm accents |
| mint | #86C5AE | Safe, filled |
| sky | #58B0D0 | Water to drink |

### Parts of the playing screen

| Part | Where | Holds |
|---|---|---|
| Place sign | Top left | The place in Bangla and Latin, one line of state: section, weather, time |
| Job strip | Top middle | Job number, what to do, one line with the clock, one amount with a bar |
| Score | Top right | Score and streak |
| Who is with you | Under the score | Faces, only while someone is with you |
| State | Bottom left | Energy, gas, CNG or boat. One big number, one bar for what you carry, one line that says what to do next |
| Chart window | Bottom right | 496 m across. Red squares are laden boats, paper squares empty ones, mustard where to go |
| Keys | Bottom middle | Up to three, only the ones that work now. Fades after 20 s without change |
| Beat | Above your head | Leaf, five steps and the multiplier. The lit step is the beat, so it can be played by eye |
| Edge tag | Screen edge, at the height of the thing | Red: a laden boat off the screen, with metres and seconds to go |

**Watermark.** `tanziro.com` in the bottom right of every screen, 24 px from the side and 12 px from the bottom, 80% opacity with a faint dark edge so it reads on any ground. It links to https://tanziro.com. The chart window sits above it.

## The 3D world

Port from `reference/lookdev`: `look.js` holds the palettes, the moods, the fog, the lamp and the water shader. `scene.js` draws terrain, roads, tea rows and props. `shots.js` has 17 game moments and a view of every place.

- **Camera:** orthographic, offset (1, 1, 1), looking toward -x, -z. Screen right is +x -z. The player sits away from the nearer edge so the frame fills with ground they can enter.

| Doing | View height |
|---|---|
| Plucking, walking | 28 to 36 m |
| Hooking a boat | 32 m |
| Boat trip, raid | 46 m |
| Rowing in the swamp | 34 m |
| CNG, slow to fast | 40 to 74 m |
| Open haor | 60 m |

- **Moods:** day, dawn, morning fog, dusk, night, storm, in `MOOD`. Dawn and dusk are calm, not orange. Blend between them over 20 s.
- **Water** has a colour and a clearness for each kind of place, in `WATER`. At Sada Pathor, Jaflong and Bichnakandi you see the bed: that is the point of the place.
- **Tea** is one pale bush model tinted by its state, in `TEA` in `scene.js`: fresh #93ae6e, plucked #5c7b55, coarse #8a8e66. With colour-safe leaf on, fresh bushes also stand 15% taller.
- **The lamp** at night is a circle of light on the water, 30 m at most. Outside it boats are dark shapes, still readable.
- One sun, one shadow map that follows the camera and snaps to its texels.
- Fog is a ring on the ground around the player, not depth fog.

### Models

115 models, 64,279 triangles, 5.0 MB. `public/models/manifest.json` lists sizes, parts and socket names.

- **Sockets** say where things go: `seat`, `cargo_0` to `cargo_7`, `bow`, `hook`, `crew_0`, `lamp`, `smoke`, `wake_l` and `wake_r` on boats and vehicles, `hand_l`, `hand_r` and `beam` on people, `scale` and `clerk` in the weigh shed, `keeper` and `bench` at the tea stall, `pump`, `deck`, `view`, `spray`, `mooring`.
- **People** are jointed at the hips, shoulders, waist and neck. Walk, pluck, row, dig and lift are turns of those parts in code. `shots.js` has the poses. Seated people swap `lower_stand`, `leg_l` and `leg_r` for `lower_sit`.
- One double-sided vertex-colour material with shading baked in. Keep it to one material.
- New models: add to `handover/tools/models/` in the same style and run `build_assets.py`.

The look reference is not optimised. Treat it as the picture to match, not the way to draw it.
