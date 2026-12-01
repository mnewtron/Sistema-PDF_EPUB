; Generated private candidate. No online downloads, no forced default association.
#ifndef Payload
#error "Payload required"
#endif
#ifndef OutDir
#error "OutDir required"
#endif
#ifndef BuildId
#error "BuildId required"
#endif
[Setup]
AppId={{A4E8A9B2-0180-4BB1-864A-9701D449C70A}
AppName=MarcialReader - Candidato privado
AppVersion=1.0.0-rc.1
AppPublisher=MarcialReader - Projeto local
VersionInfoVersion=1.0.0.0
VersionInfoDescription=MarcialReader 1.0.0 RC1 - candidato privado
DefaultDirName={autopf}\MarcialReader-F10-Candidato
DisableDirPage=yes
UsePreviousAppDir=no
DefaultGroupName=MarcialReader Candidato
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
MinVersion=10.0
OutputDir={#OutDir}
OutputBaseFilename=MarcialReader_Setup_1.0.0_RC1_x64
SetupIconFile={#Payload}\resources\app\resources\branding\marcialreader.ico
UninstallDisplayIcon={app}\MarcialReader.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
ChangesAssociations=yes
SetupLogging=yes
[Languages]
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"
[Tasks]
Name: "desktopicon"; Description: "Criar atalho na área de trabalho"; Flags: unchecked
[Files]
Source: "{#Payload}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\MarcialReader Candidato"; Filename: "{app}\MarcialReader.exe"
Name: "{group}\Desinstalar MarcialReader Candidato"; Filename: "{uninstallexe}"
Name: "{autodesktop}\MarcialReader Candidato"; Filename: "{app}\MarcialReader.exe"; Tasks: desktopicon
[Registry]
Root: HKA; Subkey: "Software\Classes\{code:ProgId}"; ValueType: string; ValueData: "Documento PDF - MarcialReader Candidato"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\{code:ProgId}\DefaultIcon"; ValueType: string; ValueData: """{app}\MarcialReader.exe"",0"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\{code:ProgId}\shell\open\command"; ValueType: string; ValueData: """{app}\MarcialReader.exe"" --mr-open-pdf ""%1"""; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.pdf\OpenWithProgids"; ValueName: "{code:ProgId}"; ValueType: string; ValueData: ""; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\MarcialReader\F10\Capabilities"; ValueName: "ApplicationName"; ValueType: string; ValueData: "{code:RegistrationName}"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\MarcialReader\F10\Capabilities"; ValueName: "ApplicationDescription"; ValueType: string; ValueData: "Leitor local PDF e EPUB - candidato privado"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\MarcialReader\F10\Capabilities"; ValueName: "ApplicationIcon"; ValueType: string; ValueData: """{app}\MarcialReader.exe"",0"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\MarcialReader\F10\Capabilities\FileAssociations"; ValueName: ".pdf"; ValueType: string; ValueData: "{code:ProgId}"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\RegisteredApplications"; ValueName: "{code:RegistrationName}"; ValueType: string; ValueData: "Software\MarcialReader\F10\Capabilities"; Flags: uninsdeletevalue
[Code]
function ProgId(Param: String): String;
begin
  if IsAdminInstallMode then Result := 'MarcialReader.F10.PDF.Machine'
  else Result := 'MarcialReader.F10.PDF.User';
end;
function RegistrationName(Param: String): String;
begin
  if IsAdminInstallMode then Result := 'MarcialReader Candidato (todos)'
  else Result := 'MarcialReader Candidato (usuario)';
end;
function GetFileAttributesW(lpFileName: String): LongWord;
  external 'GetFileAttributesW@kernel32.dll stdcall';
function SafePath(Root: String): Boolean;
var
  Attr: LongWord;
  Parent: String;
begin
  Result := False;
  Attr := GetFileAttributesW(Root);
  if (Attr <> $FFFFFFFF) and ((Attr and $400) <> 0) then exit;
  Parent := ExtractFileDir(Root);
  if (Parent <> '') and (CompareText(Parent, Root) <> 0) then
    Result := SafePath(Parent)
  else Result := True;
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Found: TFindRec;
  Root: String;
  NonEmpty: Boolean;
begin
  Result := '';
  Root := ExpandConstant('{app}');
  { Reject command-line /DIR overrides, including locations containing personal data. }
  if CompareText(Root, ExpandConstant('{autopf}\MarcialReader-F10-Candidato')) <> 0 then begin
    Result := 'Destino fora do escopo do candidato.';
    exit;
  end;
  if not SafePath(Root) then begin
    Result := 'Destino redirecionado recusado.';
    exit;
  end;
  NonEmpty := False;
  if FindFirst(AddBackslash(Root) + '*', Found) then begin
    try
      repeat
        if (Found.Name <> '.') and (Found.Name <> '..') then NonEmpty := True;
      until not FindNext(Found);
    finally
      FindClose(Found);
    end;
  end;
  if NonEmpty then
    Result := 'Destino não vazio. Desinstale o candidato anterior antes de continuar; seus dados serão preservados.';
end;
