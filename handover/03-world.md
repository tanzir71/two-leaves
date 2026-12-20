# World

Sylhet Division, baked from real maps. Load it, do not regenerate it. `reference/lookdev/world.js` is a working reader: port it first.

## Scale

- **Countryside: 1 game metre = 10 real metres. At the middle of each of the 24 places: about 3.3 real metres.** The map swells around each place and gives the room back further out, so a garden or a river feels its true size and the drive between two towns stays a few minutes.
- x runs east, z runs south. 0, 0 is the north-west corner. The world is 15,360 x 13,312 m.
- Show players real-feeling kilometres: game metres / 100.
- `handover/tools/map/lens.py` turns real longitude and latitude into game metres and back. Codex should not need it.

| Place | Width in game, winter and monsoon |
|---|---|
| Surma at the Keane Bridge | 35 m, 38 m |
| Dhalai at Sada Pathor | 68 m, 91 m |
| Piyain at Jaflong | 74 m, 77 m |
| Lobha at Lobhachhara | 36 m, 41 m |
| Open water in Tanguar Haor | 94 m, 430 m |
| Open water in Hakaluki Haor | 64 m, 651 m |

| Drive from Sylhet | In game | By CNG |
|---|---|---|
| Malnicherra | 868 m | 1 min 10 s |
| Ratargul | 2,113 m | 3 min |
| Sada Pathor | 4,124 m | 6 min |
| Jaflong | 5,858 m | 8 min |
| Sreemangal | 8,308 m | 12 min |

Jobs never ask for a drive over 3,200 m. Further than that, the night bus takes you. Free driving has no limit.

## Files in `public/world`

| File | What |
|---|---|
| `manifest.json` | Size, chunk and cell size, plane names, height step |
| `chunks/{i}_{j}.gz` | 195 land and water chunks, 15 across and 13 down, 1,024 m each. 3.7 MB in all |
| `places.json` | The 24 places and everything a job needs there |
| `roads.json` | 937 road lines, 244 km. `c` is `main`, `road` or `lane`, `p` is the points |
| `routes.json` | The road line between two places up to 5,000 m apart, key `i-j` with the smaller id first |
| `rivers.json` | 12 named rivers in Bangla and Latin, with centre lines, for names on the chart |
| `border.json` | The border, one line |

### Chunk format

Gzip. Four planes of 130 x 130 bytes, one after the other: 128 cells plus one cell of overlap on each side. A cell is 8 m.

| Plane | Meaning |
|---|---|
| 0 dry | Metres to the water's edge in winter: `v - 128`. Over 128 is water |
| 1 flood | The same for the monsoon |
| 2 ground | Ground id, plus 128 outside Bangladesh |
| 3 height | Height of the land above water in steps of 0.4 m |

**The water's edge is `dry + (flood - dry) x level`**, sampled bilinearly, plus the small wobble in `edge()`. Level is 0 in winter, 0.3 in spring, 0.55 in autumn, 1 in the monsoon. Never draw it as 8 m steps.

Ground ids: 1 field, 2 village trees, 3 forest, 4 tea, 5 grass, 6 sand and stones, 7 town, 8 haor bed, 9 swamp forest.

### `places.json`

| Field | What |
|---|---|
| `key`, `id`, `en`, `bn`, `spot`, `kind` | Names. `kind` is town, tea, forest, swamp, stone, falls, river or haor |
| `x`, `z`, `r` | The viewpoint, and how far the place reaches |
| `board`, `road` | Where the job board stands, and the end of the road |
| `sections` | Tea sections: centre and turn in degrees. 90 in all |
| `weigh` | The weigh shed |
| `beds`, `exits`, `exitM` | 8 stone beds with radius, two ways out for thieves and how far each is by water |
| `ghat`, `boat` | The boat landing, and the boat route with its length |
| `trail` | The walk, with its length |
| `links` | `[place id, road metres]` to every other place, nearest first |

**Tea sections.** Rows 2 m apart, bushes 1.5 m apart, 18 rows of 26 around the centre, turned by `rot`. `newShift()` in `tea.js` and the look reference use the same grid, so a bush you see is a bush you can pluck. Between sections, fill tea ground with the same rows as scenery.

## The places

| Place | Kind | What it can host |
|---|---|---|
| Sylhet | town | Home. Keane Bridge, clock tower, tools |
| Malnicherra | tea | 12 sections |
| Khadimnagar | forest | 12 sections, a 482 m trail |
| Ratargul | swamp | Boat 282 m among the trees |
| Sada Pathor | stone | 8 beds, boat 342 m |
| Utmachhara | stone | 8 beds, boat 133 m |
| Bichnakandi | stone | 8 beds, boat 675 m |
| Panthumai | falls | A village and a view of the falls over the border |
| Jaflong | stone | 8 beds, boat 527 m, 4 sections, the hanging bridge |
| Rangpani | stone | 8 beds |
| Lalakhal | river | Boat 1,068 m, 12 sections |
| Lobhachhara | stone | 8 beds, boat 625 m, 10 sections |
| Hakaluki Haor | haor | Boat 837 m, birds |
| Madhabkunda | falls | Trail 475 m, 11 sections |
| Madhabpur Lake | tea | 12 sections around a lake |
| Lawachara | forest | Trail 264 m, gibbons, the railway |
| Sreemangal | tea | 12 sections, the seven-layer tea stall |
| Baikka Beel | haor | Boat 602 m, birds, a watchtower |
| Hum Hum | falls | Trail 567 m |
| Satchari | forest | Trail 260 m, 5 sections |
| Sunamganj | town | Houseboat ghat, boat 117 m |
| Tanguar Haor | haor | Boat 1,149 m. The road ends at Tahirpur ghat |
| Niladri Lake | river | Boat 116 m on blue quarry water |
| Shimul Bagan | river | Red silk-cotton trees, boat 260 m |

The props that make each place are in `reference/lookdev/shots.js`, one entry a place.

## Rules

- **Who can go where.** On foot: dry ground and up to 4 m into shallow water. CNG: roads, lanes, dry field and sand, not tea, forest or swamp. Boats: more than 0.6 m inside the edge. `CAN` in `scene.js` has the tests.
- **Monsoon** covers 40% of the land inside the border, winter 14%. Roads over water become bridges: the ribbon code in `scene.js` lifts them.
- **Boat routes hold water in every season** their jobs run, at least 9 m each side of the line before the wobble. `handover/tools/map/channels.py` made sure of it.
- **The border** comes from ground ids over 127. Land beyond it is drawn, so the Meghalaya hills stand behind Jaflong, but nobody can enter it. Beds sit at least 28 m inside, boat routes at least 14 m.
- Places, roads and rivers are real. Shops, sheds, stalls and the exact line of a trail are placed for the game.

## Filling the land

Nothing on land is stored but tea sections. Place props by a hash of cell position and ground type, as `scene.js` does, so every player sees the same trees. Keep `hides()`: a prop may not stand where it would cover playable ground from the camera.
