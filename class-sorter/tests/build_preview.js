// Refreshes demo.js from the two demo lists and packs the page into one file: node class-sorter/tests/build_preview.js out.html
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
fs.writeFileSync(path.join(dir, 'demo.js'), '// Built from demo-students.csv and ../seating-planner/demo-class.csv by tests/build_preview.js. Change those, not this file.\nwindow.DEMO_CSV = ' + JSON.stringify(read('demo-students.csv')) + ';\nwindow.DEMO_CLASS_CSV = ' + JSON.stringify(read('../seating-planner/demo-class.csv')) + ';\n');
if (process.argv[2]) {
  let h = read('index.html').replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>');
  for (const f of ['sorter.js', 'demo.js', 'app.js']) h = h.replace(`<script src="${f}"></script>`, () => '<script>\n' + read(f) + '</script>');
  fs.writeFileSync(process.argv[2], h);
}
