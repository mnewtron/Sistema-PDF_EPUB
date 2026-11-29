"""Restricted CMS verifier for the exact laboratory corpus, not a general PDF validator."""
import hashlib
import hmac
import io
import json
import sys
from datetime import datetime,timezone
from importlib.metadata import version
from pathlib import Path
from pypdf import PdfReader
from cryptography import x509
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding,rsa
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.x509.oid import ExtensionOID

PINS={"pypdf":"6.21.4","cryptography":"50.0.0","cffi":"2.1.1","pycparser":"3.0"}
DIR=Path(__file__).resolve().parents[3]/"resources/fixtures/security/validation"
HASHES=json.loads(Path(__file__).with_name("validation-inventory.json").read_text(encoding="utf-8"))
SAMPLES=("visual","self","tampered","expired","issued","revoked")
REF=datetime(2026,11,29,15,tzinfo=timezone.utc)
SHA256=bytes.fromhex("608648016503040201")
RSA=bytes.fromhex("2a864886f70d010101")
DATA=bytes.fromhex("2a864886f70d010701")
SIGNED=bytes.fromhex("2a864886f70d010702")
CT=bytes.fromhex("2a864886f70d010903")
MD=bytes.fromhex("2a864886f70d010904")
ST=bytes.fromhex("2a864886f70d010905")
SMIME=bytes.fromhex("2a864886f70d01090f")

def require(condition):
    if not condition:raise ValueError("estrutura fora do laboratório")

def read(name):
    require(name in HASHES)
    p=DIR/name
    require(not p.is_symlink() and p.is_file() and p.stat().st_size<=65536)
    data=p.read_bytes();require(hashlib.sha256(data).hexdigest()==HASHES[name])
    return data

# Bounded, definite-length DER TLV reader, only for fixed, hashed CMS fixtures.
# No general ASN.1 support, no parsing of untrusted external input.
def tlv(b,pos=0):
    start=pos;require(pos+2<=len(b));tag=b[pos];v=b[pos+1];pos+=2
    require(tag&31!=31)
    if v&128:
        n=v&127;require(1<=n<=3 and pos+n<=len(b) and b[pos]!=0)
        v=int.from_bytes(b[pos:pos+n],"big");pos+=n;require(v>=128)
    end=pos+v;require(end<=len(b))
    return (tag,b[pos:end],b[start:end]),end

def items(b):
    out=[];p=0
    while p<len(b):
        require(len(out)<32);x,p=tlv(b,p);out.append(x)
    return out

def children(node,tags):
    x=items(node[1]);require([n[0] for n in x]==tags);return x

def algorithm(node,oid):
    require(node[0]==0x30);v=items(node[1]);require(len(v) in (1,2) and v[0][:2]==(6,oid) and (len(v)==1 or v[1][:2]==(5,b"")))

def cms_check(raw,covered):
    outer,end=tlv(raw);require(outer[0]==0x30 and not any(raw[end:]))
    cms=raw[:end]
    ci,wrapper=children(outer,[6,0xa0]);require(ci[1]==SIGNED)
    sd,=children(wrapper,[0x30])
    ver,algs,content,certset,signers=children(sd,[2,0x31,0x30,0xa0,0x31])
    require(ver[1]==b"\x01");alg,=children(algs,[0x30]);algorithm(alg,SHA256)
    ct,=children(content,[6]);require(ct[1]==DATA)
    cert_node,=children(certset,[0x30])
    certs=pkcs7.load_der_pkcs7_certificates(cms);require(len(certs)==1)
    cert=certs[0];require(cert.public_bytes(serialization.Encoding.DER)==cert_node[2])
    si,=children(signers,[0x30])
    v,sid,digest,attrs,sigalg,sig=children(si,[2,0x30,0x30,0xa0,0x30,4])
    require(v[1]==b"\x01");issuer,serial=children(sid,[0x30,2])
    require(issuer[2]==cert.issuer.public_bytes() and int.from_bytes(serial[1],"big")==cert.serial_number)
    algorithm(digest,SHA256);algorithm(sigalg,RSA)
    values={};nodes=items(attrs[1]);require([n[2] for n in nodes]==sorted(n[2] for n in nodes))
    for node in nodes:
        require(node[0]==0x30);oid,val=children(node,[6,0x31]);require(oid[1] not in values)
        a=items(val[1]);require(len(a)==1);values[oid[1]]=a[0]
    require(set(values)=={CT,MD,ST,SMIME} and values[CT][:2]==(6,DATA) and values[MD][0]==4 and len(values[MD][1])==32 and values[ST][0] in (0x17,0x18))
    key=cert.public_key();require(isinstance(key,rsa.RSAPublicKey) and key.key_size==2048)
    try:key.verify(sig[1],b"\x31"+attrs[2][1:],padding.PKCS1v15(),hashes.SHA256());signature_ok=True
    except InvalidSignature:signature_ok=False
    digest_ok=hmac.compare_digest(values[MD][1],hashlib.sha256(covered).digest())
    return cert,signature_ok,digest_ok

