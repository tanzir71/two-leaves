// Every number the jobs use. Change it here, never in the logic. Nothing here has been playtested by a person.
export const START = { money: 600, lives: 3, siteId: 0 } // everyone starts at home in Sylhet
export const HEAT = {
  at: (n: number) => Math.min(4.6, 1 + 0.85 * Math.log(1 + n / 2.8)), // climbs fast, then flattens: 1.0, 2.3 by job 10, 3.1 by job 30
  breatherEvery: 5,
  breather: 0.6, // every fifth job is easier
  offers: [0.6, 0.9, 1.15], // calm, fair, bold
  maxTwists: 3,
}
/** Hard floors. Whatever the heat says, a person must be able to do it. */
export const LIMITS = {
  slackMin: 1.3,
  slackMax: 2.0,
  warnS: 3,
  maxJobS: 12 * 60,
  maxDriveM: 3200,
  minLegM: 500,
  boatsAtOnce: 5,
}
/** Average metres per second, with stops and turns. */
export const PACE = { cng: 12, boat: 5.2, row: 1.9, walk: 2.7, dwellS: 12, transferS: 8 }
/** The year turns by itself, so a long run sees every season. */
export const YEAR = { order: ['spring', 'monsoon', 'autumn', 'winter'], jobsEach: 8 }
export const MEMORY = { types: 2, sites: 5, areas: 3 } // what the generator avoids repeating
export const SCORE = {
  perMinute: 70,
  heatBonus: 0.22,
  perPerson: 25,
  near: [40, 100],
  perKg: 12,
  perCft: 1.2,
  streakCap: 3,
  streakJob: 0.1,
  streakNear: 0.01,
  failPenalty: 0.3,
  postcard: 500,
}
export const PAY = { perMinute: 62, heatBonus: 0.25, perKg: 9, perCft: 1.1, round: 10 }

