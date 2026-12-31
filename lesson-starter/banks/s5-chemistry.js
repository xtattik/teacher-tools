// Stage 5 Chemistry starter questions, written from the Stage 5 site pages. How to add cards: ../README.md
(function () {
  const { unit, recall, explain, calc, num, frac } = typeof module !== 'undefined' ? require('../engine.js') : window.STARTER;
  const B = 'Chemistry', S = 5;
  const sub = s => s.replace(/([A-Za-z)])(\d+)/g, '$1<sub>$2</sub>');
  // unbalanced, balanced, type. The tests check that every one of these balances.
  const EQUATIONS = [
    ['H2 + O2 → H2O', '2H2 + O2 → 2H2O', 'Synthesis'], ['Mg + O2 → MgO', '2Mg + O2 → 2MgO', 'Synthesis'],
    ['Na + Cl2 → NaCl', '2Na + Cl2 → 2NaCl', 'Synthesis'], ['Al + Cl2 → AlCl3', '2Al + 3Cl2 → 2AlCl3', 'Synthesis'],
    ['N2 + H2 → NH3', 'N2 + 3H2 → 2NH3', 'Synthesis'], ['H2O2 → H2O + O2', '2H2O2 → 2H2O + O2', 'Decomposition'],
    ['Cu + AgNO3 → Cu(NO3)2 + Ag', 'Cu + 2AgNO3 → Cu(NO3)2 + 2Ag', 'Displacement'], ['Al + CuCl2 → AlCl3 + Cu', '2Al + 3CuCl2 → 2AlCl3 + 3Cu', 'Displacement'],
    ['HCl + Mg(OH)2 → MgCl2 + H2O', '2HCl + Mg(OH)2 → MgCl2 + 2H2O', 'Neutralisation'], ['H2SO4 + NaOH → Na2SO4 + H2O', 'H2SO4 + 2NaOH → Na2SO4 + 2H2O', 'Neutralisation']
  ];
  const METALS = ['magnesium', 'zinc', 'iron', 'lead', 'copper', 'silver']; // most to least reactive
  const cap = s => s[0].toUpperCase() + s.slice(1);

  unit({ id: 's5-reactions', stage: S, branch: B, title: 'Chemical reactions and equations', page: 'chemistry/chemical-reactions/', equations: EQUATIONS, cards: [
    recall('State the <b>law of conservation of mass</b>.', 'In a chemical reaction, the total mass of the products <b>equals</b> the total mass of the reactants.', 'Atoms are rearranged, not made or destroyed.'),
    recall('Which are the <b>reactants</b> and which is the <b>product</b>?<br>magnesium + oxygen → magnesium oxide', 'Reactants: <b>magnesium and oxygen</b>.', 'Product: <b>magnesium oxide</b>.'),
    recall('What do <b>(s)</b>, <b>(l)</b>, <b>(g)</b> and <b>(aq)</b> mean?', 'Solid, liquid, gas and <b>aqueous</b> (dissolved in water).'),
    recall('What is made when an <b>acid</b> reacts with a <b>base</b>? Name this type of reaction.', 'A <b>salt</b> and <b>water</b>.', 'It is a <b>neutralisation</b> reaction.'),
    recall('What is the difference between <b>synthesis</b> and <b>decomposition</b>?', 'Synthesis: substances <b>join</b> to make one (A + B → AB).', 'Decomposition: one substance <b>breaks down</b> (AB → A + B).'),
    recall('What happens in a <b>displacement</b> reaction?', 'A <b>more reactive</b> metal pushes a less reactive metal out of its compound.'),
    explain('Steel wool gets <b>heavier</b> when it burns in an open dish. Why?', 'Iron joins with <b>oxygen from the air</b>.', 'The extra mass is the mass of that oxygen.'),
    explain('Vinegar and bicarb soda fizz in an open beaker, and the mass goes down. Was mass destroyed?', '<b>No.</b> Carbon dioxide gas <b>escaped</b> into the air.', 'In a sealed bottle, the mass would stay the same.'),
    explain('To balance an equation, why can’t you change H<sub>2</sub>O to H<sub>2</sub>O<sub>2</sub>?', 'That makes a <b>different substance</b> (hydrogen peroxide).', 'Only change the big numbers <b>in front</b> of formulas.'),
    explain('Wood burns and leaves only a little ash. Where did the rest of the mass go?', 'Atoms in the wood joined with oxygen to make <b>gases</b>: carbon dioxide and water vapour.', 'They escaped into the air.'),
    explain('An iron nail sits in blue copper sulfate solution. What would you see, and why?', 'Brown <b>copper</b> coats the nail, and the blue colour fades.', 'Iron is more reactive than copper, so it <b>displaces</b> it.'),
    explain('Write a word equation: when zinc is added to copper sulfate solution, copper and zinc sulfate form.', '<b>zinc + copper sulfate → copper + zinc sulfate</b>'),
    calc(r => { const e = r.pick(EQUATIONS); return [`Balance this equation:<br>${sub(e[0])}`, `<b>${sub(e[1])}</b>`, `It is a <b>${e[2].toLowerCase()}</b> reaction.`, 'Check: count each type of atom on both sides.']; }),
    calc(r => { const k = r.int(1, 5), m = num(2.4 * k), o = num(1.6 * k), t = num(4 * k); return [`${m} g of magnesium burns to make ${t} g of magnesium oxide. What mass of oxygen joined it?`, `${m} + oxygen = ${t}`, `${t} − ${m} = <b>${o} g</b>`]; }),
    calc(r => { const k = r.int(1, 5), a = num(12.4 * k), b = num(8 * k); return [`${a} g of copper carbonate is heated and leaves ${b} g of copper oxide. What mass of carbon dioxide escaped?`, `${a} = ${b} + carbon dioxide`, `${a} − ${b} = <b>${num(4.4 * k)} g</b>`]; }),
    calc(r => { const [f, n] = r.pick([['Ca(OH)2', { calcium: 1, oxygen: 2, hydrogen: 2 }], ['Cu(NO3)2', { copper: 1, nitrogen: 2, oxygen: 6 }], ['H2SO4', { hydrogen: 2, sulfur: 1, oxygen: 4 }], ['CuSO4', { copper: 1, sulfur: 1, oxygen: 4 }]]), k = r.int(2, 3); return [`How many atoms of each element are in ${k}${sub(f)}?`, `Multiply the whole formula by ${k}.`, `<b>${Object.entries(n).map(([e, c]) => `${c * k} ${e}`).join(', ')}</b>`]; }),
    calc(r => { let i = r.int(0, 5), j = r.int(0, 5); if (i === j) j = (j + 1) % 6; const a = METALS[i], b = METALS[j]; return [`Will ${a} react with ${b} nitrate solution? If so, what is made?<br><small>Most reactive: Mg &gt; Zn &gt; Fe &gt; Pb &gt; Cu &gt; Ag</small>`, ...(i < j ? [`<b>Yes.</b> ${cap(a)} is more reactive than ${b}.`, `It makes <b>${a} nitrate and ${b}</b>.`] : [`<b>No reaction.</b>`, `${cap(a)} is less reactive than ${b}, so it can’t push it out.`])]; })
  ] });

  unit({ id: 's5-rates', stage: S, branch: B, title: 'Rates of reaction', page: 'chemistry/rates-of-reaction/', cards: [
    recall('Name four things that can speed up a reaction.', 'Higher <b>temperature</b>, higher <b>concentration</b>, more <b>surface area</b>, or a <b>catalyst</b>.'),
    recall('What two things must happen for particles to react?', 'They must <b>collide</b>.', 'They must collide with <b>enough energy</b>.'),
    recall('What is <b>activation energy</b>?', 'The <b>minimum energy</b> that colliding particles need to react.'),
    recall('What is a <b>catalyst</b>?', 'A substance that speeds up a reaction <b>without being used up</b>.'),
    recall('Name two things you could measure to find the rate of a reaction.', 'The <b>volume of gas</b> made each second, or the <b>mass lost</b> as gas escapes.', 'The time to change colour or go cloudy also works.'),
    explain('Why does milk last longer in the fridge? Use collision theory.', 'Particles move <b>more slowly</b> when they are colder.', 'They collide less often and with less energy, so <b>fewer collisions are successful</b>.'),
    explain('Why does a crushed tablet react faster than a whole one?', 'Crushing gives it more <b>surface area</b>.', 'More particles are exposed, so there are <b>more collisions each second</b>.'),
    explain('Why does magnesium fizz faster in concentrated acid?', 'There are <b>more acid particles in the same space</b>.', 'They collide with the magnesium <b>more often</b>.'),
    explain('Heating makes reactions faster in two ways. What are they?', 'Particles collide <b>more often</b>.', 'They collide with <b>more energy</b>, so more collisions are successful. This matters most.'),
    explain('A graph of gas volume against time starts steep, then goes flat. What does each part mean?', 'Steep: the reaction is <b>fast</b>, with lots of reactant particles.', 'Flat: it has <b>stopped</b>, because a reactant has run out.'),
    explain('Why can flour dust explode when a pile of flour won’t?', 'Dust has a huge <b>surface area</b> mixed with oxygen.', 'A huge number of collisions happen at once.'),
    explain('You test how temperature changes the rate of a reaction. Name two things to keep the same.', 'Any two: <b>concentration</b> of acid, <b>volume</b> of acid, <b>size</b> of the solid, or stirring.'),
    calc(r => { const v = r.pick([0.5, 1.5, 2, 2.5, 3]), t = r.int(20, 60, 10); return [`A reaction makes ${num(v * t)} mL of gas in ${t} s. What is the average rate?`, `rate = ${frac('volume', 'time')} = ${frac(num(v * t), t)}`, `<b>${v} mL/s</b>`]; }),
    calc(r => { const a = r.pick([1.5, 2, 2.5]), ta = r.int(20, 30, 10), b = r.pick([0.5, 1]), tb = r.int(60, 100, 20); return [`Reaction A makes ${num(a * ta)} mL of gas in ${ta} s. Reaction B makes ${num(b * tb)} mL in ${tb} s. Which is faster?`, `A: ${num(a * ta)} ÷ ${ta} = ${a} mL/s`, `B: ${num(b * tb)} ÷ ${tb} = ${b} mL/s`, '<b>A is faster.</b>']; }),
    calc(r => { const t = r.pick([80, 120, 160]), n = r.int(1, 3), T = 20 + 10 * n; return [`At 20 °C a reaction takes ${t} s. Every 10 °C rise halves the time. How long does it take at ${T} °C?`, `${n} rise${n > 1 ? 's' : ''} of 10 °C, so halve it ${n === 1 ? 'once' : n === 2 ? 'twice' : 'three times'}.`, `<b>${t / 2 ** n} s</b>`]; })
  ] });
})();