def validity(cert):
    return "expired" if REF>cert.not_valid_after_utc else "not-yet-valid" if REF<cert.not_valid_before_utc else "within-reference"

def inspect(sample):
    require(type(sample) is str and sample in SAMPLES)
    data=read(sample+".pdf")
    r=PdfReader(io.BytesIO(data),strict=True)
    require(not r.is_encrypted and len(r.pages)==2)
    fields=r.get_fields() or {}
    base={"sample":sample,"reference":REF.isoformat(),"sourceSha256":hashlib.sha256(data).hexdigest(),"integrity":"absent","coverage":"none","certificate":"none","issuer":"none","fingerprint":"none","validFrom":"none","validUntil":"none","validity":"not-applicable","trust":"not-applicable","revocation":"not-applicable","timestamp":"absent","pades":"not-applicable","icp":"not-applicable","overall":"no-signature"}
    if not fields:
        require(sample=="visual" and b"/ByteRange" not in data)
        return base
    require(set(fields)=={"MarcialReader_LAB"})
    sig=fields["MarcialReader_LAB"]["/V"].get_object()
    require(sig["/Type"]=="/Sig" and sig["/SubFilter"]=="/adbe.pkcs7.detached")
    a,b,c,d=map(int,sig["/ByteRange"]);require(a==0 and 0<b<c<len(data) and c+d==len(data) and data[b:b+1]==b"<" and data[c-1:c]==b">")
    raw=bytes.fromhex(data[b+1:c-1].decode("ascii"));require(raw==bytes(sig["/Contents"]))
    cert,sig_ok,digest_ok=cms_check(raw,data[:b]+data[c:])
    require(cert.extensions.get_extension_for_oid(ExtensionOID.KEY_USAGE).value.digital_signature and not cert.extensions.get_extension_for_oid(ExtensionOID.BASIC_CONSTRAINTS).value.ca)
    trust="unknown-issuer";revocation="unknown-offline"
    if cert.issuer==cert.subject:
        cert.verify_directly_issued_by(cert)
    else:
        root=x509.load_der_x509_certificate(read("root.cer"))
        root.verify_directly_issued_by(root);cert.verify_directly_issued_by(root)
        require(root.extensions.get_extension_for_oid(ExtensionOID.BASIC_CONSTRAINTS).value.ca and root.extensions.get_extension_for_oid(ExtensionOID.KEY_USAGE).value.key_cert_sign and root.extensions.get_extension_for_oid(ExtensionOID.KEY_USAGE).value.crl_sign and validity(root)=="within-reference")
        trust="lab-root-only"
        crl=x509.load_der_x509_crl(read("lab.crl"))
        require(crl.issuer==root.subject and crl.is_signature_valid(root.public_key()) and crl.last_update_utc<=REF<=crl.next_update_utc)
        entry=crl.get_revoked_certificate_by_serial_number(cert.serial_number)
        revocation="revoked-lab" if entry is not None and entry.revocation_date_utc<=REF else "not-listed-lab"
    val=validity(cert)
    integrity="valid" if sig_ok and digest_ok else "invalid"
    overall="invalid-integrity" if integrity=="invalid" else "expired-reference" if val=="expired" else "revoked-reference" if revocation=="revoked-lab" else "inconclusive"
    base.update(integrity=integrity,coverage="full",certificate=cert.subject.rfc4514_string(),issuer=cert.issuer.rfc4514_string(),fingerprint=cert.fingerprint(hashes.SHA256()).hex(),validFrom=cert.not_valid_before_utc.isoformat(),validUntil=cert.not_valid_after_utc.isoformat(),validity=val,trust=trust,revocation=revocation,pades="not-demonstrated",icp="not-icp-brasil",overall=overall)
    require(read(sample+".pdf")==data)
    return base

if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(4097);require(len(raw)<=4096)
        job=json.loads(raw);require(type(job) is dict and set(job)=={"sample"} and all(version(k)==v for k,v in PINS.items()))
        print(json.dumps(inspect(job["sample"]),ensure_ascii=True))
    except Exception:
        print('{"error":"Verificacao inconclusiva: corpus, runtime ou estrutura divergente."}')
        sys.exit(1)
