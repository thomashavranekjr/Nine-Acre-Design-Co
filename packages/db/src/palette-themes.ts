// Round 2 core-palette exploration for Portersville Christian School: five directions that
// all stay blue + yellow. Hex values were chosen against @nineacre/color so every intended
// text pairing passes; the portal recomputes all contrast and ΔE numbers live, so the prose
// here stays qualitative.

export interface ThemeColor { key: string; name: string; hex: string; role: string; share?: number }
export interface PaletteTheme {
  id: string;
  name: string;
  approach: string;
  summary: string;
  tags: string[];
  colors: ThemeColor[];
  accents: { name: string; hex: string; use: string }[];
  /** Keys into colors/accents for the mini brand application. */
  preview: { header: string; headerText: string; rule: string; bg: string; text: string; muted: string; button: string; buttonText: string; tag: string; tagText: string };
  /** [foreground key, background key, what the pairing is for] */
  pairs: [string, string, string][];
  /** The primary blue and gold, compared to today's palette. */
  core: { blue: string; gold: string };
  rationale: { theory: string[]; equity: string[]; usage: string[]; tradeoffs: string[] };
}

export const paletteIntro =
  'Five directions for the core palette. Each keeps the blue-and-yellow pairing PCS is known for, and each takes a different position on how deep, how bright, and how warm that pairing should be. Every direction also tests a light accent for moments that need a third voice.';

