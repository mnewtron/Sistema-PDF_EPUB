"""SEC-003C.1: reutiliza o ambiente privado existente; nenhuma instalação."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
import sys

import sec003b_validacao as b
import sec003c_validacao as c

DEFAULT_REPORT = "sec003c_20261127_125947_641968.json"
NAME = re.compile(r"sec003c_\d{8}_\d{6}_\d{6}")

def prior_candidate(out, filename):
    if Path(filename).name != filename or not NAME.fullmatch(Path(filename).stem):
        raise ValueError("Informe somente o nome do relatório SEC-003C.")
    path = out / filename
    if path.suffix != ".json" or not path.resolve().is_relative_to(out.resolve()):
        raise ValueError("Relatório fora de saida.")
    prior = json.loads(path.read_text(encoding="utf-8-sig"))
    name = prior.get("candidato")
    if (prior.get("versao") != "SEC-003C-1" or name != path.stem
        or prior.get("runtime_zip_sha256") != c.RUNTIME_SHA
        or prior.get("candidato_preservado") is not True
        or prior.get("originais_preservados") is not True
        or prior.get("runtime_original_preservado") is not True
        or prior.get("testes",{}).get("aprovado") is not True):
        raise ValueError("Relatório anterior não identifica uma candidata íntegra de SEC-003C.")
    dest = (out / name).resolve()
    if not dest.is_relative_to(out.resolve()) or not dest.is_dir():
        raise ValueError("Pasta candidata existente não localizada.")
    return prior, dest

def verify_baseline(prior):
    orig = c.verify_sources(b.EDITOR)
    if orig != prior["originais_sha256"]:
        raise ValueError("Arquivos originais divergem do relatório anterior.")
    old = c.original_info(Path(sys.executable))
    if old != prior["original_depois"]:
        raise ValueError("Ambiente original diverge do relatório anterior.")
    return orig, old

def validate(out, filename):
    prior, dest = prior_candidate(out, filename)
    report = {"versao":"SEC-003C-2","relatorio_anterior":filename,"candidato":dest.name,
              "aprovado":False,"reutilizou_ambiente":True,"instalou_dependencias":False}
    stamp=datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_%f")
    report_path=out/("sec003c_reteste_"+stamp+".json")
    before=None
    try:
        before,old=verify_baseline(prior)
        candidate=dest/"editor"
        if not candidate.resolve().is_relative_to(dest):
            raise ValueError("Pasta de edição fora da candidata.")
        expected={**c.EXPECTED_SOURCE,"image_editor.py":c.EXPECTED_PATCH}
        initial=b.capture(candidate)
        if initial != expected or initial != prior["candidato_sha256"]:
            raise ValueError("Código da candidata não coincide com versão aprovada.")
        runtime=dest/"python"
        vpython=dest/".venv/Scripts/python.exe"
        if not vpython.is_file() or not vpython.resolve().is_relative_to(dest):
            raise ValueError("Python candidato não localizado.")
        print("Conferindo runtime privado e motor PDFium...")
        info=c.runtime_info(vpython,candidate,True)
        c.verify_runtime(info,runtime)
        native=c.native_info(vpython,candidate)
        if native!=prior["runtime_pdfium"]:
            raise ValueError("Motor candidato diverge do relatório anterior.")
        report["runtime_venv"]=info
        report["runtime_pdfium"]=native
        print("Reexecutando 41 testes de qualidade com o Python candidato...")
        code,output=b.child([vpython,"-m","unittest","discover","-s",str(b.HERE/"tests"),"-v"],b.HERE,120)
        count=re.search(r"(?m)^Ran (\d+) tests? in ",output)
        n=int(count.group(1)) if count else 0
        report["testes_qualidade"]={"codigo":code,"testes":n,"log":output[-24000:]}
        print("Reexecutando 45 testes de edição PDF...")
        code,output=b.child([vpython,"-m","unittest","discover","-s","tests","-v"],candidate,120)
        report["testes_edicao"]=b.check_result(code,output)
        report["log_edicao"]=output[-24000:]
        report["candidato_preservado"]=b.capture(candidate)==initial
        report["aprovado"]=(report["testes_qualidade"]["codigo"]==0 and n==41
            and report["testes_edicao"]["aprovado"] and report["candidato_preservado"])
    except (OSError,ValueError,RuntimeError,KeyError,TypeError,subprocess.SubprocessError) as exc:
        report["erro"]=str(exc)
        print("PENDÊNCIA:",exc)
    finally:
        if before is not None:
            try:
                report["originais_preservados"]=b.capture(b.EDITOR)==before
                report["runtime_original_preservado"]=c.original_info(Path(sys.executable))==old
            except (OSError,ValueError,RuntimeError,subprocess.SubprocessError):
                report["originais_preservados"]=False
                report["runtime_original_preservado"]=False
            report["aprovado"]=(report["aprovado"] and report["originais_preservados"]
                                and report["runtime_original_preservado"])
        report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        print("RELATÓRIO:",report_path)
    print("SEC-003C.1:", "APROVADA" if report["aprovado"] else "PENDENTE")
    return 0 if report["aprovado"] else 1

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--relatorio",default=DEFAULT_REPORT)
    args=parser.parse_args()
    if sys.platform!="win32":
        print("Reteste destinado ao Windows x64.")
        return 1
    try:
        return validate(b.HERE/"saida",args.relatorio)
    except (OSError,ValueError,KeyError,TypeError) as exc:
        print("PENDÊNCIA:",exc)
        return 1

if __name__=="__main__":
    sys.exit(main())
