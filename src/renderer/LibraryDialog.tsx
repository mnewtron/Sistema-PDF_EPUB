import React,{useEffect,useRef,useState} from 'react';
import type {LibraryItem,LibraryMetadata,LibraryOrganization,LibraryOrganizationChange} from '../shared/contracts';
import {DEFAULT_LIBRARY_FILTER,selectLibrary} from './catalog-filters';
import type {LibraryFilter} from './catalog-filters';
const PAGE_SIZE=12;
const EMPTY_ORG:LibraryOrganization={collections:[],favorites:[],memberships:{}};

export function LibraryDialog({close,active,title,canOpen,open,getMetadata}:{close:()=>void;active?:string;title?:string;canOpen:boolean;open:(id:string)=>void;getMetadata:()=>Promise<LibraryMetadata>}){
 const ref=useRef<HTMLDialogElement>(null);
 const [items,setItems]=useState<LibraryItem[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(true);
 const [details,setDetails]=useState<Record<string,LibraryMetadata>>({}),[page,setPage]=useState(0),[detailError,setDetailError]=useState(false);
 const [org,setOrg]=useState<LibraryOrganization>(EMPTY_ORG),[filter,setFilter]=useState('all'),[name,setName]=useState(''),[rename,setRename]=useState(''),[deleteConfirm,setDeleteConfirm]=useState(false);
 const [selection,setSelection]=useState<LibraryFilter>(DEFAULT_LIBRARY_FILTER),[catalog,setCatalog]=useState<Record<string,import('../shared/contracts').CatalogEntry>>({});
 const [catalogReady,setCatalogReady]=useState(false);
 const [orgReady,setOrgReady]=useState(false);
 const working=useRef(false),mounted=useRef(false);
 const collection=org.collections.find(c=>c.id===filter);
 const organized=filter==='favorites'?items.filter(item=>org.favorites.includes(item.id)):collection?items.filter(item=>(org.memberships[item.id]??[]).includes(collection.id)):items;
 const filtered=selectLibrary(organized,catalog,catalogReady?selection:{...selection,position:'all',order:selection.order==='recent'?'original':selection.order});
 function patchSelection(p:Partial<LibraryFilter>){setSelection(s=>({...s,...p}));setPage(0);}
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),current=Math.min(page,pages-1),shown=filtered.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE);
 const selectionKey=shown.map(x=>x.id).join(',');
 async function refresh(){
   const [r,o,c]=await Promise.all([window.marcialReader.listLibrary(),window.marcialReader.libraryOrganization(),window.marcialReader.catalog()]);
   if(!r.ok)throw Error(r.error);
   if(mounted.current){setCatalogReady(c.ok);if(c.ok)setCatalog(Object.fromEntries(c.value.map(x=>[x.id,x])));else {setCatalog({});setMessage(c.error);}setItems(r.value);setOrgReady(o.ok);if(o.ok)setOrg(o.value);else setMessage(o.error);}
 }
 useEffect(()=>{
   mounted.current=true;
   const d=ref.current!;d.showModal();
   working.current=true;
   refresh().catch(e=>{if(mounted.current)setMessage(e.message??'Falha na consulta.');}).finally(()=>{working.current=false;if(mounted.current)setBusy(false);});
   return()=>{mounted.current=false;if(d.open)d.close();};
 },[]);
 useEffect(()=>{
   let live=true;setDetails({});setDetailError(false);
   if(shown.length)void window.marcialReader.libraryMetadata(shown.map(x=>x.id)).then(r=>{if(!live)return;if(r.ok)setDetails(r.value);else setDetailError(true);}).catch(()=>{if(live)setDetailError(true);});
   return()=>{live=false;};
 },[items,selectionKey]);
 async function action(f:()=>Promise<string>){
   if(working.current)return;
   working.current=true;setBusy(true);setMessage('');
   try{const m=await f();await refresh();if(mounted.current)setMessage(m);}
   catch(e){if(mounted.current)setMessage(e instanceof Error?e.message:'Operação não concluída.');}
   finally{working.current=false;if(mounted.current)setBusy(false);}
 }
 async function add(){
   if(!active)return;
   await action(async()=>{let metadata:LibraryMetadata|undefined;try{metadata=await getMetadata();}catch{}
    const r=await window.marcialReader.addLibrary(active,metadata);if(!r.ok)throw Error(r.error);return 'Referência salva na biblioteca.';});
 }
 async function remove(id:string){
   await action(async()=>{const r=await window.marcialReader.removeLibrary(id);if(!r.ok)throw Error(r.error);return r.value?'Referência removida. Original e marcações preservados.':'Referência já removida.';});
 }
 function selectFilter(value:string){setFilter(value);setPage(0);setRename(org.collections.find(c=>c.id===value)?.name??'');setDeleteConfirm(false);}
 async function organize(change:LibraryOrganizationChange,message:string){
   await action(async()=>{
    const out=await window.marcialReader.changeLibraryOrganization(change);if(!out.ok)throw Error(out.error);
    if(mounted.current){setOrg(out.value);if(change.type==='create')setName('');if(change.type==='rename')setRename(out.value.collections.find(c=>c.id===change.id)?.name??'');if(change.type==='delete'){setFilter('all');setPage(0);setDeleteConfirm(false);}}
    return message;
   });
 }
 return <dialog ref={ref} className="library-dialog library-visual" data-testid="library-dialog" aria-labelledby="library-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
   <header><div><h2 id="library-title">Minha biblioteca</h2><p>Documentos cadastrados neste computador · Offline</p></div><button className="button" data-testid="library-close" onClick={close} disabled={busy}>Fechar</button></header>
   <div className="library-add"><div><strong>{active?'Documento atual':'Nenhum documento ativo'}</strong><small>{active?title:'Abra um PDF ou EPUB para cadastrá-lo.'}</small></div><button className="primary" data-testid="library-add" disabled={!active||busy} onClick={()=>void add()}>{busy?'Aguarde…':'Adicionar / atualizar documento atual'}</button></div>
   <p className="library-note">Guarda referências e pequenas capas locais, sem copiar os livros. Para atualizar um cadastro anterior, abra o documento e adicione-o novamente. Remover não exclui o original nem as marcações.</p>
   <div role="status" data-testid="library-status">{message}</div>
   {detailError&&<p role="alert">Não foi possível consultar os metadados desta página. Os documentos continuam disponíveis.</p>}
   <section className="library-organizer" aria-label="Organizar biblioteca">
     <div className="library-organize-row">
       <label>Exibir <select data-testid="library-filter" value={filter} disabled={busy||!orgReady} onChange={e=>selectFilter(e.target.value)}>
         <option value="all">Todos ({items.length})</option><option value="favorites">Favoritos ({org.favorites.length})</option>
         {org.collections.map(c=><option key={c.id} value={c.id}>{c.name} ({items.filter(x=>(org.memberships[x.id]??[]).includes(c.id)).length})</option>)}
       </select></label>
       <form onSubmit={e=>{e.preventDefault();void organize({type:'create',name},'Coleção criada.');}}><label htmlFor="library-new-collection">Nova coleção</label><input id="library-new-collection" data-testid="library-new-collection" value={name} maxLength={80} placeholder="Nome da coleção" disabled={busy||!orgReady} onChange={e=>setName(e.target.value)}/><button className="button" data-testid="library-create-collection" disabled={busy||!orgReady||!name.trim()}>Criar</button></form>
     </div>
     {collection&&<div className="library-organize-row"><form onSubmit={e=>{e.preventDefault();void organize({type:'rename',id:collection.id,name:rename},'Coleção renomeada.');}}><label htmlFor="library-rename">Renomear</label><input id="library-rename" data-testid="library-rename" maxLength={80} value={rename} onChange={e=>setRename(e.target.value)} disabled={busy}/><button className="button" data-testid="library-rename-submit" disabled={busy||!rename.trim()}>Salvar nome</button></form><button className="button" data-testid="library-delete-collection" onClick={()=>setDeleteConfirm(true)} disabled={busy}>Excluir coleção</button></div>}
     {collection&&deleteConfirm&&<div className="library-delete-confirm" role="group" aria-label="Confirmar exclusão da coleção"><span>Excluir “{collection.name}”? Os documentos, favoritos e marcações serão preservados.</span><button className="button" data-testid="library-confirm-delete" disabled={busy} onClick={()=>void organize({type:'delete',id:collection.id},'Coleção excluída. Documentos preservados.')}>Confirmar exclusão</button><button className="button" disabled={busy} onClick={()=>setDeleteConfirm(false)}>Cancelar</button></div>}
   </section>
   <div className="f1002c-filters" role="group" aria-label="Pesquisar e filtrar biblioteca">
     <label>Pesquisar biblioteca <input data-testid="library-query" value={selection.query} maxLength={300} placeholder="Título, autor, assunto, arquivo…" onChange={e=>patchSelection({query:e.target.value})}/></label>
     <label>Formato <select data-testid="library-format-filter" value={selection.format} onChange={e=>patchSelection({format:e.target.value as LibraryFilter['format']})}><option value="all">Todos</option><option value="pdf">PDF</option><option value="epub">EPUB</option></select></label>
     <label>Posição registrada <select data-testid="library-position-filter" disabled={!catalogReady} value={catalogReady?selection.position:'all'} onChange={e=>patchSelection({position:e.target.value as LibraryFilter['position']})}><option value="all">Todas</option><option value="recorded">Com posição</option><option value="unrecorded">Sem posição</option></select></label>
     <label>Ordenar por <select data-testid="library-sort" value={!catalogReady&&selection.order==='recent'?'original':selection.order} onChange={e=>patchSelection({order:e.target.value as LibraryFilter['order']})}><option value="original">Ordem original</option><option value="name-asc">Nome do arquivo A–Z</option><option value="name-desc">Nome do arquivo Z–A</option><option value="added">Cadastro recente</option><option value="recent" disabled={!catalogReady}>Última leitura</option></select></label>
     <button className="button" data-testid="library-clear-filters" onClick={()=>{setSelection(DEFAULT_LIBRARY_FILTER);setPage(0);selectFilter('all');}}>Limpar filtros</button>
   </div>
   {!catalogReady&&!busy&&<p role="status">Catálogo indisponível: filtros de posição e última leitura desativados.</p>}
   <div className="library-heading"><h3 data-testid="library-count">{filtered.length} {filtered.length===1?'documento':'documentos'}</h3>{pages>1&&<div className="library-pagination"><button className="button" data-testid="library-prev" disabled={current===0||busy} onClick={()=>setPage(current-1)}>Anterior</button><span data-testid="library-page">{current+1}/{pages}</span><button className="button" data-testid="library-next" disabled={current>=pages-1||busy} onClick={()=>setPage(current+1)}>Próxima</button></div>}</div>
   {!canOpen&&<p>Feche uma aba ou aguarde a abertura em andamento para abrir outro documento.</p>}
   {filtered.length===0&&!busy&&<p data-testid="library-empty">{(selection.query.trim()||selection.format!=='all'||selection.position!=='all')?'Nenhum documento encontrado.':filter==='all'?'Sua biblioteca está vazia.':filter==='favorites'?'Nenhum favorito.':'Nenhum documento nesta coleção.'}</p>}
   <ul className="library-list" aria-label="Documentos cadastrados">{shown.map(item=>{
     const meta=details[item.id],label=meta?.title||item.title,favorite=org.favorites.includes(item.id),memberships=org.memberships[item.id]??[];
     return <li key={item.id} data-testid="library-item">
       <div className="library-cover">{meta?.cover?<img data-testid="library-cover-image" src={meta.cover} alt="" loading="lazy"/>:<div className="library-cover-placeholder" data-testid="library-cover-placeholder"><span>{item.format.toUpperCase()}</span><small>Sem capa</small></div>}</div>
       <div className="library-description"><span className="library-format">{item.format.toUpperCase()}</span><strong className="library-title" data-testid="library-display-title">{label}</strong><span className="library-author" data-testid="library-author">{meta?.author||'Autor não informado'}</span><small className="library-name" title={item.title}>Arquivo: {item.title}</small>{catalog[item.id]?.progress&&<small>{item.format==='pdf'?'Página':'Seção'} {catalog[item.id].progress!.position}/{catalog[item.id].progress!.total} · última leitura</small>}
       {meta&&(meta.publisher||meta.date||meta.language||meta.subject)&&<details><summary>Metadados</summary><dl>{([['Editora',meta.publisher],['Data no arquivo',meta.date],['Idioma',meta.language],['Assunto',meta.subject]] as const).filter(([,v])=>v).map(([k,v])=><React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl></details>}</div>
       <div className="library-card-organization"><button className={'button library-favorite '+(favorite?'is-favorite':'')} data-testid="library-favorite" aria-label={(favorite?'Remover dos favoritos: ':'Adicionar aos favoritos: ')+item.title} aria-pressed={favorite} disabled={busy||!orgReady} onClick={()=>void organize({type:'favorite',id:item.id,enabled:!favorite},favorite?'Favorito removido.':'Adicionado aos favoritos.')}>{favorite?'★ Favorito':'☆ Favoritar'}</button>
       <details className="library-memberships"><summary>Coleções ({memberships.length})</summary>{org.collections.length?org.collections.map(c=><label key={c.id}><input type="checkbox" data-testid="library-membership" data-collection={c.id} checked={memberships.includes(c.id)} disabled={busy||!orgReady} onChange={e=>void organize({type:'membership',id:item.id,collectionId:c.id,enabled:e.target.checked},'Coleções atualizadas.')}/>{c.name}</label>):<small>Crie uma coleção acima.</small>}</details></div>
       <div className="library-actions"><button className="button" data-testid="library-open-item" aria-label={'Abrir '+item.title} disabled={!canOpen||busy} onClick={()=>open(item.id)}>Abrir</button><button className="button" data-testid="library-remove-item" aria-label={'Remover da biblioteca '+item.title} disabled={busy} onClick={()=>void remove(item.id)}>Remover</button></div>
      </li>;
   })}</ul>
 </dialog>;
}
