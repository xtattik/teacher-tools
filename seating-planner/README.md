# Seating Planner

A classroom seating planner in plain HTML, CSS and JavaScript: no framework, no build step, no server. Open `index.html`.

- **Seating:** shuffle a plan that keeps your rules, drag students to move or swap them, lock seats.
- **Room:** 10 ready-made layouts, desks, tables, lab benches and other furniture, room shape and size.
- **Students and rules:** tags that carry seating rules, keep apart or together, gender and level mixing, private notes.
- **Roll and picker:** daily roll by seat (saves as CSV) and a random student picker.
- **Show the class / Print or save:** names and seats only, unless you print the teacher copy.

Student data is kept only in the browser (`localStorage`). "Classes, plans and backup" saves and opens a backup file.

Class lists can be pasted (one name on each line) or opened as CSV: the marks database's class list
(`student_id, first_name, last_name, ...`) and Student Sorter files (`name, academic_rating, avoid, pair`) both work.
`demo-class.csv` is a made-up class of 26 that shows every column. After changing it, run `tests/build_preview.js` to refresh `demo.js`.

| File | What it does |
| --- | --- |
| `engine.js` | Furniture shapes, layouts, rules and the shuffle. No page code. |
| `draw.js` | Draws the room as SVG. |
| `app.js` | The page: panels, dialogs, dragging, saving, printing. |
| `tests/engine.test.js` | `node seating-planner/tests/engine.test.js` |
| `tests/build_preview.js` | Packs everything into one HTML file: `node seating-planner/tests/build_preview.js out.html` |
