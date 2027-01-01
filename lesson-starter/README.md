# Science Lesson Starter

A five to ten minute revision starter. Choose **Focus** for the unit you are teaching and **Review** for earlier ones, then show 2 to 6 cards. Click a card (or press its number) to flip it to a short worked solution.

- No AI, server or internet lookups. The questions are saved in `banks/`. "Work it out" cards make new numbers each time.
- The page remembers your last choices and which cards it has shown, in your browser only. It goes through a unit's cards before it repeats one.

It covers Stage 4 and Stage 5 science, and Stage 6 Physics and Chemistry (Year 11 and Year 12).

## Add or change questions

Each file in `banks/` holds units. Edit one, or copy it for a new subject or stage and add a line for it in `index.html`. The page builds its unit list from the banks, with a button for each stage, and one for each Stage 6 subject.

```js
unit({ id: 's5-acids', stage: 5, branch: 'Chemistry', title: 'Acids, bases and pH', page: 'chemistry/acids-and-bases/', cards: [
  recall('What pH is neutral?', '<b>7</b>'),
  explain('Why ...?', 'First line of the solution.', 'Second line.'),
  calc(r => { const m = r.int(2, 9), a = r.int(2, 5); return [`Find the force on ${m} kg at ${a} m/s².`, `F = ${m} × ${a}`, `<b>${m * a} N</b>`]; })
] });
```

- `r.int(low, high, step)` and `r.pick([...])` choose the numbers. Start from a neat answer and work backwards.
- `num(x)` tidies a number, `frac(top, bottom)` draws a fraction. `graph`, `dots`, `wave`, `forces`, `punnett`, `shells`, `alkane` and `spectra` draw pictures (see `engine.js`). `nuclide(14, 6, 'C')` writes a nuclear symbol.
- `sci(x)` writes 3 significant figures, with a power of ten for very big or small numbers. `s3(x)` rounds to 3 significant figures, and `sin`, `cos`, `tan`, `asin` and `atan` work in degrees. `lg(x)` is −log to 2 decimal places, for pH.
- `chem('SO4^2-')` writes a formula with its subscripts and charge, and `chem('2H2 + O2 -> 2H2O')` an equation (`<=>` for a reversible one).
- `group` is an optional heading for the unit list, such as `'Year 11: Waves'`. Without it, units are listed under their branch.
- `page` is the unit's address on the science site. For a new stage, add its site to `SITES` in `app.js`.
- Aim for 35 to 40 cards in a unit, with some of each type (the test needs at least 12). Add new cards at the end of the unit, because a card's position is its id. The student flash cards in `classroom-sims/flash-cards/` use copies of these banks, so run its `sync-cards.js` after a change. Keep answers to two or three short lines so they can be read from the back of the room.

Then run `node lesson-starter/tests/starter.test.js`. It makes every question, checks the sums it can read and checks that the equations in a unit's `equations` list balance. For Stage 6 it also checks sums with powers, roots, logs, trigonometry and powers of ten. It checks that every equation made with `chem()` has the same atoms and charge on both sides. Add `--unread` to list the cards with no sum it can read.
