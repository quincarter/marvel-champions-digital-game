; Uninstalling the game offers to delete the pictures and music it downloaded (issue #1621): over a gigabyte the
; uninstaller would otherwise leave in %LOCALAPPDATA%. Saves and settings live beside that folder and stay, unless the
; player ticks the uninstaller's own "Delete the application data", which takes everything.
;
; Not asked when an update runs the uninstaller (/UPDATE), nor where nobody can answer (/S, /P): there the files stay.
; The text follows Windows' own language, as the installer itself is only in English. Accents are written as ${U+....}
; so the file reads the same whatever charset makensis takes it for.
; The setup removes an installed .msi version first, and that uninstall deletes the files without asking
; (uninstall-media.wxs). This tells it, through an environment variable msiexec inherits, that the game is staying.
!define MUI_CUSTOMFUNCTION_GUIINIT KeepMediaForThisInstall
Function KeepMediaForThisInstall
  System::Call 'kernel32::SetEnvironmentVariable(t "MARVEL_CHAMPIONS_KEEP_MEDIA", t "1")'
FunctionEnd

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
  ${AndIf} $PassiveMode <> 1
    SetShellVarContext current
    ${If} ${FileExists} "$LOCALAPPDATA\${BUNDLEID}\media\*.*"
      StrCpy $1 "Delete the pictures and music the game downloaded too?$\n$\nYour saved games and settings stay either way. Choose No if you are about to install the game again."
      System::Call 'kernel32::GetUserDefaultUILanguage() i .r0'
      IntOp $0 $0 & 0x3FF
      ${If} $0 = 0x0A
        StrCpy $1 "${U+00BF}Eliminar tambi${U+00E9}n las im${U+00E1}genes y la m${U+00FA}sica que descarg${U+00F3} el juego?$\n$\nTus partidas guardadas y tus opciones se quedan en cualquier caso. Elige No si vas a volver a instalar el juego."
      ${EndIf}
      MessageBox MB_YESNO|MB_ICONQUESTION "$1" /SD IDNO IDNO keep_media
        DetailPrint "Deleting the downloaded pictures and music..."
        RMDir /r "$LOCALAPPDATA\${BUNDLEID}\media"
        RMDir "$LOCALAPPDATA\${BUNDLEID}"
      keep_media:
    ${EndIf}
  ${EndIf}
!macroend
