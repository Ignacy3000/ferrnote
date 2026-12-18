; Instalator Ferrnote – instaluje bez uprawnień administratora do %LOCALAPPDATA%\Programs\Ferrnote
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"

!ifndef VERSION
  !define VERSION "1.0.0"
!endif
!define APPNAME "Ferrnote"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ferrnote"

Name "${APPNAME}"
OutFile "..\dist\Ferrnote-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\Ferrnote"
InstallDirRegKey HKCU "Software\Ferrnote" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "Ferrnote ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Ferrnote"
VIAddVersionKey "FileDescription" "Instalator Ferrnote"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Ferrnote"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Witaj w Ferrnote"
!define MUI_WELCOMEPAGE_TEXT "Notatki na każdy dzień roku, coroczne przypomnienia i własne dzwonki.$\r$\n$\r$\nInstalator doda Ferrnote do menu Start i na pulpit. Nie potrzebuje uprawnień administratora."
!define MUI_FINISHPAGE_RUN "$INSTDIR\FerrnoteLauncher.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Uruchom Ferrnote"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Polish"

Function .onInit
  ; WebView2 jest w Windows 10/11 – sprawdzamy na wszelki wypadek
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${EndIf}
  ${If} $0 == ""
    ReadRegStr $0 HKLM "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${EndIf}
  ${If} $0 == ""
    MessageBox MB_YESNO|MB_ICONINFORMATION "Ferrnote potrzebuje składnika Microsoft Edge WebView2, którego nie znaleziono.$\r$\n$\r$\nOtworzyć stronę pobierania?" IDNO +2
    ExecShell "open" "https://go.microsoft.com/fwlink/p/?LinkId=2124703"
  ${EndIf}
FunctionEnd

Section "Ferrnote" SecMain
  SetOutPath "$INSTDIR"
  ; zamknij działającą aplikację, żeby można było podmienić pliki
  nsExec::Exec 'taskkill /IM Ferrnote.exe /F'
  nsExec::Exec 'taskkill /IM FerrnoteLauncher.exe /F'
  Sleep 400

  File "..\dist\stage\Ferrnote.exe"
  File "..\dist\stage\FerrnoteLauncher.exe"
  File /nonfatal "..\dist\stage\WebView2Loader.dll"
  File "..\dist\stage\version.txt"
  File "..\dist\stage\launcher.json"

  WriteUninstaller "$INSTDIR\Odinstaluj.exe"
  CreateShortCut "$SMPROGRAMS\Ferrnote.lnk" "$INSTDIR\FerrnoteLauncher.exe" "" "$INSTDIR\FerrnoteLauncher.exe" 0
  CreateShortCut "$DESKTOP\Ferrnote.lnk" "$INSTDIR\FerrnoteLauncher.exe" "" "$INSTDIR\FerrnoteLauncher.exe" 0

  WriteRegStr HKCU "Software\Ferrnote" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "Ferrnote"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "Ferrnote"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\Ferrnote.exe"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM Ferrnote.exe /F'
  nsExec::Exec 'taskkill /IM FerrnoteLauncher.exe /F'
  Sleep 400
  Delete "$INSTDIR\Ferrnote.exe"
  Delete "$INSTDIR\Ferrnote.old.exe"
  Delete "$INSTDIR\Ferrnote.download"
  Delete "$INSTDIR\FerrnoteLauncher.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\version.txt"
  Delete "$INSTDIR\launcher.json"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Ferrnote.lnk"
  Delete "$DESKTOP\Ferrnote.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Ferrnote"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "ferrnote"
  DeleteRegKey HKCU "Software\Classes\AppUserModelId\pl.ferrnote.app"
  DeleteRegKey HKCU "${UNINST_KEY}"
  DeleteRegKey HKCU "Software\Ferrnote"
  MessageBox MB_YESNO|MB_ICONQUESTION "Usunąć też Twoje notatki, przypomnienia i dźwięki?$\r$\n(Wybierz Nie, jeśli planujesz zainstalować Ferrnote ponownie.)" IDNO keep
    RMDir /r "$APPDATA\pl.ferrnote.app"
  keep:
SectionEnd
