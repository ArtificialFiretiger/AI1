// Curated world & contemporary single-lane rhythm presets (32 steps = 2 bars of 16).
// Each bar array uses 0..15 indices; objects allow custom velocity, roll, or pitch.

export const RHYTHM_CATEGORIES = [
  'Afro-Cuban & Caribbean',
  'Brazilian',
  'West African',
  'Middle Eastern & North African',
  'Universal & Contemporary',
];

function buildBar(hits) {
  const bar = Array.from({ length: 16 }, () => null);
  for (const hit of hits) {
    if (typeof hit === 'number') {
      if (hit >= 0 && hit < 16) bar[hit] = { velocity: 108, roll: 1, pitch: 0 };
    } else if (hit && hit.step >= 0 && hit.step < 16) {
      bar[hit.step] = {
        velocity: hit.vel ?? 108,
        roll: hit.roll ?? 1,
        pitch: hit.pitch ?? 0,
      };
    }
  }
  return bar;
}

function makeRhythm({ id, name, category, feel, description, bar1, bar2 }) {
  const b1 = buildBar(bar1);
  const b2 = buildBar(bar2 ?? bar1);
  return {
    id,
    name,
    category,
    feel,
    description,
    steps: [...b1, ...b2],
  };
}

export const LANE_RHYTHMS = [
  // Afro-Cuban & Caribbean
  makeRhythm({
    id: 'son-clave-3-2',
    name: 'Son Clave (3-2)',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'The foundational five-note timeline dividing two bars into a three-hit side and a two-hit side.',
    bar1: [{ step: 0, vel: 120 }, { step: 6, vel: 112 }, { step: 12, vel: 116 }],
    bar2: [{ step: 4, vel: 116 }, { step: 8, vel: 118 }],
  }),
  makeRhythm({
    id: 'son-clave-2-3',
    name: 'Son Clave (2-3)',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'Reversed five-note Son Clave starting with the two-hit side before resolving to the three-hit side.',
    bar1: [{ step: 4, vel: 116 }, { step: 8, vel: 118 }],
    bar2: [{ step: 0, vel: 120 }, { step: 6, vel: 112 }, { step: 12, vel: 116 }],
  }),
  makeRhythm({
    id: 'rumba-clave-3-2',
    name: 'Rumba Clave (3-2)',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'A syncopated variation of Son Clave where the third hit is delayed by half a beat for a sharper pull.',
    bar1: [{ step: 0, vel: 120 }, { step: 6, vel: 112 }, { step: 14, vel: 118 }],
    bar2: [{ step: 4, vel: 116 }, { step: 8, vel: 118 }],
  }),
  makeRhythm({
    id: 'rumba-clave-2-3',
    name: 'Rumba Clave (2-3)',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'Reversed Rumba Clave with the delayed third hit creating tension in the second bar.',
    bar1: [{ step: 4, vel: 116 }, { step: 8, vel: 118 }],
    bar2: [{ step: 0, vel: 120 }, { step: 6, vel: 112 }, { step: 14, vel: 118 }],
  }),
  makeRhythm({
    id: 'tumbao',
    name: 'Tumbao',
    category: 'Afro-Cuban & Caribbean',
    feel: '1-Bar',
    description:
      'The core conga groove built on heel-toe motions, a crisp slap on beat 2, and open tones on beat 4 and the "and" of 4.',
    bar1: [
      { step: 0, vel: 58 },
      { step: 2, vel: 48 },
      { step: 4, vel: 122, pitch: 2 },
      { step: 6, vel: 54 },
      { step: 8, vel: 58 },
      { step: 10, vel: 48 },
      { step: 12, vel: 114, pitch: -1 },
      { step: 14, vel: 112, pitch: -1 },
    ],
  }),
  makeRhythm({
    id: 'cascara',
    name: 'Cáscara',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'A fast, syncopated 16th-note pattern played on timbale shells to interlock with the clave.',
    bar1: [
      { step: 0, vel: 116 },
      { step: 2, vel: 88 },
      { step: 6, vel: 112 },
      { step: 8, vel: 94 },
      { step: 10, vel: 108 },
      { step: 12, vel: 116 },
      { step: 14, vel: 92 },
    ],
    bar2: [
      { step: 0, vel: 114 },
      { step: 2, vel: 90 },
      { step: 4, vel: 118 },
      { step: 8, vel: 116 },
      { step: 10, vel: 88 },
      { step: 12, vel: 104 },
      { step: 14, vel: 110 },
    ],
  }),
  makeRhythm({
    id: 'martillo',
    name: 'Martillo (Hammer)',
    category: 'Afro-Cuban & Caribbean',
    feel: '1-Bar',
    description:
      'The essential bongo rhythm using alternating thumb and finger strokes with an open low-drum tone on beat 4.',
    bar1: [
      { step: 0, vel: 114, pitch: 2 },
      { step: 2, vel: 84 },
      { step: 4, vel: 118, pitch: 3 },
      { step: 6, vel: 78 },
      { step: 8, vel: 112, pitch: 2 },
      { step: 10, vel: 82 },
      { step: 12, vel: 122, pitch: -4 },
      { step: 14, vel: 88 },
    ],
  }),
  makeRhythm({
    id: 'mozambique',
    name: 'Mozambique',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'A high-energy Cuban carnival rhythm layering interlocking cowbells, congas, and timbales.',
    bar1: [
      { step: 0, vel: 120 },
      { step: 3, vel: 102 },
      { step: 6, vel: 114 },
      { step: 8, vel: 106 },
      { step: 11, vel: 112 },
      { step: 14, vel: 116 },
    ],
    bar2: [
      { step: 0, vel: 118 },
      { step: 2, vel: 94 },
      { step: 6, vel: 114 },
      { step: 8, vel: 108 },
      { step: 12, vel: 120 },
      { step: 14, vel: 98 },
    ],
  }),
  makeRhythm({
    id: 'songo',
    name: 'Songo',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'A modern, funky Cuban groove blending traditional percussion syncopation with drum-kit backbeats.',
    bar1: [
      { step: 0, vel: 118 },
      { step: 3, vel: 98 },
      { step: 6, vel: 116 },
      { step: 10, vel: 112 },
      { step: 12, vel: 122 },
      { step: 15, vel: 86 },
    ],
    bar2: [
      { step: 2, vel: 104 },
      { step: 4, vel: 120 },
      { step: 7, vel: 92 },
      { step: 10, vel: 114 },
      { step: 12, vel: 118 },
      { step: 14, vel: 106 },
    ],
  }),
  makeRhythm({
    id: 'guaguanco',
    name: 'Guaguancó',
    category: 'Afro-Cuban & Caribbean',
    feel: '2-Bar',
    description:
      'A fast-paced, multi-drum Cuban rumba style featuring conversational phrasing between three congas.',
    bar1: [
      { step: 0, vel: 116 },
      { step: 2, vel: 86 },
      { step: 6, vel: 120, pitch: 2 },
      { step: 9, vel: 94 },
      { step: 12, vel: 114, pitch: -2 },
      { step: 14, vel: 110, pitch: -2 },
    ],
    bar2: [
      { step: 0, vel: 104 },
      { step: 3, vel: 118, pitch: 3 },
      { step: 4, vel: 88 },
      { step: 8, vel: 116 },
      { step: 10, vel: 96 },
      { step: 13, vel: 112, pitch: -1 },
      { step: 15, vel: 90 },
    ],
  }),
  makeRhythm({
    id: 'bembe',
    name: 'Bembe (6/8 Afro-Cuban)',
    category: 'Afro-Cuban & Caribbean',
    feel: '6/8 Feel',
    description:
      'A rolling, triplet-based sacred and folkloric rhythm driven by a seven-stroke bell pattern.',
    bar1: [
      { step: 0, vel: 122 },
      { step: 3, vel: 102 },
      { step: 5, vel: 114 },
      { step: 7, vel: 96 },
      { step: 10, vel: 116 },
      { step: 12, vel: 108 },
      { step: 14, vel: 112, roll: 3 },
    ],
  }),
  makeRhythm({
    id: 'cha-cha-cha',
    name: 'Cha-Cha-Chá',
    category: 'Afro-Cuban & Caribbean',
    feel: '1-Bar',
    description:
      'A crisp, medium-tempo Cuban groove defined by steady cowbell quarter notes and a double slap-tone flourish at the end of the bar.',
    bar1: [
      { step: 0, vel: 116 },
      { step: 4, vel: 112 },
      { step: 8, vel: 116 },
      { step: 12, vel: 118 },
      { step: 14, vel: 122, pitch: 2 },
      { step: 15, vel: 108, pitch: -1 },
    ],
  }),
  makeRhythm({
    id: 'dembow',
    name: 'Dembow',
    category: 'Afro-Cuban & Caribbean',
    feel: '1-Bar',
    description:
      'The heavy, driving Jamaican dancehall and reggaeton beat built on a punchy kick-and-snare variation of the tresillo.',
    bar1: [
      { step: 0, vel: 118 },
      { step: 3, vel: 116 },
      { step: 6, vel: 122 },
      { step: 8, vel: 118 },
      { step: 11, vel: 116 },
      { step: 14, vel: 122 },
    ],
  }),
  makeRhythm({
    id: 'one-drop',
    name: 'One Drop',
    category: 'Afro-Cuban & Caribbean',
    feel: '1-Bar',
    description:
      'A foundational reggae groove where beat 1 is left empty, placing heavy emphasis on beat 3.',
    bar1: [
      { step: 8, vel: 125 },
      { step: 15, vel: 68 },
    ],
  }),
  makeRhythm({
    id: 'calypso',
    name: 'Calypso',
    category: 'Afro-Cuban & Caribbean',
    feel: '1-Bar',
    description:
      'A bright, rolling Trinidadian rhythm featuring syncopated shaker, cowbell, and conga accents.',
    bar1: [
      { step: 0, vel: 118 },
      { step: 3, vel: 104 },
      { step: 6, vel: 114 },
      { step: 8, vel: 108 },
      { step: 10, vel: 102 },
      { step: 12, vel: 116 },
      { step: 15, vel: 94 },
    ],
  }),

  // Brazilian
  makeRhythm({
    id: 'samba',
    name: 'Samba',
    category: 'Brazilian',
    feel: '2/4 Feel',
    description:
      'A fast, celebratory 2/4 groove propelled by strong beat-2 accents and swirling shaker and tamborim patterns.',
    bar1: [
      { step: 0, vel: 84 },
      { step: 2, vel: 96 },
      { step: 3, vel: 92 },
      { step: 4, vel: 124 },
      { step: 6, vel: 94 },
      { step: 7, vel: 88 },
      { step: 8, vel: 86 },
      { step: 10, vel: 98 },
      { step: 11, vel: 92 },
      { step: 12, vel: 124 },
      { step: 14, vel: 94 },
      { step: 15, vel: 90 },
    ],
  }),
  makeRhythm({
    id: 'bossa-nova',
    name: 'Bossa Nova',
    category: 'Brazilian',
    feel: '2-Bar',
    description:
      'A subtle, relaxed adaptation of samba played with cross-stick rim clicks and soft shaker or brush sweeps.',
    bar1: [
      { step: 0, vel: 108 },
      { step: 3, vel: 102 },
      { step: 6, vel: 106 },
      { step: 10, vel: 104 },
      { step: 12, vel: 96 },
    ],
    bar2: [
      { step: 0, vel: 106 },
      { step: 3, vel: 100 },
      { step: 6, vel: 106 },
      { step: 10, vel: 104 },
      { step: 13, vel: 98 },
    ],
  }),
  makeRhythm({
    id: 'baiao',
    name: 'Baião',
    category: 'Brazilian',
    feel: '1-Bar',
    description:
      'A syncopated northeastern Brazilian folk rhythm built on a dotted-quarter and eighth-note bass pulse.',
    bar1: [
      { step: 0, vel: 122 },
      { step: 3, vel: 96 },
      { step: 6, vel: 118 },
      { step: 8, vel: 114 },
      { step: 11, vel: 96 },
      { step: 14, vel: 116 },
    ],
  }),
  makeRhythm({
    id: 'maracatu',
    name: 'Maracatu',
    category: 'Brazilian',
    feel: '2-Bar',
    description:
      'A heavy, processional Afro-Brazilian groove combining thunderous bass drums with snare rolls and agogô bells.',
    bar1: [
      { step: 0, vel: 124 },
      { step: 3, vel: 106 },
      { step: 6, vel: 116 },
      { step: 8, vel: 122 },
      { step: 12, vel: 114 },
      { step: 14, vel: 102, roll: 2 },
    ],
    bar2: [
      { step: 0, vel: 124 },
      { step: 3, vel: 108 },
      { step: 6, vel: 116 },
      { step: 8, vel: 120 },
      { step: 11, vel: 110 },
      { step: 13, vel: 114 },
      { step: 15, vel: 98 },
    ],
  }),
  makeRhythm({
    id: 'partido-alto',
    name: 'Partido Alto',
    category: 'Brazilian',
    feel: '2-Bar',
    description:
      'A syncopated, conversational samba sub-style centered around a distinct two-bar pandeiro or tamborim phrase.',
    bar1: [
      { step: 0, vel: 118 },
      { step: 3, vel: 108 },
      { step: 6, vel: 116 },
      { step: 8, vel: 104 },
      { step: 11, vel: 112 },
      { step: 14, vel: 118 },
    ],
    bar2: [
      { step: 2, vel: 106 },
      { step: 4, vel: 120 },
      { step: 7, vel: 98 },
      { step: 10, vel: 114 },
      { step: 12, vel: 116 },
      { step: 15, vel: 94 },
    ],
  }),

  // West African
  makeRhythm({
    id: 'kuku',
    name: 'Kuku',
    category: 'West African',
    feel: '1-Bar',
    description:
      'An upbeat, energetic West African djembe and dundun rhythm traditionally played to celebrate a successful harvest.',
    bar1: [
      { step: 0, vel: 120 },
      { step: 2, vel: 96 },
      { step: 4, vel: 114 },
      { step: 6, vel: 102 },
      { step: 8, vel: 118 },
      { step: 11, vel: 108 },
      { step: 14, vel: 116 },
    ],
  }),
  makeRhythm({
    id: 'fanga',
    name: 'Fanga',
    category: 'West African',
    feel: '1-Bar',
    description:
      'A welcoming Liberian and Guinean rhythm characterized by rolling djembe triplets and melodic bell patterns.',
    bar1: [
      { step: 0, vel: 122 },
      { step: 3, vel: 104 },
      { step: 6, vel: 116 },
      { step: 8, vel: 112 },
      { step: 10, vel: 96 },
      { step: 12, vel: 118, roll: 3 },
      { step: 14, vel: 106 },
    ],
  }),
  makeRhythm({
    id: 'djole',
    name: 'Djole',
    category: 'West African',
    feel: '1-Bar',
    description:
      'A lively Sierra Leonean rhythm known for its bouncy, swung 4/4 feel and distinct bass-to-slap phrasing.',
    bar1: [
      { step: 0, vel: 122, pitch: -2 },
      { step: 2, vel: 92 },
      { step: 4, vel: 116, pitch: 2 },
      { step: 6, vel: 102 },
      { step: 8, vel: 120, pitch: -2 },
      { step: 10, vel: 96 },
      { step: 13, vel: 118, pitch: 3 },
      { step: 14, vel: 108, pitch: 2 },
    ],
  }),
  makeRhythm({
    id: 'sinte',
    name: 'Sinte',
    category: 'West African',
    feel: '2-Bar',
    description:
      'A celebratory Guinean initiation rhythm featuring crisp, syncopated djembe breaks and driving bass lines.',
    bar1: [
      { step: 0, vel: 120 },
      { step: 3, vel: 108 },
      { step: 6, vel: 116 },
      { step: 9, vel: 102 },
      { step: 12, vel: 122 },
      { step: 14, vel: 106 },
    ],
    bar2: [
      { step: 0, vel: 118 },
      { step: 2, vel: 96 },
      { step: 5, vel: 114 },
      { step: 8, vel: 120 },
      { step: 10, vel: 104 },
      { step: 13, vel: 116 },
      { step: 15, vel: 92 },
    ],
  }),
  makeRhythm({
    id: 'afrobeat-tony-allen',
    name: 'Afrobeat (Tony Allen Style)',
    category: 'West African',
    feel: '2-Bar',
    description:
      'A hypnotic Nigerian groove combining steady 16th-note motion with off-beat snare and kick accents.',
    bar1: [
      { step: 0, vel: 118 },
      { step: 2, vel: 72 },
      { step: 4, vel: 88 },
      { step: 5, vel: 114 },
      { step: 7, vel: 78 },
      { step: 8, vel: 96 },
      { step: 10, vel: 116 },
      { step: 12, vel: 84 },
      { step: 14, vel: 92 },
      { step: 15, vel: 110 },
    ],
    bar2: [
      { step: 0, vel: 118 },
      { step: 2, vel: 74 },
      { step: 4, vel: 88 },
      { step: 6, vel: 94 },
      { step: 7, vel: 116 },
      { step: 9, vel: 78 },
      { step: 10, vel: 96 },
      { step: 12, vel: 86 },
      { step: 13, vel: 114 },
      { step: 15, vel: 88 },
    ],
  }),

  // Middle Eastern & North African
  makeRhythm({
    id: 'maqsoum',
    name: 'Maqsoum',
    category: 'Middle Eastern & North African',
    feel: '4/4',
    description:
      'The most widely used Middle Eastern darbuka/doumbek rhythm in 4/4 time, built on Dum-Tek-Tek-Dum-Tek.',
    bar1: [
      { step: 0, vel: 124, pitch: -2 },
      { step: 4, vel: 106, pitch: 2 },
      { step: 6, vel: 98, pitch: 2 },
      { step: 8, vel: 120, pitch: -2 },
      { step: 12, vel: 108, pitch: 2 },
    ],
  }),
  makeRhythm({
    id: 'baladi',
    name: 'Baladi',
    category: 'Middle Eastern & North African',
    feel: '4/4',
    description:
      'A grounded, earthy variation of Maqsoum that doubles the opening bass note (Dum-Dum-Tek-Dum-Tek).',
    bar1: [
      { step: 0, vel: 124, pitch: -2 },
      { step: 2, vel: 118, pitch: -2 },
      { step: 6, vel: 104, pitch: 2 },
      { step: 8, vel: 122, pitch: -2 },
      { step: 12, vel: 108, pitch: 2 },
    ],
  }),
  makeRhythm({
    id: 'saidi',
    name: 'Saidi',
    category: 'Middle Eastern & North African',
    feel: '4/4',
    description:
      'A lively Upper Egyptian folk rhythm featuring two heavy bass strokes in the middle (Dum-Tek-Dum-Dum-Tek).',
    bar1: [
      { step: 0, vel: 124, pitch: -2 },
      { step: 4, vel: 104, pitch: 2 },
      { step: 8, vel: 122, pitch: -2 },
      { step: 10, vel: 118, pitch: -2 },
      { step: 12, vel: 106, pitch: 2 },
    ],
  }),
  makeRhythm({
    id: 'ayoub',
    name: 'Ayoub (Zar)',
    category: 'Middle Eastern & North African',
    feel: '2/4 Feel',
    description:
      'A fast, trance-inducing 2/4 rhythm (Dum-Tek-Dum-Tek) often used in Sufi and celebratory dances.',
    bar1: [
      { step: 0, vel: 124, pitch: -2 },
      { step: 3, vel: 94 },
      { step: 4, vel: 108, pitch: 2 },
      { step: 7, vel: 82 },
      { step: 8, vel: 124, pitch: -2 },
      { step: 11, vel: 94 },
      { step: 12, vel: 108, pitch: 2 },
      { step: 15, vel: 82 },
    ],
  }),
  makeRhythm({
    id: 'malfuf',
    name: 'Malfuf',
    category: 'Middle Eastern & North African',
    feel: '2/4 Feel',
    description:
      'A brisk, driving 2/4 rhythm accented on beats 1, the "and" of 1, and 2 (Dum-Tek-Tek).',
    bar1: [
      { step: 0, vel: 124, pitch: -2 },
      { step: 3, vel: 108, pitch: 2 },
      { step: 6, vel: 100, pitch: 2 },
      { step: 8, vel: 124, pitch: -2 },
      { step: 11, vel: 108, pitch: 2 },
      { step: 14, vel: 100, pitch: 2 },
    ],
  }),

  // Universal & Contemporary
  makeRhythm({
    id: 'tresillo',
    name: 'Tresillo',
    category: 'Universal & Contemporary',
    feel: '3+3+2',
    description:
      'A universal 3+3+2 rhythmic cell (1 - - 4 - - 7 -) found from West African bell lines to modern pop, trap, and electronic music.',
    bar1: [
      { step: 0, vel: 122 },
      { step: 3, vel: 114 },
      { step: 6, vel: 116 },
      { step: 8, vel: 122 },
      { step: 11, vel: 114 },
      { step: 14, vel: 116 },
    ],
  }),
  makeRhythm({
    id: 'cumbia',
    name: 'Cumbia',
    category: 'Universal & Contemporary',
    feel: '1-Bar',
    description:
      'A steady, hypnotic Colombian groove built on a repeating short-short-long guacharaca scrape and upbeat accents.',
    bar1: [
      { step: 0, vel: 118 },
      { step: 2, vel: 82 },
      { step: 3, vel: 78 },
      { step: 4, vel: 112 },
      { step: 6, vel: 82 },
      { step: 7, vel: 78 },
      { step: 8, vel: 118 },
      { step: 10, vel: 82 },
      { step: 11, vel: 78 },
      { step: 12, vel: 112 },
      { step: 14, vel: 82 },
      { step: 15, vel: 78 },
    ],
  }),
];
