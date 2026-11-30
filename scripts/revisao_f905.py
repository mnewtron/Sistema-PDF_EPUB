"""Revisão de distribuição F9-05. Somente leitura do projeto e do ZIP R2."""
import argparse, hashlib, json, re, stat, sys, zipfile
from pathlib import Path
from collections import Counter
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent/'installer'))
from gerenciar_instalacao import parse_manifest, relative, MAX_FILES, MANIFEST, require, digest

def jsonfile(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def matrix(path):
    rows=jsonfile(path)['requisitos']
    expected={f'RF-{g}-{i:02}' for g,n in [('CORE',5),('PDF',7),('EPUB',7),('ANN',5),('EDT',7),('ORG',5),('OCR',6),('CNV',6),('SEC',7),('AUT',4),('AI',5)] for i in range(1,n+1)}|{f'RNF-{i:02}' for i in range(1,9)}
    require(len(rows)==len(expected) and {x['id'] for x in rows}==expected,'Matriz incompleta ou duplicada.')
    require(all(x['estado'] in ('ATENDIDO_NO_ESCOPO','PARCIAL','PENDENTE') and x['evidencia_e_limite'] and x['aceitacao'] for x in rows),'Estado ou evidência inválida.')
    return dict(Counter(x['estado'] for x in rows))

def audit(path,code):
    if path is None:return {'status':'NOT_RUN'}
    try:
        raw=jsonfile(path)
        if raw.get('error') or raw.get('auditReportVersion')!=2:raise ValueError()
        counts=raw['metadata']['vulnerabilities']
        keys=('info','low','moderate','high','critical','total')
        if any(type(counts[k]) is not int or counts[k]<0 for k in keys):raise ValueError()
        if sum(counts[k] for k in keys[:-1])!=counts['total'] or code not in (0,1) or (code==0)!=(counts['total']==0):raise ValueError()
        if not isinstance(raw['vulnerabilities'],dict) or len(raw['vulnerabilities'])!=counts['total']:raise ValueError()
        return {'status':'COMPLETED','counts':{k:counts[k] for k in keys},'sha256':digest(path),'exitCode':code}
    except (ValueError,KeyError,TypeError,OSError,AttributeError):return {'status':'INVALID_OR_FAILED','exitCode':code}

def npm_inventory(root):
    entries=jsonfile(root/'package-lock.json')['packages']; rows=[]
    for name,entry in sorted(entries.items()):
        if not name:continue
        require(name.startswith('node_modules/') and '..' not in name.split('/') and '\\' not in name,'Entrada lock inesperada.')
        path=root/name/'package.json'; notices=[]; license=None
        if path.is_file():
            meta=jsonfile(path); license=meta.get('license')
            status='MATCH' if meta.get('version')==entry.get('version') else 'VERSION_MISMATCH'
            for f in sorted(path.parent.iterdir()):
                if re.match(r'^(licen[sc]e|notice|copying|copyright)([._-]|$)',f.name,re.I) and f.is_file() and not f.is_symlink():
                    notices.append({'name':f.name,'sha256':digest(f)})
        else:status='OPTIONAL_ABSENT' if entry.get('optional') else 'MISSING'
        rows.append(dict(path=name,version=entry.get('version'),declaredLicense=entry.get('license'),installedLicense=license,status=status,notices=notices))
    return rows

def payload(path,expected):
    require(re.fullmatch('[a-fA-F0-9]{64}',expected or '') and digest(path)==expected.lower(),'Hash externo do ZIP divergente.')
    with zipfile.ZipFile(path) as z:
        infos=z.infolist(); seen=set()
        require(len(infos)<=MAX_FILES+1,'ZIP excessivo.')
        for info in infos:
            n=relative(info.filename)
            require(not info.is_dir() and n.casefold() not in seen and not stat.S_ISLNK(info.external_attr>>16) and not info.flag_bits&1,'Entrada ZIP inválida.')
            seen.add(n.casefold())
        require(MANIFEST in z.namelist() and z.getinfo(MANIFEST).file_size<=8*1024**2,'Manifesto ausente.')
        m=parse_manifest(z.read(MANIFEST))
        require(m['revision']=='1.20','Somente pacote homologado R2.')
        require(set(z.namelist())==set(m['files'])|{MANIFEST},'Arquivos inesperados.')
        notices=[]; suspicious=[]
        for name,row in m['files'].items():
            require(z.getinfo(name).file_size==row['bytes'],'Tamanho divergente.')
            with z.open(name) as f: actual=hashlib.file_digest(f,'sha256').hexdigest()
            require(actual==row['sha256'],'Hash interno divergente: '+name)
            base=name.rsplit('/',1)[-1]
            if re.match(r'^(licen[sc]e|notice|copying|copyright)([._-]|$)',base,re.I):notices.append(name)
            if re.search(r'(?i)(\.sqlite(?:3)?(?:-wal|-shm)?$|\.db$|\.pfx$|\.p12$|^\.env(?:\.|$)|^id_rsa$)',base):suspicious.append(name)
        return dict(status='MATCH',version=m['version'],revision=m['revision'],sha256=expected.lower(),files=len(m['files']),notices=sorted(notices),sensitiveNameCandidates=sorted(suspicious),scanScope='Nomes conhecidos; não é DLP nem prova de ausência de segredos.')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ['projeto','pacote','saida','auditoria']:p.add_argument('--'+arg,type=Path,required=arg!='auditoria')
    p.add_argument('--sha256',required=True);p.add_argument('--audit-exit-code',type=int);a=p.parse_args()
    root=a.projeto.resolve(); out=a.saida.resolve()
    require(not out.is_relative_to(root) and not out.exists(),'Saída existente ou dentro do projeto.')
    require(out.parent.is_dir(),'Pasta de saída não existe.')
    m=matrix(root/'docs/validacao/F9-05_Matriz_Requisitos.json')
    rows=npm_inventory(root); pkg=payload(a.pacote,a.sha256); au=audit(a.auditoria,a.audit_exit_code)
    blockers=['Licenças transitivas e avisos de redistribuição não homologados','Assinatura comercial e validação Windows limpo independente pendentes','Requisitos obrigatórios parciais e revisão de segurança independente pendentes','Revisão jurídica e autorização explícita de publicação ausentes']
    if au['status']!='COMPLETED' or au['counts']['total']:blockers.append('Auditoria npm ausente, inválida ou com achados')
    if pkg['sensitiveNameCandidates']:blockers.append('Nomes de possíveis dados sensíveis no pacote: investigar')
    if any(r['status'] not in ('MATCH','OPTIONAL_ABSENT') or not r['declaredLicense'] for r in rows):blockers.append('Inventário npm exige investigação')
    report=dict(stage='F9-05',revision='1.21',reviewCompleted=True,publicReleaseAuthorized=False,releaseDecision='BLOCKED',matrix=m,lockSha256=digest(root/'package-lock.json'),npm=rows,audit=au,payload=pkg,blockers=blockers)
    with out.open('x',encoding='utf-8') as f:json.dump(report,f,ensure_ascii=False,indent=2)
    print('F9-05_REVISAO: COMPLETED | PUBLIC_RELEASE: BLOCKED')
    print('Matriz:',m,'| npm:',len(rows),'| pacote:',pkg['status'],'| auditoria:',au['status'])
if __name__=='__main__':
    try:main()
    except Exception as e:print('INTERROMPIDO:',e);sys.exit(1)
