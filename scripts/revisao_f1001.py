"""Verificação de cobertura F10-01; não promove requisitos nem libera distribuição."""
import collections, hashlib, json, argparse
from pathlib import Path

BASELINE = '74d9868dea25388adc2d52200862153cc8f01142'
MATRIX = 'docs/validacao/F9-05_Matriz_Requisitos.json'
BACKLOG = 'docs/validacao/F10-01_Backlog_Requisitos.json'
SOURCE_HASH = 'c8ceeae181ae8b3226786ed1401f402d5ee3bde06096324998a805e11234dc8a'
COUNTS = {'ATENDIDO_NO_ESCOPO':26,'PARCIAL':41,'PENDENTE':5}
STAGES = {'F10-02':30,'F10-03':3,'F10-04':11,'F10-05':2,'F10-06':26}
def need(condition, message):
    if not condition: raise ValueError(message)
def normalize(data):
    return data.replace(b'\r\n',b'\n')
def sha(data):
    return hashlib.sha256(normalize(data)).hexdigest()
def review(matrix, backlog):
    need(sha(matrix)==SOURCE_HASH,'Matriz F9-05 divergente.')
    a,b=json.loads(matrix),json.loads(backlog)
    need(b['stage']=='F10-01' and b['baseline']==BASELINE and b['sourceSha256']==SOURCE_HASH and b['releaseDecision']=='BLOCKED','Baseline/gate divergente.')
    orig=a['requisitos']; rows=b['requisitos']
    need(len(orig)==len(rows)==72 and len({x['id'] for x in rows})==72,'IDs ausentes/duplicados.')
    need(collections.Counter(x['estado'] for x in rows)==COUNTS,'Estados divergentes.')
    for old,new in zip(orig,rows):
        need(all(new.get(k)==v for k,v in old.items()),'Requisito original alterado: '+old['id'])
        done=old['estado']=='ATENDIDO_NO_ESCOPO'
        expected='REGRESSAO' if done else ('BLOQUEANTE' if old['prioridade'] in ('M','RNF') else 'DECISAO_DE_ESCOPO')
        need(new['classe']==expected and new['situacao_f10']==('REGRESSAO_PLANEJADA' if done else 'AGUARDA_EVIDENCIA'),'Promoção indevida: '+old['id'])
        need(isinstance(new['acao_f10'],str) and len(new['acao_f10'].strip())>=20,'Ação ausente.')
        need(new['etapa_f10']=='F10-06' if done else new['etapa_f10'] in ('F10-02','F10-03','F10-04','F10-05'),'Etapa inválida.')
    stages=dict(collections.Counter(x['etapa_f10'] for x in rows))
    classes=dict(collections.Counter(x['classe'] for x in rows))
    need(stages==STAGES and classes=={'REGRESSAO':26,'BLOQUEANTE':22,'DECISAO_DE_ESCOPO':24},'Distribuição de tarefas incorreta.')
    return {'stage':'F10-01','baseline':BASELINE,'revision':'1.24','requirements':72,'states':COUNTS,'classes':classes,'stages':stages,'newRequirementsApproved':0,'releaseDecision':'BLOCKED','publicReleaseAuthorized':False,'approved':True}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--projeto',type=Path,required=True);a=p.parse_args()
    print(json.dumps(review((a.projeto/MATRIX).read_bytes(),(a.projeto/BACKLOG).read_bytes()),indent=2,ensure_ascii=True))
if __name__=='__main__':main()
