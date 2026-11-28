'use strict';
// Reproducible, narrowly scoped derivative of the pinned PDF.js worker.
// Keep the upstream copyright/license header. The normal reader worker is unchanged.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const EXPECTED='43710009ea26bfbcb615524946e46e3aaf8ad927514f5e465e8ff6d18044ffe9';
function derive(source){
 const text=source.toString('utf8').replace(/\r\n/g,'\n');
 const hash=createHash('sha256').update(text).digest('hex');
 if(hash!==EXPECTED)throw Error('PDF.js worker divergente: revalidar F4-03 antes de gerar.');
 const replaceOnce=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Ponto de integração PDF.js divergente.');return s.replace(a,b);};
 let out=replaceOnce(text,'    this.#primaryDocument = primaryDocument;\n    pageInfos = this.#resolveInsertAfterIndices(pageInfos);',`    this.#primaryDocument = primaryDocument;
    // MarcialReader F4-03: offsets by destination index for dense multi-source plans.
    const mrOffsets = pageInfos[0]?.mrRotationOffsets;
    if (!Array.isArray(mrOffsets) || !mrOffsets.length ||
        mrOffsets.length > 500 ||
        mrOffsets.some(r => ![0, 90, 180, 270].includes(r))) {
      throw new Error("MarcialReader: invalid page rotations");
    }
    this.mrRotationOffsets = mrOffsets;
    const mrCrop = pageInfos[0]?.mrCropBoxes;
    if (mrCrop !== undefined && (!Array.isArray(mrCrop) ||
        mrCrop.length !== mrOffsets.length || mrCrop.some(b => b !== null &&
        (!Array.isArray(b) || b.length !== 4 || b.some(n => !Number.isFinite(n) ||
        Math.abs(n) > 1e7) || b[0] >= b[2] || b[1] >= b[3])))) {
      throw new Error("MarcialReader: invalid crop boxes");
    }
    this.mrCropBoxes = mrCrop;
    pageInfos = this.#resolveInsertAfterIndices(pageInfos);`);
 out=replaceOnce(out,'    if (this.oldPages.length === 0) {',`    if (this.oldPages.length !== this.mrRotationOffsets.length) {
      throw new Error("MarcialReader: incompatible output page count");
    }
    if (this.oldPages.length === 0) {`);
 out=replaceOnce(out,'    pageDict.set("Rotate", rotate);','    pageDict.set("Rotate", ((rotate + this.mrRotationOffsets[pageIndex]) % 360 + 360) % 360);');
 out=replaceOnce(out,'    const userUnit = page.userUnit;',`    const mrCropBox = this.mrCropBoxes?.[pageIndex];
    if (mrCropBox) {
      const view = page.view;
      if (mrCropBox[0] < view[0] - 0.0001 || mrCropBox[1] < view[1] - 0.0001 ||
          mrCropBox[2] > view[2] + 0.0001 || mrCropBox[3] > view[3] + 0.0001) {
        throw new Error("MarcialReader: crop outside original view");
      }
      pageDict.set("CropBox", mrCropBox);
    }
    const userUnit = page.userUnit;`);
 return out.replace(/\n\/\/# sourceMappingURL=pdf\.worker\.mjs\.map\s*$/,'\n');
}
function build(){
 const src=path.join(__dirname,'../node_modules/pdfjs-dist/build/pdf.worker.mjs');
 const dest=path.join(__dirname,'../dist/assets/mr-organizer.worker.mjs');
 const out=derive(fs.readFileSync(src));fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,out,'utf8');
 console.log('Worker organizador derivado de PDF.js 6.5.438; SHA-256 '+createHash('sha256').update(out).digest('hex'));
}
if(require.main===module)build();
module.exports={derive,EXPECTED};
