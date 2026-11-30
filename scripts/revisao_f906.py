"""Consolida evidências F9-06 sem publicar, instalar ou criar commit."""
import argparse,hashlib,json,math,re,subprocess,sys,xml.etree.ElementTree as ET
from pathlib import Path
sys.dont_write_bytecode=True
from revisao_f905 import jsonfile, digest, require, payload, matrix, npm_inventory

def nonnegative(v):return type(v) in (int,float) and math.isfinite(v) and v>=0
def build_hash(root):
    h=hashlib.sha256()
    for f in sorted((root/'dist').rglob('*'),key=lambda p:p.relative_to(root/'dist').as_posix()):
        require(not f.is_symlink(),'Link no build.')
        if f.is_file():h.update((f.relative_to(root/'dist').as_posix()+'\0'+digest(f)+'\n').encode())
    return h.hexdigest()

def smoke(text):
    metrics=[line[len('F9_03_METRICS '):] for line in text.splitlines() if line.startswith('F9_03_METRICS ')]
    require(len(metrics)==1,'Métricas F9-03 ausentes ou duplicadas.')
    m=json.loads(metrics[0])
    require(m['stage']=='F9-03' and m['platform']=='win32' and m['complete'] is True and m['originalsUnchanged'] is True,'Stress incompleto.')
    require(len(m['checks'])==6 and len({x['id'] for x in m['checks']})==6 and all(x['pass'] is True for x in m['checks']),'Controles F9-03 incompletos.')
    require(len(m['openings'])==1 and m['openings'][0]['pages']==1000 and nonnegative(m['openings'][0]['readyMs']),'PDF extenso não aferido.')
    require(len(m['cycles'])==3 and [x['cycle'] for x in m['cycles']]==[1,2,3],'Ciclos F9-03 incompletos.')
    for row in m['cycles']:
        require(row['opened']['openLeases']==5 and row['closed']['openLeases']==0 and row['closed']['leasedBytes']==0 and nonnegative(row['openMs']),'Recursos pendentes.')
    require(m['memory'][-1]['openLeases']==0 and m['memory'][-1]['leasedBytes']==0,'Retenção de leases.')
    # Localiza precisamente o objeto JSON emitido pelo smoke, sem depender de ordenação de campos.
    found=[]
    for match in re.finditer(r'(?m)^\{\s*\n\s*"version"\s*:',text):
        row,_=json.JSONDecoder().raw_decode(text[match.start():])
        if row.get('version')=='F9-04 R2':found.append(row)
    require(len(found)==1,'Resultado integrado ausente ou duplicado.')
    r=found[0];checks=r['checks']
    require(r['approved'] is True and len(checks)==245 and all(c['status']=='PASS' for c in checks),'Regressão integrada reprovada.')
    return {'approved':True,'count':245,'metrics':m}

def pdfa(report,pdf,xml):
    sample=report['pdfaSample']; h=digest(pdf)
    require(pdf.name==sample['name'] and pdf.stat().st_size==sample['bytes'] and h==sample['sha256'] and sample['profile']=='2b','PDF/A divergente.')
    f=report['benchmark']['phase6']
    require(f['pdfa']['sha256']==h and f['pdfa']['bytes']==sample['bytes'],'PDF/A fora do benchmark.')
    require(xml.stat().st_size<=16*1024*1024,'XML excessivo.')
    raw=xml.read_bytes();require(b'<!DOCTYPE' not in raw.upper() and b'<!ENTITY' not in raw.upper(),'XML não permitido.')
    z=ET.fromstring(raw)
    jobs=z.findall('./jobs/job');require(len(jobs)==1,'Número de trabalhos veraPDF divergente.')
    j=jobs[0];v=j.find('validationReport');d=v.find('details');i=j.find('item');s=z.find('batchSummary')
    require(v.get('isCompliant')=='true' and v.get('profileName')=='PDF/A-2b validation profile' and v.get('jobEndStatus')=='normal' and d.get('failedRules')=='0' and d.get('failedChecks')=='0','veraPDF não aprovado.')
    require(i.get('size')==str(sample['bytes']) and i.findtext('name').replace('\\','/').split('/')[-1]==pdf.name and s.get('totalJobs')=='1' and all(s.get(k)=='0' for k in ('failedToParse','encrypted','outOfMemory','veraExceptions')),'XML não corresponde à amostra.')
    return {'status':'COMPLIANT','profile':'2b','sha256':h,'xmlSha256':digest(xml)}

