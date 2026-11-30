"""Apply the approved multi-resolution icon to the copied PE, using Win32 resources.
No execution of the PE, no changes to the source Electron, no dependencies.
"""
import ctypes as C
import struct
import sys
from pathlib import Path

def parse_ico(raw):
    if len(raw)<6:raise ValueError('ICO incompleto.')
    reserved,kind,count=struct.unpack_from('<HHH',raw)
    if reserved or kind!=1 or not 1<=count<=16 or len(raw)<6+16*count:raise ValueError('Diretorio ICO invalido.')
    images=[]; ranges=[]; sizes=set()
    for i in range(count):
        w,h,colors,zero,planes,bits,length,offset=struct.unpack_from('<BBBBHHII',raw,6+16*i)
        size=w or 256
        if h!=w or zero or size in sizes or not length or offset<6+16*count or offset+length>len(raw):raise ValueError('Entrada ICO invalida.')
        if any(offset<end and start<offset+length for start,end in ranges):raise ValueError('ICO sobreposto.')
        ranges.append((offset,offset+length));sizes.add(size)
        blob=raw[offset:offset+length]
        if not blob.startswith(b'\x89PNG\r\n\x1a\n') or len(blob)<33 or blob[12:16]!=b'IHDR' or struct.unpack_from('>II',blob,16)!=(size,size):raise ValueError('Imagem ICO invalida.')
        images.append((struct.pack('<BBBBHHI',w,h,colors,zero,planes,bits,length),blob))
    if not {16,32,48,256}<=sizes:raise ValueError('Resolucao obrigatoria ausente.')
    return images

def group_data(images,ids):
    if len(images)!=len(ids) or len(set(ids))!=len(ids) or any(not 1<=i<=65535 for i in ids):raise ValueError('IDs ICO invalidos.')
    return struct.pack('<HHH',0,1,len(images))+b''.join(head+struct.pack('<H',i) for (head,_),i in zip(images,ids))

def free_ids(used,count):
    ids=[i for i in range(30000,65536) if i not in used][:count]
    if len(ids)!=count:raise ValueError('IDs ICO insuficientes.')
    return ids

def apply_icon(executable,ico):
    if sys.platform!='win32':raise RuntimeError('Recursos PE exigem Windows.')
    p=Path(executable)
    if p.name!='MarcialReader.exe' or p.is_symlink() or not p.is_file():raise RuntimeError('Somente copia do executavel MarcialReader.')
    images=parse_ico(Path(ico).read_bytes())
    k=C.WinDLL('kernel32',use_last_error=True)
    V=C.c_void_p;W=C.c_wchar_p;I=C.c_int;D=C.c_uint32;S=C.c_uint16;L=C.c_ssize_t
    N=C.WINFUNCTYPE(I,V,V,V,L);G=C.WINFUNCTYPE(I,V,V,V,S,L)
    def api(name,restype,*args):
        f=getattr(k,name);f.restype=restype;f.argtypes=args;return f
    load=api('LoadLibraryExW',V,W,V,D);free=api('FreeLibrary',I,V)
    names=api('EnumResourceNamesW',I,V,V,N,L);langs=api('EnumResourceLanguagesW',I,V,V,V,G,L)
    begin=api('BeginUpdateResourceW',V,W,I);update=api('UpdateResourceW',I,V,V,V,S,V,D);end=api('EndUpdateResourceW',I,V,I)
    find=api('FindResourceExW',V,V,V,V,S);length=api('SizeofResource',D,V,V);get=api('LoadResource',V,V,V);lock=api('LockResource',V,V)
    def checked(result):
        if not result:raise C.WinError(C.get_last_error())
        return result
    def key(v):return int(v or 0) if (v or 0)<=65535 else C.wstring_at(v)
    def arg(v):return v if isinstance(v,int) else C.cast(C.c_wchar_p(v),V)
    def enumerate_names(h,typ):
        result=[]
        @N
        def cb(_h,_t,n,_l):result.append(key(n));return 1
        checked(names(h,typ,cb,0))
        return result
    def enumerate_langs(h,typ,n):
        result=[]
        @G
        def cb(_h,_t,_n,lang,_l):result.append(lang);return 1
        checked(langs(h,typ,arg(n),cb,0))
        return result
    def read(h,typ,n,lang):
        r=checked(find(h,typ,arg(n),lang));size=checked(length(h,r));return C.string_at(checked(lock(checked(get(h,r)))),size)
    h=checked(load(str(p),None,2|32))
    try:
        groups=[(n,lang) for n in enumerate_names(h,14) for lang in enumerate_langs(h,14,n)]
        used={i for i in enumerate_names(h,3) if isinstance(i,int)}
        if not groups:raise RuntimeError('Grupo original de icones ausente.')
        ids=free_ids(used,len(images));group=group_data(images,ids)
    finally:checked(free(h))
    handle=checked(begin(str(p),0))
    try:
        def put(typ,name,lang,data):
            buf=C.create_string_buffer(data);checked(update(handle,typ,arg(name),lang,C.cast(buf,V),len(data)))
        for lang in sorted({lang for _,lang in groups}):
            for i,(_,blob) in zip(ids,images):put(3,i,lang,blob)
        for name,lang in groups:put(14,name,lang,group)
    except BaseException:
        end(handle,1);raise
    checked(end(handle,0))
    h=checked(load(str(p),None,2|32))
    try:
        for name,lang in groups:
            if read(h,14,name,lang)!=group:raise RuntimeError('Grupo PE divergente.')
            for i,(_,blob) in zip(ids,images):
                if read(h,3,i,lang)!=blob:raise RuntimeError('Imagem PE divergente.')
    finally:checked(free(h))
    return {'groups':len(groups),'images':len(images),'verified':True}
