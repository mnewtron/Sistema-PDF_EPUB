"""F7-01B: only the immutable synthetic fixture; no arbitrary file input."""
import base64
import hashlib
import io
import json
import re
import sys
from importlib.metadata import version
from pathlib import Path

PINS = {"pypdf": "6.21.4", "cryptography": "50.0.0", "cffi": "2.1.1", "pycparser": "3.0"}
FIXTURE = Path(__file__).resolve().parents[3] / "resources" / "fixtures" / "estudo_busca.pdf"
SHA = "c408bf65f66ad6067d20214eff0961faf2295d3d05dbb653622e33dd2df3b12a"
FLAGS = {"print": 4 | 2048, "copy": 16, "modify": 8, "annotate": 32}

def validated(job):
    if type(job) is not dict or set(job) != {"userPassword", "userConfirmation", "ownerPassword", "ownerConfirmation", "permissions"}:
        raise ValueError()
    u, o = job["userPassword"], job["ownerPassword"]
    if not all(type(s) is str and re.fullmatch(r"[!-~ ]{12,64}", s) for s in (u, o)) or u == o or u != job["userConfirmation"] or o != job["ownerConfirmation"]:
        raise ValueError()
    p = job["permissions"]
    if type(p) is not dict or set(p) != set(FLAGS) or any(type(v) is not bool for v in p.values()):
        raise ValueError()
    return u, o, 0xfffff0c0 | 512 | sum(bit for k, bit in FLAGS.items() if p[k])

def protect(job):
    from pypdf import PdfReader, PdfWriter
    from pypdf import PasswordType
    u, o, mask = validated(job)
    if any(version(k) != v for k, v in PINS.items()):
        raise ValueError()
    source = FIXTURE.read_bytes()
    if hashlib.sha256(source).hexdigest() != SHA:
        raise ValueError()
    original = PdfReader(io.BytesIO(source), strict=True)
    if original.is_encrypted or len(original.pages) != 2:
        raise ValueError()
    writer = PdfWriter(clone_from=original)
    writer.pdf_header = "%PDF-2.0"
    writer.encrypt(u, o, permissions_flag=mask, algorithm="AES-256")
    output = io.BytesIO()
    writer.write(output)
    data = output.getvalue()
    for passwd, status in ((u, PasswordType.USER_PASSWORD), (o, PasswordType.OWNER_PASSWORD)):
        r = PdfReader(io.BytesIO(data), strict=True)
        e = r.trailer["/Encrypt"]
        if not r.is_encrypted or e["/R"] != 6 or e["/V"] != 5 or e["/Length"] != 256 or e["/CF"]["/StdCF"]["/CFM"] != "/AESV3" or (e["/P"] & 0xffffffff) != mask:
            raise ValueError()
        if r.decrypt(passwd) != status or not r.are_permissions_valid or len(r.pages) != len(original.pages):
            raise ValueError()
        if any(a.extract_text() != b.extract_text() for a, b in zip(r.pages, original.pages)):
            raise ValueError()
    r = PdfReader(io.BytesIO(data))
    if r.decrypt("") != PasswordType.NOT_DECRYPTED:
        raise ValueError()
    if hashlib.sha256(FIXTURE.read_bytes()).hexdigest() != SHA or len(data) > 512 * 1024:
        raise ValueError()
    return data

if __name__ == "__main__":
    try:
        raw = sys.stdin.buffer.read(4097)
        if len(raw) > 4096:
            raise ValueError()
        result = protect(json.loads(raw))
        print(json.dumps({"pdf": base64.b64encode(result).decode("ascii")}))
    except Exception:
        # Do not include credentials, tracebacks or input in the IPC response.
        print('{"error":"Falha na proteção ou verificação da amostra."}')
        sys.exit(1)
