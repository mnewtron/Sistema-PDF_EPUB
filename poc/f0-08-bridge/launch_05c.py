"""Executa a prova de integração utilizando somente os componentes já aprovados."""
import argparse
from datetime import datetime,timezone
import json
from pathlib import Path
import subprocess
import sys

HERE=Path(__file__).resolve().parent
QUALITY=HERE.parent/"f0-07-quality"
CANDIDATE="sec003c_20261127_125947_641968"
RETEST="sec003c_reteste_20261127_131111_506338.json"
CHECKS={"renderer_isolado","rede_bloqueada","rejeita_campo_path","rejeita_protocolo","abrir_texto","abrir_imagem","substituir_texto","formatar","inserir","substituir","mover","excluir","salvar_exclusivo","cancelar_e_retomar","sem_resultado_apos_abrir","outro_renderer_negado","interface_previa_navegacao_tema"}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--testar",action="store_true",help="Testes Electron/IPC automatizados")
    args=parser.parse_args()
    if sys.platform!="win32":
        print("Launcher destinado ao computador Windows do projeto.")
        return 1
    sys.path.insert(0,str(QUALITY))
    import sec003b_validacao as b
    import sec003c_validacao as c
    try:
        d=json.loads((QUALITY/"saida"/RETEST).read_text(encoding="utf-8-sig"))
        if d.get("aprovado") is not True or d.get("candidato")!=CANDIDATE or d.get("runtime_pdfium",{}).get("dll_sha256")!=b.DLL_SHA:
            raise ValueError("Reteste SEC-003C aprovado não localizado.")
        candidate=(QUALITY/"saida"/CANDIDATE).resolve()
        engine=candidate/"editor"
        python=candidate/".venv/Scripts/python.exe"
        electron=HERE.parent/"f0-05-pdf/node_modules/electron/dist/electron.exe"
        for p in (python,electron):
            if not p.is_file():raise ValueError("Executável aprovado não localizado.")
        expected={**c.EXPECTED_SOURCE,"image_editor.py":c.EXPECTED_PATCH}
        if b.capture(engine)!=expected:
            raise ValueError("Código/fixtures da candidata não conferem.")
        native=c.native_info(python,engine)
        if native!=d["runtime_pdfium"]:
            raise ValueError("Versão do motor candidato diverge.")
        version=(electron.parent/"version").read_text(encoding="utf-8").strip()
        if version!="45.5.0":raise ValueError("Versão Electron diverge da baseline.")
        command=[str(electron),str(HERE/"main.cjs"),"--mr-python="+str(python),"--mr-engine="+str(engine)]
        if args.testar:
            out=HERE/"saida";out.mkdir(exist_ok=True)
            report=out/("poc05c_"+datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_%f")+".json")
            command.append("--mr-report="+str(report))
            result=subprocess.run(command,cwd=HERE,timeout=240)
            if not report.is_file():raise ValueError("Relatório não gerado.")
            r=json.loads(report.read_text(encoding="utf-8"))
            checks=r.get("checks",[])
            preserved=b.capture(engine)==expected
            r["runtime_verificado"]=native
            r["candidato_preservado"]=preserved
            good=(preserved and result.returncode==0 and r.get("electron")=="45.5.0" and r.get("approved") is True and len(checks)==len(CHECKS)
                  and {v.get("id") for v in checks}==CHECKS and all(v.get("status")=="PASS" for v in checks))
            r["approved"]=good
            report.write_text(json.dumps(r,ensure_ascii=False,indent=2),encoding="utf-8")
            print("POC-05C:", "APROVADA AUTOMATICAMENTE" if good else "PENDENTE")
            print("RELATÓRIO:",report)
            return 0 if good else 1
        return subprocess.run(command,cwd=HERE).returncode
    except (OSError,ValueError,KeyError,RuntimeError,subprocess.SubprocessError) as exc:
        print("PENDÊNCIA:",exc)
        return 1
if __name__=="__main__":sys.exit(main())
