; Uninstalling the game offers to delete the pictures and music it downloaded (issue #1621): over a gigabyte the
; uninstaller would otherwise leave in %LOCALAPPDATA%. Saves and settings live beside that folder and stay, unless the
; player ticks the uninstaller's own "Delete the application data", which takes everything.
;
; Not asked when an update runs the uninstaller (/UPDATE), nor where nobody can answer (/S, /P): there the files stay.
; The text follows Windows' own language, as the installer itself is only in English. Accents are written as ${U+....}
; so the file reads the same whatever charset makensis takes it for.
;
; The player may have had them kept in a folder of their own choice (src/media_folder.rs). The registry says which, as the
; data folder is gone already when "Delete the application data" was ticked. Only the game's own subfolder there is ever
; deleted: it must have the game's name for it and the game's marker file in it. The question names it.
; The setup removes an installed .msi version first, and that uninstall deletes the files without asking
; (uninstall-media.wxs). A `keep-media` file beside them, there while this setup is open, tells it that the game is staying.
; It goes with the setup's window, however the setup ended; one left by a crash only means the files stay. (BUNDLEID is not
; defined yet where this file is included.)
!define MUI_CUSTOMFUNCTION_GUIINIT KeepMedia
Function KeepMedia
  Push $0
  ClearErrors
  FileOpen $0 "$LOCALAPPDATA\com.quincarter.marvelchampions\keep-media" w
  IfErrors +2
    FileClose $0
  ClearErrors
  Pop $0
FunctionEnd
Function .onGUIEnd
  Delete "$LOCALAPPDATA\com.quincarter.marvelchampions\keep-media"
FunctionEnd
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
  ${AndIf} $PassiveMode <> 1
    SetShellVarContext current
    ReadRegStr $2 HKCU "Software\${BUNDLEID}" "media-folder"
    StrCpy $0 $2 "" -23
    ${If} $0 != "\Marvel Champions Media"
    ${OrIfNot} ${FileExists} "$2\.marvel-champions-media"
      StrCpy $2 ""
    ${EndIf}
    ${If} ${FileExists} "$LOCALAPPDATA\${BUNDLEID}\media\*.*"
    ${OrIf} $2 != ""
      StrCpy $1 "Delete the pictures and music the game downloaded too?$\n$\nYour saved games and settings stay either way. Choose No if you are about to install the game again."
      System::Call 'kernel32::GetUserDefaultUILanguage() i .r0'
      IntOp $0 $0 & 0x3FF
      ${If} $0 = 0x0A
        StrCpy $1 "${U+00BF}Eliminar tambi${U+00E9}n las im${U+00E1}genes y la m${U+00FA}sica que descarg${U+00F3} el juego?$\n$\nTus partidas guardadas y tus opciones se quedan en cualquier caso. Elige No si vas a volver a instalar el juego."
      ${EndIf}
      ${If} $2 != ""
        StrCpy $1 "$1$\n$\n$2"
      ${EndIf}
      MessageBox MB_YESNO|MB_ICONQUESTION "$1" /SD IDNO IDNO keep_media
        DetailPrint "Deleting the downloaded pictures and music..."
        RMDir /r "$LOCALAPPDATA\${BUNDLEID}\media"
        ${If} $2 != ""
          RMDir /r "$2"
          ; The game is back in its default folder if it is installed again.
          DeleteRegKey HKCU "Software\${BUNDLEID}"
        ${EndIf}
        RMDir "$LOCALAPPDATA\${BUNDLEID}"
      keep_media:
    ${EndIf}
  ${EndIf}
!macroend
