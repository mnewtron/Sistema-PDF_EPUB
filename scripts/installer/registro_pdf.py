"""Scoped PDF capability registration; no UserChoice or default-value changes to .pdf."""
from pathlib import Path

def registration(root, scope):
    suffix='Machine' if scope=='todos' else 'User'
    prog='MarcialReader.PDF.'+suffix
    name='MarcialReader PDF ('+('todos usuarios' if scope=='todos' else 'usuario atual')+')'
    cap='Software\\MarcialReader\\'+suffix+r'\Capabilities'
    exe=str(root/'MarcialReader.exe')
    # All commands are quoted; no shell or registry default-handler mutation.
    return [
      ('Software\\Classes\\'+prog,'','Documento PDF - MarcialReader'),
      ('Software\\Classes\\'+prog+r'\DefaultIcon','', '"'+exe+'",0'),
      ('Software\\Classes\\'+prog+r'\shell\open\command','', '"'+exe+'" --mr-open-pdf "%1"'),
      (cap,'ApplicationName',name),
      (cap,'ApplicationDescription','Leitor PDF local MarcialReader'),
      (cap,'ApplicationIcon','"'+exe+'",0'),
      (cap+r'\FileAssociations','.pdf',prog),
      (r'Software\RegisteredApplications',name,cap),
      (r'Software\Classes\.pdf\OpenWithProgids',prog,''),
    ]

def read_value(reg,hive,key,name):
    try:
        with reg.OpenKey(hive,key,0,reg.KEY_READ|reg.KEY_WOW64_64KEY) as k:return reg.QueryValueEx(k,name)
    except FileNotFoundError:return None

def check(reg,hive,rows,required=False):
    for key,name,value in rows:
        actual=read_value(reg,hive,key,name)
        if (required and actual is None) or (actual is not None and actual!=(value,reg.REG_SZ)):
            raise RuntimeError('Registro PDF inesperado ou divergente: '+key)

def register(reg,hive,rows):
    check(reg,hive,rows)
    for key,name,value in rows:
        with reg.CreateKeyEx(hive,key,0,reg.KEY_SET_VALUE|reg.KEY_WOW64_64KEY) as k:reg.SetValueEx(k,name,0,reg.REG_SZ,value)
    check(reg,hive,rows,True)

def unregister(reg,hive,rows):
    check(reg,hive,rows)
    for key,name,value in reversed(rows):
        try:
            with reg.OpenKey(hive,key,0,reg.KEY_SET_VALUE|reg.KEY_WOW64_64KEY) as k:reg.DeleteValue(k,name)
        except FileNotFoundError:pass
    # Shared .pdf and RegisteredApplications keys are never deleted.
    owned=[key for key,_,_ in rows if key.startswith(r'Software\Classes\MarcialReader.PDF.') or key.startswith('Software\\MarcialReader\\')]
    candidates=set(owned)
    for key in owned:
        while '\\' in key:
            key=key.rsplit('\\',1)[0]
            if key.startswith(r'Software\Classes\MarcialReader.PDF.') or key.startswith('Software\\MarcialReader\\'):candidates.add(key)
            else:break
    for key in sorted(candidates,key=len,reverse=True):
        try:
            with reg.OpenKey(hive,key,0,reg.KEY_READ|reg.KEY_WOW64_64KEY) as k:
                subkeys,values,_=reg.QueryInfoKey(k)
            if not subkeys and not values:reg.DeleteKeyEx(hive,key,reg.KEY_WOW64_64KEY,0)
        except FileNotFoundError:pass

def notify():
    import ctypes
    ctypes.windll.shell32.SHChangeNotify(0x08000000,0,None,None)
