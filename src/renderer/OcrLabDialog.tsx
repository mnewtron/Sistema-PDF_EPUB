import React,{useEffect,useRef,useState} from 'react';
import type {OcrFixture,OcrLanguage,OcrResult,OcrStatus} from '../shared/contracts';

export function OcrLabDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),locked=useRef(false);
 const [fixture,setFixture]=useState<OcrFixture>('por'),[language,setLanguage]=useState<OcrLanguage>('por');
 const [preview,setPreview]=useState<{label:string;preview:string}|null>(null),[status,setStatus]=useState<OcrStatus|null>(null);
 const [result,setResult]=useState<OcrResult|null>(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const bridge=window.marcialReader;
 async function refresh(){
  if(locked.current)return;locked.current=true;setBusy(true);setMsg('Verificando Tesseract…');setStatus(null);
  try{const r=await bridge.ocrStatus();if(!alive.current)return;if(r.ok){setStatus(r.value);setMsg(r.value.languages.length===2?'Motor disponível. Escolha uma amostra.':'Instale os dois idiomas para a homologação.');}else setMsg(r.error);}
  catch{if(alive.current)setMsg('Não foi possível verificar o motor OCR.');}
  finally{locked.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{const d=ref.current!;alive.current=true;d.showModal();void refresh();return()=>{alive.current=false;void bridge.ocrCancel();if(d.open)d.close();};},[]);
 useEffect(()=>{let current=true;setPreview(null);setResult(null);void bridge.ocrPreview(fixture).then(r=>{if(!current)return;if(r.ok)setPreview(r.value);else setMsg(r.error);}).catch(()=>{if(current)setMsg('Falha na prévia.');});return()=>{current=false;};},[fixture]);
 const available=!!status&&language.split('+').every(l=>status.languages.includes(l as 'por'|'eng'));
 async function recognize(){
  if(locked.current||!available||!preview)return;
  locked.current=true;setBusy(true);setResult(null);setMsg('Reconhecendo texto localmente…');
  try{
   const r=await bridge.ocrRun({version:1,fixture,language});if(!alive.current)return;
   if(r.ok){setResult(r.value);setMsg('Reconhecimento concluído. Compare o resultado com a referência.');}else setMsg(r.error);
  }catch{if(alive.current)setMsg('Falha na comunicação com o motor OCR.');}
  finally{locked.current=false;if(alive.current)setBusy(false);}
 }
 return <dialog ref={ref} className="library-dialog ocr-lab-dialog" data-testid="ocr-dialog" aria-labelledby="ocr-title" onCancel={e=>{e.preventDefault();close();}}>
  <header><div><h2 id="ocr-title">OCR · laboratório local</h2><p>Reconhecimento de caracteres · F6-01</p></div><button className="button" data-testid="ocr-close" onClick={close}>Fechar</button></header>
  <p>Somente amostras de demonstração verificadas. PDFs e imagens pessoais serão habilitados após os gates de segurança.</p>
  <div className="ocr-runtime"><strong data-testid="ocr-runtime">{status?status.version+' · Idiomas: '+status.languages.join(', '):'Motor ainda não disponível'}</strong><button className="button" data-testid="ocr-refresh" disabled={busy} onClick={()=>void refresh()}>Verificar motor</button></div>
  <div className="ocr-controls">
   <label>Amostra<select data-testid="ocr-fixture" value={fixture} disabled={busy} onChange={e=>{const f=e.target.value as OcrFixture;setFixture(f);setLanguage(f);setResult(null);}}><option value="por">Português</option><option value="eng">Inglês</option></select></label>
   <label>Idioma OCR<select data-testid="ocr-language" value={language} disabled={busy} onChange={e=>{setLanguage(e.target.value as OcrLanguage);setResult(null);}}><option value="por">Português</option><option value="eng">Inglês</option><option value="por+eng">Português + inglês</option></select></label>
   <button className="button primary" data-testid="ocr-run" disabled={busy||!available||!preview} onClick={()=>void recognize()}>Reconhecer texto</button>
   <button className="button" data-testid="ocr-cancel" disabled={!busy} onClick={()=>void bridge.ocrCancel()}>Cancelar</button>
  </div>
  <p role="status" data-testid="ocr-message">{msg}</p>
  {preview&&<section aria-label="Imagem original" className="ocr-image"><img data-testid="ocr-preview" src={preview.preview} alt={preview.label}/></section>}
  {result&&<section className="ocr-output" data-testid="ocr-output">
   <div className="ocr-metrics"><strong data-testid="ocr-accuracy">Acurácia da amostra: {result.accuracy.toLocaleString('pt-BR')}%</strong><span>{result.elapsedMs} ms · Imagem original preservada</span></div>
   <div className="ocr-columns"><label>Texto reconhecido (selecionável e copiável)<textarea data-testid="ocr-text" readOnly value={result.text} rows={7}/></label><label>Referência conhecida<textarea readOnly value={result.reference} rows={7}/></label></div>
   <p>Comparação por distância de edição dos caracteres, preservando acentos, após normalizar apenas espaços. Meta de 95% para amostras limpas; este teste não substitui um corpus representativo.</p>
  </section>}
 </dialog>;
}
