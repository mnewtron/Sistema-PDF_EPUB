const fs=require('node:fs'),p=require('node:path');
for(const dir of ['cmaps','standard_fonts','wasm','iccs']){
 const src=p.join(__dirname,'../node_modules/pdfjs-dist',dir);
 const dst=p.join(__dirname,'../dist/pdf-assets',dir);
 fs.mkdirSync(dst,{recursive:true});
 for(const f of fs.readdirSync(src,{withFileTypes:true}))if(f.isFile())fs.copyFileSync(p.join(src,f.name),p.join(dst,f.name));
}
