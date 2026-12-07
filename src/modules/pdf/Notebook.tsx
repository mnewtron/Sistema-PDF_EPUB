import React,{useEffect,useState} from 'react';
import type {NotebookData,NotebookFilter,NotebookFormat,NotebookRow} from '../../shared/contracts';
const EMPTY:NotebookFilter={documentId:'',color:'',type:'',tag:'',query:'',sourceFormat:'',commented:false,order:'source'};
const COLORS={yellow:'Amarelo',green:'Verde',blue:'Azul',pink:'Rosa',purple:'Roxo',black:'Preto',red:'Vermelho'};
const TYPES={highlight:'Marca-texto',underline:'Sublinhado',strikeout:'Tachado',freehand:'Lápis',arrow:'Seta',rectangle:'Retângulo',ellipse:'Círculo / elipse',note:'Anotação',freetext:'Texto livre',image:'Imagem'};
const PAGE=50;
export function Notebook({close,go,initialDocument}:{close:()=>void;go:(row:NotebookRow)=>void;initialDocument:string|null}){
 const [filter,setFilter]=useState<NotebookFilter>(EMPTY),[data,setData]=useState<NotebookData|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[format,setFormat]=useState<NotebookFormat>('txt'),[group,setGroup]=useState<'document'|'color'|'tag'|'none'>('document'),[visible,setVisible]=useState(PAGE),[revision,setRevision]=useState(0);
 useEffect(()=>{
  let live=true;setLoading(true);setError('');setVisible(PAGE);
  const timer=setTimeout(async()=>{try{const r=await window.marcialReader.listNotebook(filter);if(!live)return;if(r.ok){
   setData(r.value);
   if(initialDocument&&filter===EMPTY){const doc=r.value.documents.find(d=>d.lease===initialDocument);if(doc)setFilter({...EMPTY,documentId:doc.id});}
  }else{setData(null);setError(r.error);}}catch{if(live){setData(null);setError('Falha ao consultar o Caderno.');}}finally{if(live)setLoading(false);}},120);
  return()=>{live=false;clearTimeout(timer);};
 },[filter,revision,initialDocument]);
 const patch=(p:Partial<NotebookFilter>)=>{setLoading(true);setFilter(f=>({...f,...p}));};
 async function exportNow(){if(busy||loading)return;setBusy(true);setError('');try{const r=await window.marcialReader.exportNotebook(filter,format);setError(r.ok?r.value.canceled?'Exportação cancelada.':r.value.count+' marcações exportadas: '+r.value.name:r.error);}catch{setError('Falha ao exportar.');}finally{setBusy(false);}}
 const grouping=(r:NotebookRow)=>group==='document'?r.documentId:group==='tag'?r.tag||'Sem etiqueta':group==='color'?r.color:'all';
 const title=(r:NotebookRow)=>group==='document'?r.title:group==='tag'?r.tag||'Sem etiqueta':group==='color'?COLORS[r.color]:'Resultados';
 const ordered=data?.rows??[],groups=new Map<string,{title:string;rows:NotebookRow[]}>();
 for(const r of ordered){const key=grouping(r);if(!groups.has(key))groups.set(key,{title:title(r),rows:[]});groups.get(key)!.rows.push(r);}
 let remaining=visible;
 return <section className="notebook" data-testid="notebook" aria-label="Caderno de Estudos">
  <header className="notebook-head" data-focus-zone="caderno cabeçalho"><div><p className="eyebrow">CADERNO DE ESTUDOS · LOCAL</p><h1>Seus destaques e anotações</h1><p>Consulte também marcações de PDFs e EPUBs fechados. Os arquivos originais não são modificados.</p></div><button className="button" data-testid="notebook-close" onClick={close}>Voltar à leitura</button></header>
  <div className="notebook-filters" role="group" aria-label="Filtros do Caderno" data-focus-zone="caderno filtros">
   <label>Buscar<input data-testid="notebook-query" placeholder="Trecho, comentário, etiqueta…" maxLength={300} value={filter.query} onChange={e=>patch({query:e.target.value})}/></label>
   <label>Documento<select data-testid="notebook-document" value={filter.documentId} onChange={e=>patch({documentId:e.target.value})}><option value="">Todos os documentos</option>{data?.documents.map((d,i)=><option key={d.id} value={d.id}>{d.title}{data.documents.filter(x=>x.title===d.title).length>1?' · '+(i+1):''}</option>)}</select></label>
   <label>Cor<select data-testid="notebook-color" value={filter.color} onChange={e=>patch({color:e.target.value})}><option value="">Todas</option>{Object.entries(COLORS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label>Tipo<select data-testid="notebook-type" value={filter.type} onChange={e=>patch({type:e.target.value})}><option value="">Todos</option>{Object.entries(TYPES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label>Etiqueta<select data-testid="notebook-tag" value={filter.tag} onChange={e=>patch({tag:e.target.value})}><option value="">Todas</option>{data?.tags.map(t=><option key={t}>{t}</option>)}</select></label>
   <label>Formato da fonte<select data-testid="notebook-source-format" value={filter.sourceFormat} onChange={e=>patch({sourceFormat:e.target.value as NotebookFilter['sourceFormat']})}><option value="">Todos</option><option value="pdf">PDF</option><option value="epub">EPUB</option></select></label>
   <label>Ordenar por<select data-testid="notebook-sort" value={filter.order} onChange={e=>patch({order:e.target.value as NotebookFilter['order']})}><option value="source">Documento e posição</option><option value="page-asc">Posição crescente</option><option value="page-desc">Posição decrescente</option></select></label>
   <label className="notebook-comment-filter"><input type="checkbox" data-testid="notebook-commented" checked={filter.commented} onChange={e=>patch({commented:e.target.checked})}/> Somente com comentário</label>
   <label>Agrupar por<select data-testid="notebook-group" value={group} onChange={e=>{setGroup(e.target.value as typeof group);setVisible(PAGE);}}><option value="document">Documento</option><option value="color">Cor</option><option value="tag">Etiqueta</option><option value="none">Sem grupos</option></select></label>
   <button className="button" data-testid="notebook-clear-filters" onClick={()=>patch({...EMPTY})}>Limpar filtros</button><button className="button" onClick={()=>{setLoading(true);setRevision(v=>v+1);}}>Atualizar</button>
  </div>
  <div className="notebook-export" data-focus-zone="caderno exportação" role="group" aria-label="Exportação do Caderno"><strong data-testid="notebook-count" role="status">{loading?'Carregando…':ordered.length+' de '+(data?.total??0)+' marcações'}</strong><span className="notebook-spacer"/><label>Formato <select data-testid="notebook-format" value={format} onChange={e=>setFormat(e.target.value as NotebookFormat)}><option value="txt">TXT</option><option value="md">Markdown</option><option value="docx">Word (.docx)</option><option value="pdf">PDF de estudo</option></select></label><button data-testid="notebook-export" className="primary" disabled={busy||loading||!ordered.length} onClick={()=>void exportNow()}>{busy?'Exportando…':'Exportar resultados'}</button></div>
  {error&&<p role="status" data-testid="notebook-status" className="notebook-feedback">{error}</p>}
  <div className="notebook-results" data-focus-zone="caderno resultados" role="region" aria-label="Marcações encontradas" tabIndex={0} aria-busy={loading}>
   {!loading&&!ordered.length&&<p>Nenhuma marcação corresponde à seleção. Abra um PDF ou EPUB e faça uma marcação para começar.</p>}
   {Array.from(groups.entries()).map(([key,g])=>{const partial=g.rows.slice(0,Math.max(0,remaining));remaining-=partial.length;return partial.length>0&&<section className="notebook-group" key={key}><h2>{g.title} <small>({g.rows.length})</small></h2>{partial.map(r=><article data-testid="notebook-row" key={r.id} className="notebook-row"><div className="notebook-row-meta"><span className={'notebook-color '+r.color}/><strong>{TYPES[r.type]}</strong><span>· {r.format==='epub'?'EPUB · Seção':'PDF · Página'} {r.page} · {r.title}</span>{r.tag&&<span className="notebook-tag">{r.tag}</span>}</div>{r.quote&&<blockquote>{r.quote}</blockquote>}{r.note&&<p><strong>Comentário: </strong>{r.note}</p>}<button className="button" data-testid="notebook-go" disabled={!r.lease} title={r.lease?'Localizar marcação':'Abra este documento novamente para navegar'} onClick={()=>go(r)}>{r.lease?'Ir à marcação ↗':r.format==='epub'?'EPUB fechado · abra-o para navegar':'PDF fechado · abra-o para navegar'}</button></article>)}</section>;})}
   {visible<ordered.length&&<button className="button" onClick={()=>setVisible(v=>v+PAGE)}>Mostrar mais {Math.min(PAGE,ordered.length-visible)}</button>}
  </div>
 </section>;
}
