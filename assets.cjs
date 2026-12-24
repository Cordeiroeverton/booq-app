const fs = require('node:fs');
fs.copyFileSync('node_modules/lucide/dist/umd/lucide.min.js','public/icons.js');
fs.copyFileSync('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','public/font.woff2');
for (const [file, data] of Object.entries(require('./images.json'))) {
  if (!/^(?:icon\.png|small\.png|[0-9]{13}\.jpg)$/.test(file)) throw Error('Imagem inválida');
  fs.writeFileSync('public/'+file, Buffer.from(data,'base64'));
}
