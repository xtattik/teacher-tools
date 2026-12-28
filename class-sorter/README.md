# Class Sorter

Sorts a year group into classes, or one class into small groups, in the browser. Open `index.html`, or press "Try the demo list".

The list is a CSV (or cells pasted from a spreadsheet) with these headings. `demo-students.csv` is a made-up example.

| Heading | What goes in it |
| --- | --- |
| `name` | Needed. `first_name` and `last_name` columns also work. |
| `academic_rating` | 1 to 5, where 5 is the strongest. Blank counts as 3. |
| `avoid` | Students with the same code go in different classes. Several codes: `X1, X2`. |
| `pair` | Students with the same letter go in the same class. |

- `sort()` in `sorter.js` gives the same classes as the Python version (`class_sorter.py` in Student_Sorter). `repair()` then swaps students to clear avoid codes that the first pass couldn't keep. The page uses `mix()`, which does both with ties broken at random, so "Sort again" gives a new mix that keeps the codes and ability at least as well.
- Tests: `node class-sorter/tests/sorter.test.js`
- After changing `demo-students.csv` or `../seating-planner/demo-class.csv`, run `node class-sorter/tests/build_preview.js` to refresh `demo.js`.
