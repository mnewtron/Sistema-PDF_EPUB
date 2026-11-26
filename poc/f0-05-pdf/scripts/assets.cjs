const fs = require('node:fs');
const path = require('node:path');
const src = path.join(__dirname,'..','node_modules','pdfjs-dist');
const dest = path.join(__dirname,'..','public','pdf-assets');
fs.mkdirSync(dest,{recursive:true});
for (const dir of ['cmaps','standard_fonts','wasm','iccs']) {
  if (fs.existsSync(path.join(src,dir))) fs.cpSync(path.join(src,dir),path.join(dest,dir),{recursive:true});
}
