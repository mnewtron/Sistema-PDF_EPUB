'use strict';
// PDF/A-2b candidate: flattened page images, ICC output intent, XMP identification.
// Independent validator is required before asserting conformity.
const {randomBytes}=require('node:crypto');
const {jpegInfo}=require('./pdf-images.cjs');
const icc=Buffer.from(require('./pdfa-srgb.json').profile,'base64');
function rgbJpeg(bytes){
 const info=jpegInfo(bytes);
 if(bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error('JPEG incompleto.');
 // Only baseline, 8-bit three-component JPEGs from the renderer.
 let i=2;
 while(i<bytes.length-3){
  if(bytes[i++]!==255)break;
  while(bytes[i]===255)i++;
  const marker=bytes[i++],len=bytes.readUInt16BE(i);
  if(marker===192&&bytes[i+2]===8&&bytes[i+7]===3)return info;
  if([193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)||len<2)break;
  i+=len;
 }
 throw Error('JPEG RGB de 8 bits e linha de base necessário.');
}
function makePdfa(raw,validateJob){
 if(!raw||Object.keys(raw).sort().join(',')!=='dpi,format,images'||raw.format!=='pdfa'||![96,150,300].includes(raw.dpi))throw Error('Solicitação PDF/A inválida.');
 const job=validateJob({format:'jpeg',images:raw.images});
 const objects=[null],add=v=>{objects.push(v);return objects.length-1;},set=(id,v)=>objects[id]=v,ref=n=>n+' 0 R';
 const stream=(dict,b)=>Buffer.concat([Buffer.from('<< '+dict+' /Length '+b.length+' >>\nstream\n'),b,Buffer.from('\nendstream')]);
 const catalog=add(''),tree=add('');
 const profile=add(stream('/N 3 /Alternate /DeviceRGB',icc));
 const intent=add('<< /Type /OutputIntent /S /GTS_PDFA1 /OutputConditionIdentifier (sRGB) /Info (sRGB built-in) /DestOutputProfile '+ref(profile)+' >>');
 const date=new Date().toISOString();
 const xmp=Buffer.from('<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance><xmp:CreateDate>'+date+'</xmp:CreateDate><xmp:ModifyDate>'+date+'</xmp:ModifyDate><dc:format>application/pdf</dc:format><pdf:Producer>MarcialReader</pdf:Producer></rdf:Description></rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>');
 const metadata=add(stream('/Type /Metadata /Subtype /XML',xmp)),pages=[];
 for(const image of job.images){
  const {width,height}=rgbJpeg(image.bytes),w=(width*72/raw.dpi).toFixed(4),h=(height*72/raw.dpi).toFixed(4);
  const object=add(stream('/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /BitsPerComponent 8 /ColorSpace [/ICCBased '+ref(profile)+'] /Filter /DCTDecode',image.bytes));
  const contents=add(stream('',Buffer.from('q\n'+w+' 0 0 '+h+' 0 0 cm\n/Im0 Do\nQ\n')));
  pages.push(add('<< /Type /Page /Parent '+ref(tree)+' /MediaBox [0 0 '+w+' '+h+'] /Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 '+ref(object)+' >> >> /Contents '+ref(contents)+' >>'));
 }
 set(tree,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map(ref).join(' ')+'] >>');
 set(catalog,'<< /Type /Catalog /Pages '+ref(tree)+' /Metadata '+ref(metadata)+' /OutputIntents ['+ref(intent)+'] >>');
 const chunks=[Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n','latin1')],offsets=[0];let offset=chunks[0].length;
 for(let i=1;i<objects.length;i++){const b=Buffer.concat([Buffer.from(i+' 0 obj\n'),Buffer.from(objects[i]),Buffer.from('\nendobj\n')]);offsets.push(offset);offset+=b.length;chunks.push(b);}
 const id=randomBytes(16).toString('hex');
 chunks.push(Buffer.from('xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root '+ref(catalog)+' /ID [<'+id+'><'+id+'>] >>\nstartxref\n'+offset+'\n%%EOF\n'));
 return {format:'pdfa',bytes:Buffer.concat(chunks),pages:pages.length};
}
module.exports={makePdfa};
