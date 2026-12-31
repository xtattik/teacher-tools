// Packs the page into one file: node lesson-starter/tests/build_preview.js out.html
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
fs.writeFileSync(process.argv[2], read('index.html').replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>').replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>\n' + read(f) + '</script>'));
