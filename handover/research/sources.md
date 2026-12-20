# What was looked up, and where

Read on 20 December 2026. Pages were read in part, not in full.

## The stones

| Fact used | Source |
|---|---|
| Sada Pathor was stripped in August 2025. Stones were found hidden under sand in yards and homes, and taken back to the river by boat | https://bdnews24.com/bangladesh/8838f525852f |
| 12,000 cubic feet went back in one night | https://www.tbsnews.net/bangladesh/12000-cubic-feet-looted-stones-restored-sada-pathor-single-night-1211946 |
| 35,000 cubic feet had been recovered by then, of an estimated 18 million | https://www.thedailystar.net/environment/news/looted-stones-being-restored-sada-pathor-3962391 |
| Only tourist boats may go to Sada Pathor, since September 2025 | https://bdnews24.com/bangladesh/4c51b37cfaa8 |
| Leasing of all 17 stone quarries stopped in April 2025 | https://asianews.network/?p=291761 |
| A barki boat has two workers and takes 30 to 40 cubic feet | https://bdnews24.com/bangladesh/33eee053f311 |

So the job is bringing stones back, the thieves come in barkis of two, and your boat is a tourist boat.

## Tea

| Fact used | Source |
|---|---|
| A day's mark of 23 to 24 kg, wage cut below it | https://observerbd.com/news/502316 and https://bdnews24.com/bangladesh/6fate955e2 |
| Leaf that grows big loses its worth and is often left | https://bdnews24.com/bangladesh/6fate955e2 |
| 187 taka a day in 2026 | https://thefinancialexpress.com.bd/views/columns/the-bitter-business-of-making-tea |
| Plucking runs from about March to December, in rounds of 7 to 9 days | Banglapedia, Tea |
| Malnicherra was the first commercial garden, 1854 | https://www.dhakatribune.com/amp/opinion/op-ed/278229/the-history-and-the-economic-benefit-of |

A round of 7 to 9 days is 130 s in the game, so you can come back to a row in one shift.

## Places

| Fact used | Source |
|---|---|
| Ratargul: koroch and hijal trees, 6 to 9 m of water in the monsoon, about 3 m otherwise. Boats take 4 or 5 | Wikipedia, Ratargul Swamp Forest |
| Madhabkunda is 61 m high | Wikipedia, Madhabkunda waterfall |
| Hum Hum is 41 to 49 m high and hours on foot, with leeches and snakes | Wikipedia, Hum Hum waterfall |
| Tanguar Haor: 51 wetlands, about 100 square km. Birds in winter | UNB and The Daily Star |
| Sada Pathor is about 35 km from Sylhet. Boats from the Bholaganj ghat take 8 to 10 | Travel sites |

## Map data

| Data | Where |
|---|---|
| Roads, water, land use, borders | Overture Maps, release 2026-12-16.0, box 90.9, 24.08 to 92.55, 25.3. `pip install overturemaps`, then download `segment`, `water`, `land_use` and `division_area` as geoparquet |
| Land cover | ESA WorldCover 2021 v200, tile N24E090 |
| Water through the year | JRC Global Surface Water, occurrence layer, tile 90E 30N |
| Height | Mapzen terrarium tiles, zoom 12 |

To bake again: put those in one folder, run `bake.py`, `network.py`, then `channels.py` from `handover/tools/map`, each with that folder and `public/world`.
