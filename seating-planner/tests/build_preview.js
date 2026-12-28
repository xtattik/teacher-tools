// Packs the planner into one HTML file: node seating-planner/tests/build_preview.js out.html
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
let h = read('index.html').replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>');
for (const f of ['engine.js', 'draw.js', 'app.js']) h = h.replace(`<script src="${f}"></script>`, () => '<script>\n' + read(f) + '</script>');
fs.writeFileSync(process.argv[2], h);