def benchmark(root,path):
    d=jsonfile(path)
    require(d['completed'] is True and d['quick'] is False and not d['errors'] and d['benchmark']['platform']=='win32' and d['benchmark']['arch']=='x64','Benchmark integral Windows não aprovado.')
    # Reaproveita o gate original que valida IDs, medições e inventários.
    js="const fs=require('fs');const gate=require('./src/main/quality-phase8-report.cjs');process.exit(gate.collectionComplete(JSON.parse(fs.readFileSync(process.argv[1],'utf8')))?0:1)"
    require(subprocess.run(['node','-e',js,str(path)],cwd=root).returncode==0,'Gate F8-06 não aprovado.')
    b=d['benchmark']; f=b['phase6']
    require(all(row['pass'] is True for name in ('study','phase4','phase5','phase6','phase7','phase8') for row in b[name]['steps']) and all(c['closed'] is True and len(c['visited'])==5 for c in b['cycles']) and any(c['id']=='sqlite_integrity' and c['pass'] is True for c in b['checks']),'Cenários ou SQLite não aprovados.')
    require(len(f['fixtures'])==17 and len(f['outputs'])==18 and f['originalsUnchanged'] is True and len(f['ocrSamples'])==3 and {x['language'] for x in f['ocrSamples']}=={'por','eng','por+eng'} and all(x['accuracy']>=95 and x['originalPreserved'] is True for x in f['ocrSamples']),'OCR ou originais F6 divergentes.')
    h=build_hash(root);l=digest(root/'package-lock.json')
    require(d['buildUnchanged'] is True and d['lockUnchanged'] is True and d['buildSha256']==d['buildSha256Final']==h and d['lockSha256']==d['lockSha256Final']==l,'Build ou lock divergente.')
    a=d['audit']; c=a['counts']; keys=('info','low','moderate','high','critical')
    require(a['status']=='COMPLETED' and all(type(c[k]) is int and c[k]>=0 for k in (*keys,'total')) and sum(c[k] for k in keys)==c['total'] and type(a['exitCode']) is int and a['exitCode'] in (0,1) and (a['exitCode']==0)==(c['total']==0) and len(a['findings'])==c['total'],'Auditoria incompleta ou inconsistente.')
    return d

def preservation(before,after):
    require(before==after and set(before)=={'development','installed'},'Bancos ou sidecars divergentes.')
    for rows in before.values():
        require('marcialreader.sqlite' in rows and all(k in ('marcialreader.sqlite','marcialreader.sqlite-wal','marcialreader.sqlite-shm','marcialreader.sqlite-journal') and re.fullmatch('[a-fA-F0-9]{64}',v) for k,v in rows.items()),'Hash de banco ausente ou inválido.')
    return 'MATCH'

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ('projeto','evidencias','pacote','saida'):p.add_argument('--'+n,type=Path,required=True)
    p.add_argument('--sha256',required=True);a=p.parse_args()
    root=a.projeto.resolve();e=a.evidencias.resolve();out=a.saida.resolve()
    require(not e.is_relative_to(root) and not out.is_relative_to(root) and out.parent==e and not out.exists(),'Use sessão externa e relatório novo.')
    reports=list(e.glob('MarcialReader_F8-06_*.json'));require(len(reports)==1,'Sessão deve ter um benchmark.')
    d=benchmark(root,reports[0]); sample=d['pdfaSample']['name'];require(re.fullmatch(r'MarcialReader_F8-06_PDFA_[0-9TZ-]+\.pdf',sample),'Nome PDF/A inválido.')
    b=pdfa(d,e/sample,e/(sample+'.verapdf.xml'))
    log=(e/'smoke.log').read_bytes();r=smoke(log.decode('utf-16' if log.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig'))
    preserved=preservation(jsonfile(e/'bancos-inicio.json'),jsonfile(e/'bancos-fim.json'))
    pkg=payload(a.pacote,a.sha256); m=matrix(root/'docs/validacao/F9-05_Matriz_Requisitos.json');npm=npm_inventory(root)
    require(len(npm)==113 and all(x['status'] in ('MATCH','OPTIONAL_ABSENT') and x['declaredLicense'] for x in npm),'Inventário npm divergente.')
    timings=d['benchmark']['summary']; results=dict(stage='F9-06',revision='1.22',completed=True,quick=False,releaseDecision='BLOCKED',publicReleaseAuthorized=False,checkpointPrepared=False,benchmarkSha256=digest(reports[0]),smokeSha256=digest(e/'smoke.log'),matrix=m,npmEntries=len(npm),audit=d['audit'],pdfa=b,package=pkg,banks=preserved,integrated=r,timings=timings,aiTiming=d['benchmark']['phase8']['timing'],buildSha256=d['buildSha256'],lockSha256=d['lockSha256'],riskReview='PENDING_OWNER_REVIEW',aboveTarget=[k for k,v in timings['targets'].items() if v['status']=='ABOVE_TARGET'])
    with out.open('x',encoding='utf-8') as f:json.dump(results,f,indent=2,ensure_ascii=False,allow_nan=False)
    print('F9-06_RELATORIO: COMPLETED | PUBLIC_RELEASE: BLOCKED')
    print('Auditoria npm:',d['audit']['counts'],'| Bancos:',preserved,'| PDF/A:',b['status'])
    print('Metas acima do limite:',results['aboveTarget'])
if __name__=='__main__':
    try:main()
    except Exception as e:print('INTERROMPIDO:',e);sys.exit(1)