/** Plucking. Weights are real, the clock is not: a shift is 4 minutes and the mark is 24 kg, the weight a day's wage is tied to. */
export const TEA = {
  freshAt: 0.55,
  coarseAt: 1.05,
  oldest: 1.6, // age of the new shoots. 0.55 to 1.05 is two leaves and a bud
  freshKg: 0.13,
  coarseKg: 0.17, // a bush at its best, and overgrown: heavier, worth less
  reachM: 1.7,
  perSecond: 3.2,
  rhythm: { beatS: 0.5, windowS: 0.13, step: 0.04, cap: 1.5 }, // pluck on the beat and the hands go up to half as fast again
  walkMs: 3.4,
  pluckMs: 1.6,
  miss: 0.35, // plucking at a full walk leaves a third of the leaf behind
  basketKg: 14,
  fullSlow: 0.35, // a full basket costs a third of your speed
  wiltAfterS: 100,
  wiltPerS: 0.0035, // leaf pressed in a basket heats and spoils
  coarsePays: 0.35,
  gradeA: 0.08,
  gradeB: 0.22, // share of coarse leaf allowed in each grade
  gradePay: { A: 1.25, B: 1, C: 0.75 },
  wetDock: 0.12,
  growS: 260,
  rainGrow: 1.5,
  markKg: 24,
  shiftS: 240,
}
/** Stones, in cubic feet. A barki takes about 35. */
export const STONE = {
  bedCft: 90,
  barkiCft: 35,
  loadPerS: 2.2,
  thiefMs: 7,
  ladenMs: 5.2,
  boatMs: 8,
  holdCft: 90,
  fullSlow: 0.45, // your own hold, and what a full one costs in speed
  whistleM: 30,
  whistleS: 10,
  boltS: 3, // a whistle makes loading boats leave early
  lampM: 30,
  blockM: 7,
  blockS: 1.2, // lie across a laden boat and it throws its load in the river
  hookM: 9,
  hookS: 4, // only with keepers aboard: take the load instead of chasing it
  liftS: 5,
  dropS: 3,
  sunkS: 90, // lift a dumped load, put it back on a bed, how long before another boat finds it
  backAfterS: 6,
  winShare: 0.75,
  goodShare: 0.9,
}
/** Needs run from 1 to 0. Prices in taka. A full tank is 9,000 m of road or river, 90 km as shown. */
export const CARE = {
  fuelM: 9000,
  energyS: 15 * 60,
  vehicleHits: 8,
  low: 0.2,
  tea: 100,
  teaEnergy: 0.4,
  steadyHands: 2,
  steadyS: 180,
  meal: 120,
  mealEnergy: 1,
  water: 10,
  waterEnergy: 0.15,
  gasPerFill: 260,
  repair: 400,
  busPer100M: 1,
}
export const TOOLS = {
  // bought once, in any order. Three steps each
  basket: { name: 'Basket', adds: [2, 4, 7], unit: 'kg', price: [900, 2200, 5200] },
  lamp: { name: 'Lamp', adds: [6, 12, 20], unit: 'm', price: [700, 1800, 4200] },
  engine: { name: 'Boat engine', adds: [0.08, 0.16, 0.26], unit: 'speed', price: [1600, 3800, 8400] },
  whistle: { name: 'Whistle', adds: [6, 12, 20], unit: 'm', price: [500, 1300, 3000] },
  boots: { name: 'Boots', adds: [0.06, 0.12, 0.2], unit: 'walk', price: [600, 1500, 3600] },
}
export const SAVE = { key: 'two-leaves', everyS: 20, keepRuns: 50, version: 1 }
export const MOVE = { tickS: 1 / 60, runMs: 5, walkRampS: 0.2, wadeM: 4, shoalM: 0.6, scaleM: 5, firstKg: 13 }
export const VIEW = { footM: 30, boatM: 46, cngM: 40, fastM: 74, shadowPx: 2048, chartM: 496, hudHz: 10 }
export const ROADWAY = {
  maxMs: 15,
  reverseMs: 5,
  steerDegS: 95,
  fastSteerDegS: 45,
  brakeMs2: 9,
  rampS: 2.6,
  offroadFactor: 0.4,
  pushMs: 1.5,
  repairS: 15,
  serviceM: 20,
  enterM: 5,
  closeM: 1.5,
  safeS: 1,
  spawnM: 109,
  despawnM: 162,
  assistM: 600,
}
export const DAY = { durationS: 1200, startHour: 10 }
export const BOATS = {
  tourist_nouka: [8, 60, 1.8],
  dingi: [2.4, 80, 1],
  engine_nouka: [7, 55, 2],
  haor_houseboat: [6, 35, 3.5],
} as const
export const SAIL = {
  sideDrag: 2.5,
  routeLookM: 10,
  cruiseM: 6,
  groundM: 3,
  quietS: 3,
  noiseM: 25,
  spotM: 14,
}
export const JOB = { weighS: 20, boardS: 0.6, arrivalMs: 2.2 }
export const CHANNEL = { cellM: 4, marginM: 96, heapRangeM: 160, heapGapM: 28, digS: 2, reachM: 10 }
export const WEATHER = {
  leechS: 40,
  leechWarningS: 4,
  drain: 0.05,
  crewMs: 3.5,
  crewRadiusM: 6,
  crewReturnS: 35,
  rainDrops: 380,
  blendS: 20,
  stormStartS: 40,
  stormDurationS: 50,
  forecastS: 20,
}
export const OUTING = {
  walkMs: 2.7,
  spaceM: 1.4,
  waitM: 12,
  slipS: 4,
  waterRatio: 0.18,
  bailPerS: 0.1,
  crestS: 7,
  warningS: 3,
  photoS: 1,
  footM: 14,
  boatM: 40,
  noiseLimit: 0.3,
  fleeAt: 0.6,
  returnS: 5,
}
export const AUDIO = { scheduleMs: 80, fadeS: 0.66 }
export const DETAIL = {
  nearM: 30,
  midM: 62,
  phoneNearM: 18,
  phoneMidM: 36,
  phoneShadowPx: 1024,
  phoneRatio: 1,
  desktopRatio: 1.5,
}
export const FRAMING = { goal: 0.75, sampleS: 0.45, smoothS: 0.6 }
