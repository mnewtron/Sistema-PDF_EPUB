"""F7-03A: fixed synthetic sample, ephemeral self-signed certificate, no identities."""
import base64
import hashlib
import io
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from importlib.metadata import version
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject as N, DictionaryObject as D, ArrayObject as A, NumberObject as I, TextStringObject as T, ByteStringObject as B, DecodedStreamObject
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.x509.oid import NameOID

PINS={"pypdf":"6.21.4","cryptography":"50.0.0","cffi":"2.1.1","pycparser":"3.0"}
FIXTURE=Path(__file__).resolve().parents[3]/"resources/fixtures/estudo_busca.pdf"
SHA="c408bf65f66ad6067d20214eff0961faf2295d3d05dbb653622e33dd2df3b12a"
LABELS={
 "visual":"ASSINATURA VISUAL FICTICIA - SEM VALIDADE CRIPTOGRAFICA",
 "digital":"ASSINATURA DIGITAL FICTICIA - CERTIFICADO AUTOSSINADO"
}
CN="MarcialReader LAB - FICTICIO - NAO CONFIAVEL"
RESERVE=8192
BR=b"/ByteRange [ 1111111111 2222222222 3333333333 4444444444 ]"
def validate(job):
    if type(job) is not dict or set(job)!={"mode","confirmed"} or type(job["mode"]) is not str or job["mode"] not in LABELS or job["confirmed"] is not True:
        raise ValueError()
    return job["mode"]

def source():
    if FIXTURE.is_symlink() or not FIXTURE.is_file() or FIXTURE.stat().st_size>65536:
        raise ValueError()
    data=FIXTURE.read_bytes()
    if hashlib.sha256(data).hexdigest()!=SHA:
        raise ValueError()
    return data

def stamp(page, mode):
    layer=PdfWriter()
    p=layer.add_blank_page(612,792)
    p[N("/Resources")]=D({N("/Font"):D({N("/FMR"):D({N("/Type"):N("/Font"),N("/Subtype"):N("/Type1"),N("/BaseFont"):N("/Helvetica"),N("/Encoding"):N("/WinAnsiEncoding")})})})
    stream=DecodedStreamObject()
    stream.set_data(b"q 0.2 0.3 0.4 RG 0.8 w 58 35 496 35 re S 0 g BT /FMR 10 Tf 72 49 Td ("+LABELS[mode].encode("ascii")+b") Tj ET Q\n")
    p[N("/Contents")]=layer._add_object(stream)
    page.merge_page(p)

def certificate():
    key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
    name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,CN)])
    now=datetime.now(timezone.utc)
    cert=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
        .serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(minutes=5))
        .not_valid_after(now+timedelta(days=1)).add_extension(x509.BasicConstraints(ca=False,path_length=None),critical=True)
        .add_extension(x509.KeyUsage(digital_signature=True,content_commitment=False,key_encipherment=False,data_encipherment=False,key_agreement=False,key_cert_sign=False,crl_sign=False,encipher_only=False,decipher_only=False),critical=True).sign(key,hashes.SHA256()))
    return key,cert

def digital(w):
    key,cert=certificate()
    sig=D({N("/Type"):N("/Sig"),N("/Filter"):N("/Adobe.PPKLite"),N("/SubFilter"):N("/adbe.pkcs7.detached"),N("/ByteRange"):A([I(1111111111),I(2222222222),I(3333333333),I(4444444444)]),N("/Contents"):B(b"\0"*RESERVE),N("/Name"):T(CN),N("/Reason"):T("Demonstracao sem identidade confiavel")})
    page=w.pages[0]
    field=D({N("/Type"):N("/Annot"),N("/Subtype"):N("/Widget"),N("/FT"):N("/Sig"),N("/T"):T("MarcialReader_LAB"),N("/F"):I(132),N("/Rect"):A([I(0),I(0),I(0),I(0)]),N("/P"):page.indirect_reference,N("/V"):w._add_object(sig)})
    ref=w._add_object(field); page[N("/Annots")]=A([ref])
    w.root_object[N("/AcroForm")]=D({N("/Fields"):A([ref]),N("/SigFlags"):I(3)})
    out=io.BytesIO();w.write(out);data=out.getvalue()
    placeholder=b"<"+b"00"*RESERVE+b">"
    if data.count(placeholder)!=1 or data.count(BR)!=1:raise ValueError("placeholder")
    start=data.index(placeholder);end=start+len(placeholder)
    vals=(0,start,end,len(data)-end)
    br=b"/ByteRange [ "+b" ".join(f"{v:010d}".encode() for v in vals)+b" ]"
    if len(br)!=len(BR):raise ValueError()
    data=data.replace(BR,br,1)
    covered=data[:start]+data[end:]
    cms=pkcs7.PKCS7SignatureBuilder().set_data(covered).add_signer(cert,key,hashes.SHA256()).sign(serialization.Encoding.DER,[pkcs7.PKCS7Options.DetachedSignature,pkcs7.PKCS7Options.Binary])
    if not 0<len(cms)<=RESERVE:raise ValueError()
    data=data[:start]+b"<"+cms.hex().encode().ljust(RESERVE*2,b"0")+b">"+data[end:]
    # Structural self-check, not trust/cryptographic verification of external PDFs.
    check=PdfReader(io.BytesIO(data),strict=True);v=check.get_fields()["MarcialReader_LAB"]["/V"].get_object()
    if list(v["/ByteRange"])!=list(vals) or bytes(v["/Contents"])!=cms.ljust(RESERVE,b"\0") or data[:start]+data[end:]!=covered:
        raise ValueError()
    certs=pkcs7.load_der_pkcs7_certificates(cms)
    if len(certs)!=1 or certs[0].fingerprint(hashes.SHA256())!=cert.fingerprint(hashes.SHA256()):raise ValueError()
    cert.verify_directly_issued_by(cert)
    return data

def process(job):
    mode=validate(job)
    if any(version(k)!=v for k,v in PINS.items()):raise ValueError()
    original=source();r=PdfReader(io.BytesIO(original),strict=True)
    if r.is_encrypted or len(r.pages)!=2 or r.get_fields():raise ValueError()
    w=PdfWriter(clone_from=r);stamp(w.pages[0],mode)
    if mode=="digital":
        w.pdf_header="%PDF-1.7"
        data=digital(w)
    else:
        out=io.BytesIO();w.write(out);data=out.getvalue()
    check=PdfReader(io.BytesIO(data),strict=True)
    if len(check.pages)!=2 or LABELS[mode] not in check.pages[0].extract_text() or check.pages[1].extract_text()!=r.pages[1].extract_text() or r.pages[0].extract_text().strip() not in check.pages[0].extract_text() or (mode=="visual" and check.get_fields()) or source()!=original or len(data)>65536:raise ValueError()
    return data

if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(4097)
        if len(raw)>4096:raise ValueError()
        print(json.dumps({"pdf":base64.b64encode(process(json.loads(raw))).decode("ascii")}))
    except Exception:
        print('{"error":"Falha na assinatura de demonstracao."}')
        sys.exit(1)
