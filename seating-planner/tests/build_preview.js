// Refreshes demo.js from demo-class.csv and packs the planner into one HTML file: node seating-planner/tests/build_preview.js out.html
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
fs.writeFileSync(path.join(dir, 'demo.js'), '// Built from demo-class.csv by tests/build_preview.js. Change the CSV, not this file.\nwindow.DEMO_CLASS_CSV = ' + JSON.stringify(read('demo-class.csv')) + ';\n');
if (!process.argv[2]) process.exit();
let h = read('index.html').replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>');
for (const f of ['engine.js', 'draw.js', 'demo.js', 'app.js']) h = h.replace(`<script src="${f}"></script>`, () => '<script>\n' + read(f) + '</script>');
fs.writeFileSync(process.argv[2], h);
