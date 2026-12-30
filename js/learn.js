/* Lessons: short, hands-on tours that drive the 3D scene, each ending with a question. */
(PT => {
  'use strict';
  const W = () => PT.table, wall = (l = 'table', c = 'cat', f = null, K = 298.15) => () => { PT.ui.to('wall'); const w = W(); if (w.state.layout !== l) w.layout(l); if (w.state.K !== K) w.temp(K); w.color(c); if (K !== 298.15) w.temp(K); w.filter(f); }, stage = (s, lv, o = {}) => () => PT.ui.to('stage', PT.bySym[s].z, lv, o), lab = (k, f) => () => PT.ui.to('lab', k, f), has = (...s) => e => s.includes(e.s), g = (...n) => e => n.includes(e.g) && !['lanthanide', 'actinide'].includes(e.cat);
  PT.LESSONS = [
    { id: 'read', n: 'Read the table', d: 'What the rows, columns and numbers are telling you', s: [
      ['118 kinds of atom', 'Everything you have ever touched is built from these. Each case holds one element: a kind of atom that chemistry cannot split into anything simpler.', wall()],
      ['The number is everything', 'The number in the corner is the atomic number: how many protons sit in the nucleus. Hydrogen has 1. Gold has 79. Add one proton to gold and it stops being gold and becomes mercury.', wall('table', 'cat', has('H', 'Au', 'Hg'))],
      ['Rows are shells', 'Each row is a period. Moving down one row means the atom has started filling a new outer shell of electrons.', wall('table', 'block', e => e.p === 3)],
      ['Columns are families', 'Elements in the same column have the same number of outer electrons, so they behave alike. Lithium, sodium and potassium all react violently with water.', wall('table', 'cat', g(1))],
      ['Metals rule', 'About four in five elements are metals. The metalloids run along the staircase between metals and nonmetals.', wall('table', 'cat', e => ['metalloid', 'nonmetal', 'halogen', 'noble-gas'].includes(e.cat))]
    ], q: ['Why do sodium and potassium behave alike?', ['They have the same number of outer electrons', 'They have the same number of protons', 'They are in the same row'], 0] },
    { id: 'atom', n: 'Inside an atom', d: 'From a lump of iron down to quarks, one scale at a time', s: [
      ['Start with something you can hold', 'A piece of iron. This one could sit on your palm. It holds roughly a trillion trillion atoms.', stage('Fe', 0)],
      ['Ten million times smaller', 'The atoms are stacked in a repeating pattern: the crystal lattice. In iron, each atom sits at the centre of a cube of eight neighbours. They never stop trembling.', stage('Fe', 1)],
      ['One atom', 'There is no hard surface. What you see is where the electrons are likely to be found. Each colour is one shell.', stage('Fe', 2, { mode: 'cloud' })],
      ['Ten thousand times smaller again', 'The nucleus. If the atom were a football stadium, this would be a pea at the centre circle, yet it holds 99.97% of the mass.', stage('Fe', 3)],
      ['The bottom, as far as we know', 'Each proton holds three quarks bound by gluons. The quarks themselves are only about 1% of the proton’s mass. The rest is energy.', stage('Fe', 4)]
    ], q: ['Where is almost all of an atom’s mass?', ['In the nucleus', 'In the electron cloud', 'Spread evenly'], 0] },
    { id: 'electrons', n: 'Clouds, not orbits', d: 'What electrons really do, and why the solar-system picture is wrong', s: [
      ['The picture you know', 'Electrons circling like planets: useful for counting them, but not how atoms look. This model dates from 1913.', stage('C', 2, { mode: 'shells' })],
      ['Measure it once', 'Look for an electron and you find it at one point. Look again and it is somewhere else. Each dot here is one simulated measurement.', stage('C', 2, { mode: 'orbital', orb: [2, 1, 0], dots: true })],
      ['A pattern appears', 'After thousands of measurements the dots draw a shape. That shape is an orbital. This one is a 2p orbital, with zero chance of finding the electron on the plane between its lobes.', stage('C', 2, { mode: 'orbital', orb: [2, 1, 0], dots: false })],
      ['Shapes get richer', 'Bigger atoms use d and f orbitals with more lobes. The two colours are opposite phases of the electron’s wave.', stage('U', 2, { mode: 'orbital', orb: [5, 3, 2], iso: true })],
      ['This shapes the table', 'The table has four blocks because there are four kinds of orbital in use: s, p, d and f. The table is a map of electron waves.', wall('long', 'block')]
    ], q: ['What does an orbital show?', ['Where an electron is likely to be found', 'The path an electron travels', 'The edge of the atom'], 0] },
    { id: 'trends', n: 'The great trends', d: 'Predict an element’s behaviour from its position', s: [
      ['Size', 'Taller means bigger. Atoms shrink from left to right as the growing nucleus pulls its electrons in. They grow down each column as shells are added.', () => { PT.table.state.prop = 'r'; wall('towers', 'r')(); }],
      ['Grip', 'Now the height is ionization energy: how hard it is to pull off one electron. It is almost the mirror image of size. Small atoms hold tight.', () => { PT.table.state.prop = 'ie'; wall('towers', 'ie')(); }],
      ['Pull', 'Electronegativity is how strongly an atom attracts shared electrons. Fluorine is the champion. Most noble gases do not play.', () => { PT.table.state.prop = 'en'; wall('towers', 'en')(); }],
      ['Opposites react', 'Caesium barely holds its outer electron. Fluorine desperately wants one. Put corners like these together and you get violent reactions and very stable salts.', wall('table', 'en', has('Cs', 'F'))]
    ], q: ['Which atom is largest?', ['Caesium', 'Lithium', 'Fluorine'], 0] },
    { id: 'heat', n: 'Turn up the heat', d: 'Why some elements melt in your hand and others in a furnace', s: [
      ['Room temperature', 'At 25 °C only two elements are liquid: mercury and bromine. Eleven are gases. The rest are solid.', wall('table', 'state', has('Hg', 'Br'))],
      ['A warm hand', 'At 37 °C gallium, caesium and probably francium have melted. Gallium really will melt on your palm.', wall('table', 'state', has('Ga', 'Cs', 'Fr'), 310.15)],
      ['Red hot', 'At about 525 °C every solid begins to glow a dull red. The colour depends on temperature, not on the material.', wall('table', 'state', null, 1150)],
      ['Inside a blast furnace', 'At 1,600 °C iron is a yellow-white liquid. Look how many have melted, and how many have boiled away.', wall('table', 'state', null, 1873)],
      ['The last one standing', 'At 3,300 °C tungsten is still solid, along with carbon. That is why old light bulbs used tungsten filaments.', wall('table', 'state', has('W', 'C'), 3573)]
    ], q: ['Why does hot metal glow?', ['Anything hot enough gives off visible light', 'It is burning in air', 'Its atoms are splitting'], 0] },
    { id: 'light', n: 'Barcodes of light', d: 'How we know what stars are made of', s: [
      ['A flame with a colour', 'Heat strontium and its electrons jump up, then fall back, giving out light. That is the red in fireworks.', lab('flame', v => v.load('Sr'))],
      ['Split it', 'A prism spreads the light. You do not get a full rainbow, only sharp lines. Each line is one electron jump with one exact energy.', lab('flame', v => v.load('Li'))],
      ['Every element differs', 'Copper has another set of lines. No two elements share a pattern, so the lines work like a barcode.', lab('flame', v => v.load('Cu'))],
      ['Found in the Sun first', 'In 1868 astronomers saw a yellow line in sunlight that matched nothing on Earth. They named it helium, after helios, the Sun. It was found on Earth years later.', stage('He', 0)]
    ], q: ['Why does each element have its own lines?', ['Its electrons have their own set of energy levels', 'It has its own temperature', 'It has its own mass'], 0] },
    { id: 'radio', n: 'Unstable hearts', d: 'Radioactivity, half-lives and the valley of stability', s: [
      ['Every known nucleus', 'Each column is one nuclide. Neutrons run to the right, protons to the back. The taller it is, the longer it lives. The pale ridge is stable matter: everything around you.', lab('nuclides', v => { v.set('life'); v.select(56, 82); })],
      ['Falling back to the ridge', 'Nuclei off the ridge are unstable. They change step by step until they land on it. Watch uranium-238 become lead-206.', lab('nuclides', v => v.select(92, 146, true))],
      ['An alpha decay', 'Up close: uranium throws out two protons and two neutrons, and becomes thorium. Press Decay to try it yourself.', stage('U', 3, { nuc: [92, 146] })],
      ['Half-life', 'You can never tell when one nucleus will go. But half of a large group always goes in the same time. For carbon-14 that is 5,700 years, which is how we date old bones.', stage('C', 3, { nuc: [6, 8] })],
      ['The edge of the table', 'Beyond uranium, most elements exist only because we made them. Oganesson lasts under a thousandth of a second.', wall('table', 'rad', e => e.z > 92)]
    ], q: ['After two half-lives, how much of a sample is left?', ['One quarter', 'None', 'One half'], 0] },
    { id: 'stars', n: 'Made in stars', d: 'Where the atoms in your body came from', s: [
      ['Three minutes in', 'The Big Bang made hydrogen and helium, and almost nothing else. Most of the hydrogen in your body is 13.8 billion years old.', wall('table', 'ori', e => e.ori === 'bb')],
      ['Quiet stars', 'Stars like the Sun forge carbon and nitrogen, then blow them gently into space as they die.', wall('table', 'ori', e => e.ori === 'lo')],
      ['Explosions', 'Massive stars burn oxygen, silicon and more, then explode. The iron in your blood came mostly from exploding white dwarfs.', wall('table', 'ori', e => e.ori === 'sn' || e.ori === 'wd')],
      ['Colliding neutron stars', 'Gold, platinum and uranium need far more violence. In 2017 we saw two neutron stars collide and make heavy elements like these.', wall('table', 'ori', e => e.ori === 'ns')],
      ['You', 'Oxygen, carbon, hydrogen and nitrogen make up about 96% of you. The rest is a short list of metals and minerals, every one of them older than the Earth.', wall('table', 'ori', e => e.body > .01)]
    ], q: ['Where does most gold come from?', ['Colliding neutron stars', 'The Big Bang', 'The core of the Sun'], 0] }
  ];
})(window.PT);
