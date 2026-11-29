import React,{useEffect,useRef,useState} from 'react';
import type {OcrPdfLanguage,OcrPdfPreview,OcrPdfResult} from '../shared/contracts';

export function OcrPdfDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),lock=useRef(false);
 const [preview,setPreview]=useState<OcrPdfPreview|null>(null),[result,setResult]=useState<OcrPdfResult|null>(null);
 const [page,setPage]=useState(0),[language,setLanguage]=useState<OcrPdfLanguage>('auto'),[msg,setMsg]=useState(''),[busy,setBusy]=useState<'run'|'save'|null>(null);
 const bridge=window.marcialReader;
 useEffect(()=>{const d=ref.current!;alive.current=true;d.showModal();
  void bridge.ocrPdfPreview().then(r=>{if(!alive.current)return;if(r.ok)setPreview(r.value);else setMsg(r.error);}).catch(()=>{if(alive.current)setMsg('Falha ao carregar a demonstração.');});
  return()=>{alive.current=false;void bridge.ocrPdfCancel();if(d.open)d.close();};
 },[]);
 async function run(){
  if(lock.current||!preview)return;lock.current=true;setBusy('run');setResult(null);setMsg('Reconhecendo as duas páginas…');
  try{const r=await bridge.ocrPdfRun({version:1,language});if(!alive.current)return;if(r.ok){setResult(r.value);setMsg('Cópia preparada. Confira a camada de texto e salve com um novo nome.');}else setMsg(r.error);}
  catch{if(alive.current)setMsg('Falha no OCR PDF.');}
  finally{lock.current=false;if(alive.current)setBusy(null);}
 }
 async function save(){
  if(lock.current||!result)return;lock.current=true;setBusy('save');setMsg('');
  try{const r=await bridge.ocrPdfSave();if(!alive.current)return;setMsg(r.ok?(r.value.canceled?'Salvamento cancelado. Cópia preparada preservada.':'Salvo: '+r.value.name+' · Abra o PDF em uma nova aba e use Ctrl + F.'):r.error);}
  catch{if(alive.current)setMsg('Falha no salvamento.');}
  finally{lock.current=false;if(alive.current)setBusy(null);}
 }
 const current=result?.pages[page];
 return <dialog ref={ref} className="library-dialog ocr-lab-dialog" data-testid="ocr-pdf-dialog" aria-labelledby="ocr-pdf-title" onCancel={e=>{e.preventDefault();close();}}>
  <header><div><h2 id="ocr-pdf-title">PDF pesquisável · laboratório</h2><p>F6-02 · Camada invisível de texto · Offline</p></div><button className="button" data-testid="ocr-pdf-close" onClick={close}>Fechar</button></header>
  <p>PDF digitalizado de demonstração com duas páginas, sem texto original. As imagens incorporadas são preservadas byte a byte. A camada invisível é adicionada por atualização incremental; o PDF aberto na aba não é usado. Arquivos pessoais permanecem bloqueados até o gate de segurança.</p>
  <div className="ocr-controls"><label>Idiomas<select data-testid="ocr-pdf-language" disabled={!!busy} value={language} onChange={e=>{setLanguage(e.target.value as OcrPdfLanguage);setResult(null);void bridge.ocrPdfCancel();}}><option value="auto">Idioma conhecido de cada página</option><option value="por">Português</option><option value="eng">Inglês</option><option value="por+eng">Português + inglês</option></select></label>
   <button className="button primary" data-testid="ocr-pdf-run" disabled={!preview||!!busy} onClick={()=>void run()}>Gerar camada de texto</button>
   <button className="button" data-testid="ocr-pdf-cancel" disabled={busy!=='run'} onClick={()=>void bridge.ocrPdfCancel()}>Cancelar OCR</button>
   <button className="button primary" data-testid="ocr-pdf-save" disabled={!result||!!busy} onClick={()=>void save()}>Salvar PDF pesquisável como</button>
  </div>
  <p role="status" data-testid="ocr-pdf-message">{msg}</p>
  {preview&&<><div className="ocr-controls"><button className="button" data-testid="ocr-pdf-prev" disabled={page===0} onClick={()=>setPage(0)}>Anterior</button><strong data-testid="ocr-pdf-page">Página {page+1} / 2 · {page===0?'Português':'Inglês'}</strong><button className="button" data-testid="ocr-pdf-next" disabled={page===1} onClick={()=>setPage(1)}>Próxima</button></div>
   <div className="ocr-image"><img data-testid="ocr-pdf-image" src={preview.pages[page].image} alt={'Imagem original da página '+(page+1)}/></div></>}
  {result&&current&&<section className="ocr-output" data-testid="ocr-pdf-result">
   <div className="ocr-metrics"><strong data-testid="ocr-pdf-score">Acurácia da página: {current.accuracy.toLocaleString('pt-BR')}%</strong><span>{current.wordCount} palavras · {current.elapsedMs} ms · {result.bytes.toLocaleString('pt-BR')} bytes (PDF)</span></div>
   <div className="ocr-columns"><label>Texto reconhecido da página<textarea data-testid="ocr-pdf-text" readOnly value={current.text} rows={6}/></label><div><strong>Resultado da operação</strong><ul>{result.pages.map(p=><li key={p.page}>Página {p.page} · {p.language} · {p.accuracy.toLocaleString('pt-BR')}%</li>)}</ul><p>{result.pages.every(p=>p.accuracy>=95)?'Meta inicial atingida nas duas páginas.':'Atenção: uma página abaixo de 95%. Revise o texto e o idioma.'}</p></div></div>
   <p>O texto é uma estimativa do OCR, não uma transcrição garantida. A prévia acima mostra a imagem original; após salvar, reabra o PDF e confira a seleção e a busca.</p>
  </section>}
 </dialog>;
}
