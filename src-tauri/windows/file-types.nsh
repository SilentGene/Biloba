; File types in the Windows installer (tauri.windows.conf.json, nsis.installerHooks). The .msi has
; the same types in file-types.wxs.
;
; Tauri's own bundle.fileAssociations would make Biloba the default program of every type, also
; where another tree viewer already is. Here Biloba is added to "Open with", and becomes the
; default only of types that have none.
!macro BilobaAddFileType EXT CLASS
  WriteRegStr SHCTX "Software\Classes\.${EXT}\OpenWithProgids" "${CLASS}" ""
!macroend

!macro BilobaTakeFreeFileType EXT CLASS
  !insertmacro BilobaAddFileType "${EXT}" "${CLASS}"
  ReadRegStr $R0 HKCR ".${EXT}" ""
  ${If} $R0 == ""
    WriteRegStr SHCTX "Software\Classes\.${EXT}" "" "${CLASS}"
  ${EndIf}
!macroend

!macro BilobaRemoveFileType EXT CLASS
  DeleteRegValue SHCTX "Software\Classes\.${EXT}\OpenWithProgids" "${CLASS}"
  DeleteRegKey /ifempty SHCTX "Software\Classes\.${EXT}\OpenWithProgids"
  ReadRegStr $R0 SHCTX "Software\Classes\.${EXT}" ""
  ${If} $R0 == "${CLASS}"
    DeleteRegValue SHCTX "Software\Classes\.${EXT}" ""
  ${EndIf}
  DeleteRegKey /ifempty SHCTX "Software\Classes\.${EXT}"
!macroend

!macro BilobaAddClass CLASS DESCRIPTION
  WriteRegStr SHCTX "Software\Classes\${CLASS}" "" "${DESCRIPTION}"
  WriteRegStr SHCTX "Software\Classes\${CLASS}\DefaultIcon" "" "$INSTDIR\${MAINBINARYNAME}.exe,0"
  WriteRegStr SHCTX "Software\Classes\${CLASS}\shell\open\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
!macroend

!macro NSIS_HOOK_POSTINSTALL
  Push $R0
  !insertmacro BilobaAddClass "Biloba.Tree" "Phylogenetic tree"
  !insertmacro BilobaAddClass "Biloba.Project" "Biloba project"
  !insertmacro BilobaTakeFreeFileType "nwk" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "newick" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "tree" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "tre" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "treefile" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "contree" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "nhx" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "trees" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "nex" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "nexus" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "nxs" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "phyloxml" "Biloba.Tree"
  !insertmacro BilobaTakeFreeFileType "nexml" "Biloba.Tree"
  ; TOML files are mostly not Biloba's: only listed under "Open with".
  !insertmacro BilobaAddFileType "toml" "Biloba.Project"
  !insertmacro UPDATEFILEASSOC
  Pop $R0
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Push $R0
  !insertmacro BilobaRemoveFileType "nwk" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "newick" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "tree" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "tre" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "treefile" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "contree" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "nhx" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "trees" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "nex" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "nexus" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "nxs" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "phyloxml" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "nexml" "Biloba.Tree"
  !insertmacro BilobaRemoveFileType "toml" "Biloba.Project"
  DeleteRegKey SHCTX "Software\Classes\Biloba.Tree"
  DeleteRegKey SHCTX "Software\Classes\Biloba.Project"
  !insertmacro UPDATEFILEASSOC
  Pop $R0
!macroend