export const paletteThemes: PaletteTheme[] = [
  {
    id: 'heritage',
    name: 'Heritage, refined',
    approach: 'Consolidate what PCS already owns',
    summary: 'One navy and one gold, chosen from the colors already in circulation, with tints and a warm paper added to give the palette range.',
    tags: ['Closest to today', 'Lowest transition cost'],
    colors: [
      { key: 'navy', name: 'PCS Navy', hex: '#0F365C', role: 'Primary', share: 45 },
      { key: 'gold', name: 'PCS Gold', hex: '#D4B038', role: 'Secondary', share: 15 },
      { key: 'paper', name: 'Paper', hex: '#F6F3EC', role: 'Background', share: 25 },
      { key: 'ink', name: 'Ink', hex: '#1C2430', role: 'Text', share: 7 },
      { key: 'ntint', name: 'Navy tint', hex: '#DCE5EE', role: 'Tint', share: 5 },
      { key: 'gtint', name: 'Gold tint', hex: '#F4EBCB', role: 'Tint', share: 3 },
    ],
    accents: [{ name: 'Harbor blue', hex: '#386A99', use: 'Links, charts and secondary buttons; replaces today’s light blue with a version that can carry text.' }],
    preview: { header: 'navy', headerText: 'paper', rule: 'gold', bg: 'paper', text: 'ink', muted: 'navy', button: 'gold', buttonText: 'navy', tag: 'ntint', tagText: 'navy' },
    pairs: [['paper', 'navy', 'Reversed headlines'], ['gold', 'navy', 'Gold on navy'], ['ink', 'paper', 'Body text'], ['navy', 'gtint', 'Navy on gold tint'], ['Harbor blue', 'paper', 'Links on paper']],
    core: { blue: 'navy', gold: 'gold' },
    rationale: {
      theory: [
        'Navy and gold sit almost opposite each other on the color wheel, so the pairing gets the maximum hue contrast available while each color stays calm on its own.',
        'The two also sit far apart in lightness. That value contrast, more than hue, is what keeps the pairing legible in grayscale and for people with color vision deficiencies.',
        'A warm paper instead of pure white softens the cool navy and lets the gold read as warm rather than brassy. It follows the 60-30-10 principle: a dominant neutral field, a strong primary, and a small, saturated accent.',
      ],
      equity: [
        'Both core colors already exist in PCS materials: the navy is one of today’s four variants and the gold one of today’s six yellows. Nothing a family recognizes changes.',
        'It resolves the audit’s consistency finding by naming one of each instead of ten. Choosing the mid-depth navy and the mid gold keeps both close to every variant they replace.',
        'The tints and paper fill the tonal gap the audit identified: there were no light tints or off-whites before.',
      ],
      usage: [
        'Navy leads: mastheads, primary buttons, athletics. Gold is the signal: rules, highlights and calls to action on navy.',
        'Gold never carries text on light backgrounds. On paper, use navy or ink for text and let gold appear as shapes and rules.',
        'Harbor blue is the third voice for links, data and secondary actions.',
      ],
      tradeoffs: [
        'The least visible change. If the goal is to signal a new chapter, this direction may read as maintenance rather than renewal.',
        'The gold is mid-saturation; next to a brighter competitor it can look slightly muted.',
      ],
    },
  },
  {
    id: 'bronze',
    name: 'Navy & bronze',
    approach: 'Deepen everything toward heritage',
    summary: 'A deeper navy with two golds from one family: an antique gold for dark grounds and a bronze that can finally carry text on light ones.',
    tags: ['Most traditional', 'Gold works on light grounds'],
    colors: [
      { key: 'navy', name: 'Deep navy', hex: '#14284B', role: 'Primary', share: 40 },
      { key: 'antique', name: 'Antique gold', hex: '#D6B565', role: 'Secondary (on dark)', share: 12 },
      { key: 'bronze', name: 'Bronze', hex: '#86641F', role: 'Secondary (on light)', share: 8 },
      { key: 'cream', name: 'Cream', hex: '#F3EEE3', role: 'Background', share: 28 },
      { key: 'ink', name: 'Ink', hex: '#1A1F2B', role: 'Text', share: 7 },
      { key: 'tint', name: 'Parchment', hex: '#E9DDC3', role: 'Tint', share: 5 },
    ],
    accents: [{ name: 'Oxblood', hex: '#7A3B32', use: 'Sparingly: honors, awards, commencement and the occasional athletics moment.' }],
    preview: { header: 'navy', headerText: 'cream', rule: 'antique', bg: 'cream', text: 'ink', muted: 'bronze', button: 'navy', buttonText: 'antique', tag: 'tint', tagText: 'bronze' },
    pairs: [['antique', 'navy', 'Gold on navy'], ['bronze', 'cream', 'Bronze text on cream'], ['ink', 'cream', 'Body text'], ['cream', 'navy', 'Reversed headlines'], ['Oxblood', 'cream', 'Accent text']],
    core: { blue: 'navy', gold: 'antique' },
    rationale: {
      theory: [
        'Lowering the gold’s lightness pulls it toward bronze without changing its hue. That keeps it in the same family as the antique gold, so the two read as one color in two values rather than two colors.',
        'Two values of one hue is a classic way to solve the light-ground problem: the lighter gold carries contrast on navy, the darker bronze carries contrast on cream.',
        'A deeper navy widens the value gap to the golds, and a cream ground keeps the overall temperature warm and institutional.',
      ],
      equity: [
        'The navy stays within a small step of today’s darkest navy, so the primary color reads as continuous.',
        'The audit found that no yellow could be used as text on white. Bronze answers that directly, giving gold a role on light backgrounds for the first time.',
        'Antique gold is a close neighbor of today’s muted golds, which keeps continuity for athletics and existing signage.',
      ],
      usage: [
        'Use antique gold only on navy and other dark grounds; use bronze only on cream and light grounds. Never swap them.',
        'Oxblood is a ceremonial accent. Keep it to small moments so it stays special.',
        'Photography with warm light suits this direction; cool, high-key photography will fight it.',
      ],
      tradeoffs: [
        'Two golds add a rule people have to follow. Without guidelines, they will be used interchangeably.',
        'The overall mood is traditional and serious. It may feel less energetic for admissions and younger grades.',
      ],
    },
  },
  {
    id: 'trueblue',
    name: 'True blue & sunlight',
    approach: 'Brighten toward energy and optimism',
    summary: 'A clear, mid-depth blue and a sunlit yellow on white. The most vivid and the most open of the directions.',
    tags: ['Most energetic', 'Biggest change'],
    colors: [
      { key: 'blue', name: 'True blue', hex: '#1F57A5', role: 'Primary', share: 35 },
      { key: 'sun', name: 'Sunlight', hex: '#F7C948', role: 'Secondary', share: 15 },
      { key: 'white', name: 'White', hex: '#FFFFFF', role: 'Background', share: 35 },
      { key: 'ink', name: 'Ink navy', hex: '#14213D', role: 'Text', share: 8 },
      { key: 'sky', name: 'Sky tint', hex: '#DCEAF8', role: 'Tint', share: 4 },
      { key: 'suntint', name: 'Sun tint', hex: '#FDF1C7', role: 'Tint', share: 3 },
    ],
    accents: [
      { name: 'Sky', hex: '#79B8E8', use: 'Illustration, backgrounds behind ink text, younger grades.' },
      { name: 'Coral', hex: '#C94A31', use: 'A warm spark for events and alerts. Very small doses.' },
    ],
    preview: { header: 'blue', headerText: 'white', rule: 'sun', bg: 'white', text: 'ink', muted: 'blue', button: 'sun', buttonText: 'ink', tag: 'sky', tagText: 'ink' },
    pairs: [['white', 'blue', 'Reversed headlines'], ['sun', 'blue', 'Yellow on blue'], ['ink', 'sun', 'Ink on yellow buttons'], ['ink', 'white', 'Body text'], ['Coral', 'white', 'Accent text']],
    core: { blue: 'blue', gold: 'sun' },
    rationale: {
      theory: [
        'Raising the blue’s lightness and chroma moves it from navy toward a true, saturated blue. Saturated blue and yellow are near-complements, and at this intensity they create the strongest simultaneous contrast of any direction: each makes the other look brighter.',
        'Because the blue is lighter, the value gap to yellow narrows. Ink navy takes over body text so the blue can stay a brand color rather than a text color.',
        'Pure white keeps the field clean and lets the two saturated colors do all the work.',
      ],
      equity: [
        'Sunlight is very close to today’s brighter yellows, so the yellow half of the identity carries straight over.',
        'The blue is the largest departure in this exploration. It keeps the blue identity but changes its character from formal to open.',
        'Sky tint gives the light blue that exists today a defined job instead of an ambiguous one.',
      ],
      usage: [
        'Yellow buttons always take ink navy text, never white.',
        'Use the blue in large fields and the yellow in small, high-impact moments; at equal areas they compete.',
        'Coral is an exception color for events and alerts, not part of everyday materials.',
      ],
      tradeoffs: [
        'The most visible change; it will need a deliberate rollout and may feel less “established” to alumni.',
        'The blue–yellow axis is the one tritanopia affects most. This direction relies on value contrast to stay distinct, so keep yellow on blue rather than blue next to yellow on white.',
      ],
    },
  },
  {
    id: 'midnight',
    name: 'Midnight & marigold',
    approach: 'Push contrast to the maximum',
    summary: 'A near-black navy with a warm marigold. Bold, modern and the highest-contrast pairing in the set.',
    tags: ['Highest contrast', 'Most modern'],
    colors: [
      { key: 'midnight', name: 'Midnight', hex: '#0C1D33', role: 'Primary', share: 40 },
      { key: 'marigold', name: 'Marigold', hex: '#EFA521', role: 'Secondary', share: 12 },
      { key: 'paper', name: 'Paper', hex: '#F8F4EC', role: 'Background', share: 30 },
      { key: 'slate', name: 'Slate', hex: '#4A5A6E', role: 'Secondary text', share: 8 },
      { key: 'mtint', name: 'Mist', hex: '#D5DCE6', role: 'Tint', share: 6 },
      { key: 'gtint', name: 'Marigold tint', hex: '#FBE7C2', role: 'Tint', share: 4 },
    ],
    accents: [{ name: 'Teal', hex: '#26706C', use: 'Wayfinding, data and STEM programs; a cool counterweight to marigold.' }],
    preview: { header: 'midnight', headerText: 'paper', rule: 'marigold', bg: 'paper', text: 'midnight', muted: 'slate', button: 'marigold', buttonText: 'midnight', tag: 'gtint', tagText: 'midnight' },
    pairs: [['marigold', 'midnight', 'Marigold on midnight'], ['paper', 'midnight', 'Reversed headlines'], ['midnight', 'paper', 'Body text'], ['slate', 'paper', 'Secondary text'], ['Teal', 'paper', 'Accent text']],
    core: { blue: 'midnight', gold: 'marigold' },
    rationale: {
      theory: [
        'Shifting the yellow toward orange (marigold) increases its warmth, and pairing it with an almost-black navy creates the widest value and temperature contrast in the exploration.',
        'Warm colors advance and cool colors recede. A small amount of marigold on a large midnight field will always read first, which makes it an efficient signal color.',
        'Teal sits between the two on the wheel and borrows a little of each, so it can join the palette without becoming a fourth competing voice.',
      ],
      equity: [
        'Midnight is a deeper version of today’s darkest navy, so the primary reads as an evolution rather than a replacement.',
        'Marigold is warmer than any current yellow. It is the most noticeable change on the gold side and gives PCS a more distinctive yellow than the common athletic golds.',
        'Slate adds the mid-dark neutral the audit found missing.',
      ],
      usage: [
        'Midnight works like black: use it for type, large fields and photography overlays.',
        'Marigold is reserved for emphasis. If more than about one tenth of a layout is marigold, it stops reading as a signal.',
        'Use slate for captions and secondary text on paper.',
      ],
      tradeoffs: [
        'Midnight can read as black in print and small sizes, which loses some of the “blue” identity.',
        'Marigold leans orange in some print processes; it needs a defined spot color.',
      ],
    },
  },
  {
    id: 'harbor',
    name: 'Harbor slate & brass',
    approach: 'Soften toward calm, tied to “A Christian Harbor”',
    summary: 'A weathered slate blue, warm brass and sea glass: a quieter palette that echoes the harbor language families use to describe PCS.',
    tags: ['Calmest', 'Story-led'],
    colors: [
      { key: 'slate', name: 'Harbor slate', hex: '#2C4A66', role: 'Primary', share: 35 },
      { key: 'brass', name: 'Brass', hex: '#D2B36A', role: 'Secondary', share: 12 },
      { key: 'fog', name: 'Fog', hex: '#F4F6F7', role: 'Background', share: 33 },
      { key: 'ink', name: 'Ink', hex: '#1E2A36', role: 'Text', share: 10 },
      { key: 'stint', name: 'Slate tint', hex: '#DDE6EC', role: 'Tint', share: 5 },
      { key: 'seaglass', name: 'Sea glass', hex: '#CFE3DB', role: 'Tint', share: 5 },
    ],
    accents: [{ name: 'Deep sea glass', hex: '#6FA897', use: 'Graphic accents and illustration only; pair with ink, never as text.' }],
    preview: { header: 'slate', headerText: 'fog', rule: 'brass', bg: 'fog', text: 'ink', muted: 'slate', button: 'brass', buttonText: 'ink', tag: 'seaglass', tagText: 'slate' },
    pairs: [['brass', 'slate', 'Brass on slate'], ['fog', 'slate', 'Reversed headlines'], ['ink', 'fog', 'Body text'], ['ink', 'brass', 'Ink on brass buttons'], ['slate', 'seaglass', 'Slate on sea glass']],
    core: { blue: 'slate', gold: 'brass' },
    rationale: {
      theory: [
        'Lowering the chroma of both colors (a grayer blue, a softer brass) keeps the complementary relationship but turns the volume down. Muted complements feel calm and trustworthy rather than loud.',
        'Sea glass is an analogous neighbor of the slate, so it extends the palette without adding contrast. It works as a soft field behind navy text.',
        'A cool fog ground keeps the whole palette in one temperature family, with brass as the only warm note.',
      ],
      equity: [
        'This is the only direction built from the brand language itself: the audit’s first pillar is “A Christian Harbor”, and slate, brass and sea glass are harbor materials.',
        'Harbor slate stays close to today’s lighter navies; brass is a softened version of today’s muted golds.',
        'Sea glass gives the supporting-color role a clear purpose, which the audit found thin today.',
      ],
      usage: [
        'Brass on slate works for headlines and emphasis; for long text on slate, use fog.',
        'Sea glass is a background and illustration color. Text on it should be slate or ink.',
        'This direction suits the parent-facing and spiritual-life materials especially well.',
      ],
      tradeoffs: [
        'The lowest-contrast direction overall. It needs care in athletics and signage, where impact at a distance matters.',
        'The muted blue moves PCS away from the crisp navy many families associate with the school.',
      ],
    },
  },
];
