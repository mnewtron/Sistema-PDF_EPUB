// No import of PDF.js runtime: keeps the reader lazy.
import type {PDFDocumentProxy} from 'pdfjs-dist';
export type Access={protected:boolean;copy:boolean;annotate:boolean;passwordRequired:boolean;verified:boolean};
const unknown:Access=Object.freeze({protected:true,copy:false,annotate:false,passwordRequired:false,verified:false});
const policies=new WeakMap<PDFDocumentProxy,Access>();
export function policyFrom(permissions:ReadonlySet<number>|null,encrypted:boolean,passwordRequired:boolean):Access{
 const protectedPdf=encrypted||passwordRequired||permissions!==null;
 if(!protectedPdf)return Object.freeze({protected:false,copy:true,annotate:true,passwordRequired:false,verified:true});
 const copy=!passwordRequired&&permissions!==null&&permissions.has(16);
 return Object.freeze({protected:true,copy,annotate:copy&&permissions!.has(32),passwordRequired,verified:true});
}
export async function registerPdfAccess(doc:PDFDocumentProxy,passwordRequired:boolean){
 let access:Access;
 try{const [permissions,metadata]=await Promise.all([doc.getPermissions(),doc.getMetadata()]);access=policyFrom(permissions,Boolean(metadata.info&&'EncryptFilterName' in metadata.info&&metadata.info.EncryptFilterName),passwordRequired);}
 catch{access=unknown;}
 policies.set(doc,access);return access;
}
export function pdfAccess(doc:PDFDocumentProxy):Access{return policies.get(doc)??unknown;}
export type PasswordRequest=(retry:boolean,signal:AbortSignal)=>Promise<string|null>;
export const MAX_PASSWORD_ATTEMPTS=3;
export function passwordValid(value:unknown):value is string{return typeof value==='string'&&value.length>0&&value.length<=256&&!value.includes('\0');}
