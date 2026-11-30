"""One CPU inference request, fixed fictional corpus, no network or persistence."""
import hashlib, json, math, sys, time
from pathlib import Path
ROOT=Path(__file__).resolve().parent
CONFIG=json.loads((ROOT/'model.json').read_text(encoding='utf-8'))
CORPUS=json.loads((ROOT/'corpus.json').read_text(encoding='utf-8'))
def verify_model(folder):
    for name,entry in CONFIG['files'].items():
        p=folder/name
        if p.is_symlink() or not p.is_file() or p.stat().st_size>150*1024*1024:
            raise ValueError('Modelo inválido.')
        with p.open('rb') as f:
            if hashlib.file_digest(f,'sha256').hexdigest()!=entry['sha256']:
                raise ValueError('Hash do modelo divergente.')
def validate(job):
    if not isinstance(job,dict) or set(job)!={'version','query','scope'} or type(job['version']) is not int or job['version']!=1:
        raise ValueError('Contrato inválido.')
    q,s=job['query'],job['scope']
    if not isinstance(q,str) or not 1<=len(q)<=240 or not q.strip() or any(ord(c)<32 or ord(c)==127 for c in q):
        raise ValueError('Consulta inválida.')
    if not isinstance(s,list) or not 1<=len(s)<=2 or any(x not in ('pdf-demo','epub-demo') for x in s) or len(set(s))!=len(s):
        raise ValueError('Escopo inválido.')
    return q,[r for r in CORPUS if r['document'] in s]
def infer(folder,job):
    q,rows=validate(job)
    start=time.perf_counter()
    verify_model(folder)
    import importlib.metadata as md
    for pkg,version in CONFIG['versions'].items():
        if md.version(pkg)!=version:raise ValueError('Versão do runtime divergente.')
    import numpy as np
    import onnxruntime as ort
    from tokenizers import Tokenizer
    t=Tokenizer.from_file(str(folder/'tokenizer.json'))
    t.enable_truncation(max_length=256)
    t.enable_padding(pad_id=1,pad_token='<pad>')
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=2;opts.inter_op_num_threads=1
    opts.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL
    opts.log_severity_level=3
    session=ort.InferenceSession(str(folder/'model_quantized.onnx'),sess_options=opts,providers=['CPUExecutionProvider'])
    if session.get_providers()!=['CPUExecutionProvider']:raise ValueError('Provedor inesperado.')
    e=t.encode_batch(['query: '+q]+['passage: '+r['text'] for r in rows])
    fields={'input_ids':'ids','attention_mask':'attention_mask','token_type_ids':'type_ids'}
    if {i.name for i in session.get_inputs()}!=set(fields):raise ValueError('Contrato ONNX inesperado.')
    values={name:np.array([getattr(z,attr) for z in e],dtype=np.int64) for name,attr in fields.items()}
    y=session.run(['last_hidden_state'],values)[0]
    mask=values['attention_mask'][...,None]
    if y.shape!=(len(e),mask.shape[1],384) or not np.isfinite(y).all():raise ValueError('Embedding inválido.')
    v=(y*mask).sum(1)/mask.sum(1)
    norms=np.linalg.norm(v,axis=1,keepdims=True)
    if np.any(norms<=0):raise ValueError('Embedding vazio.')
    v=v/norms
    scores=(v[1:]@v[0]).tolist()
    if any(not math.isfinite(x) or abs(x)>1.000001 for x in scores):raise ValueError('Similaridade inválida.')
    return {'version':1,'scores':[max(-1,min(1,x)) for x in scores],'dimension':384,'elapsedMs':round((time.perf_counter()-start)*1000)}
def main():
    try:
        if len(sys.argv)!=2:raise ValueError('Argumentos inválidos.')
        raw=sys.stdin.buffer.read(8193)
        if len(raw)>8192:raise ValueError('Entrada excessiva.')
        result=infer(Path(sys.argv[1]),json.loads(raw))
        print(json.dumps(result,allow_nan=False),flush=True)
    except Exception:
        # Never echo source, query, filesystem path or traceback.
        print('Falha no motor semântico local.',file=sys.stderr,flush=True)
        sys.exit(1)
if __name__=='__main__':main()
