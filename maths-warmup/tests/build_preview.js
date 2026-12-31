// Packs the page into one file: node maths-warmup/tests/build_preview.js out.html
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let h = read('index.html').replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>');
for (const f of ['engine.js', 'app.js']) h = h.replace(`<script src="${f}"></script>`, () => '<script>\n' + read(f) + '</script>');
fs.writeFileSync(process.argv[2], h);
