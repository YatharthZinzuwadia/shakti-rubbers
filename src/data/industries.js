// The eight industries the old site lists (shakti.net.in/industries-and-applications). The old pages carried
// copied boilerplate, so each intro here is written only from what the product pages say about that trade.
// `old` keeps the old URL slug for redirects; `image` is the part that best stands for the trade.
import { products } from './products.js'

export const industries = [
  {
    slug: 'chemical-petrochemical-fertilizer', h1: 'Rubber parts for chemical and fertiliser plants', stress: 'resist virtually all acids, alkalis and solvents', label: 'Chemical and fertiliser', old: 'chemical,petrochemical-and-fertilizer',
    name: 'Chemical, petrochemical and fertiliser', short: 'Lined valves, PTFE and joints for corrosive lines',
    intro: 'For corrosive media: fully rubber-lined check valve parts in EPDM and Viton, PTFE spares that resist virtually all acids, alkalis and solvents, diaphragms and expansion joints.',
    image: 'wafer-check-valve-spares',
  },
  {
    slug: 'valves', h1: 'Rubber parts for valve makers', stress: 'butterfly valve seats and packing sets', label: 'Valve makers', old: 'valves-industries',
    name: 'Valve makers', short: 'Seats, sleeves, seals and packing sets',
    intro: 'Rings, gaskets, bushings, washers, seals, butterfly valve seats and packing sets for valve makers, specified by temperature, media and cycling.',
    image: 'butterfly-valve-spares',
  },
  {
    slug: 'power-plants', h1: 'Rubber parts for power plants', stress: 'duct and bus duct bellows', label: 'Power plants', old: 'power-plants',
    name: 'Power plants', short: 'Expansion joints, duct bellows and valve sleeves',
    intro: 'Expansion joints, duct and bus duct bellows, valve sleeves and gaskets for power stations.',
    image: 'expansion-joint-assembly',
  },
  {
    slug: 'defence-aerospace', h1: 'Rubber parts for defence and aerospace', stress: 'cutless bearings for naval ships', label: 'Defence and aerospace', old: 'defence-and-aerospace',
    name: 'Defence and aerospace', short: 'Bearings for naval ships, seals and diaphragms',
    intro: 'Rubber-lined cutless bearings for naval ships, with seals, O-rings and diaphragms, made under a third-party registered ISO 9001:2015 system.',
    image: 'cutless-bearing-rudder-1',
  },
  {
    slug: 'oil-gas-minerals', h1: 'Rubber parts for oil, gas and minerals', stress: 'keep solids out of the arch', label: 'Oil, gas and minerals', old: 'oil,gas-and-minerals-industries',
    name: 'Oil, gas and minerals', short: 'Slurry pump parts, pinch sleeves and hoses',
    intro: 'High-abrasion rubber for slurry pumps, pinch valve sleeves, filled arch joints that keep solids out of the arch, and oil-resistant hose.',
    image: 'impellers',
  },
  {
    slug: 'nuclear-thermal', h1: 'Rubber parts for nuclear and thermal plants', stress: 'close a gap with no friction', label: 'Nuclear and thermal', old: 'nuclear-and-thermal',
    name: 'Nuclear and thermal', short: 'Rubber lining, inflatable seals and joints',
    intro: 'Rubber lining for nuclear plant installations, inflatable seals that close a gap with no friction, and expansion joints for thermal plants.',
    image: 'air-inflatable-seal',
  },
  {
    slug: 'water-treatment-cooling-towers', h1: 'Rubber parts for water treatment and cooling towers', stress: 'music note seals for dam gates and tunnels', label: 'Water treatment', old: 'water-treatment-and-supply-cooling-tower',
    name: 'Water treatment and cooling towers', short: 'Dam gate seals, joints and valve sleeves',
    intro: 'Single arch joints for water and waste treatment, butterfly and knife gate valve sleeves, and music note seals for dam gates and tunnels.',
    image: 'music-note-seal-2',
  },
  {
    slug: 'food-beverage-pharma', h1: 'Rubber parts for food, beverage and pharma', stress: 'Food grade pinch valve sleeves', label: 'Food and pharma', old: 'food-and-beverage,pharmaceuticals',
    name: 'Food, beverage and pharma', short: 'Food grade sleeves, sheet and inflatable seals',
    intro: 'Food grade pinch valve sleeves, rubber sheet for food use, silicone parts and inflatable seals for pharma plants.',
    image: 'pinch-valve-muffs',
  },
]

export const industryBySlug = Object.fromEntries(industries.map((i) => [i.slug, i]))
export const productsFor = (slug) => products.filter((p) => p.industries.includes(slug))

for (const p of products) for (const s of p.industries) if (!industryBySlug[s]) throw new Error(`industries.js: ${p.slug} names unknown industry ${s}`)
