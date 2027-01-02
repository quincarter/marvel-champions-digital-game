; Uninstalling the game offers to delete the pictures and music it downloaded (issue #1621): over a gigabyte the
; uninstaller would otherwise leave in %LOCALAPPDATA%, or in the folder the player chose (#1827). Saves and settings stay,
; unless the player ticks the uninstaller's own "Delete the application data".
;
; The game itself asks and deletes, run with --remove-media before its files go (src/media_folder.rs): it knows which
; folders it used and which files in them are its own. No path of the player's is read here.
;
; Not asked when an update runs the uninstaller (/UPDATE), nor where nobody can answer (/S, /P): there the files stay.
;
; The setup removes an installed .msi version first, and that uninstall deletes the files without asking
; (uninstall-media.wxs). A `keep-media` file beside them, there while this setup is open, tells it that the game is staying.
; The question below is asked all the same: this setup's own Uninstall choice runs the uninstaller with the file there.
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
!macro NSIS_HOOK_PREUNINSTALL
  ${If} $UpdateMode <> 1
  ${AndIf} $PassiveMode <> 1
  ${AndIfNot} ${Silent}
    ; A game that is open would still use the files. The uninstaller asks the same again after this, with nothing to find.
    !insertmacro CheckIfAppIsRunning "${MAINBINARYNAME}.exe" "${PRODUCTNAME}"
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --remove-media --ask'
  ${EndIf}
!macroend
