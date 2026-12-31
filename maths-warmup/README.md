# Maths Warm-up

Three rounds of quick mental maths for the start of a lesson. Students need pen and paper. The teacher starts a round, instructions appear one at a time, each fading as the next arrives, and "Write it down" stays up until the teacher clicks Reveal.

| Round | Steps after the start number | Seconds per step (Normal) | Biggest running total |
| --- | --- | --- | --- |
| 1 | 4 to 5 | 3 | 100 |
| 2 | 6 to 7 | 2.2 | 144 |
| 3 | 8 to 10 | 1.5 | 200 |

These numbers are in `ROUNDS` at the top of `engine.js`. "Slower", "Faster" and "Crazy" multiply the time by 1.5, 0.75 and 0.6.

Number rules: start from 2 to 20, whole numbers only, never below 2. A round never ends above 100 and passes 100 for two steps at most. Multiplying stays within 12 × 12 unless it is easy for another reason (doubling, × 10, or a multiple of ten such as 20 × 4). Dividing always comes out whole. "Square it" is off by default; when it is on, each round has one, always on a single digit.

Space, the right arrow or a slide clicker does the same as the big button.

- `engine.js` makes the number chains, `app.js` runs the page.
- Tests: `node maths-warmup/tests/warmup.test.js` (add `show` to print samples).
