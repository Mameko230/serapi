!ifndef BUILD_UNINSTALLER
!include "nsDialogs.nsh"
!include "LogicLib.nsh"

; Optional Tomoshi full dictionary. The page is intentionally skipped for
; updates (existing users keep their current choice) and for clean installs
; when a Tomoshi dictionary already exists locally.
Var TomoshiChoice
Var TomoshiDialog
Var TomoshiCheckbox

Function SerapiTomoshiPage
  ; Detect a reinstall/update before the old installation is removed.
  ${if} ${FileExists} "$INSTDIR\Serapi.exe"
  ${orIf} ${FileExists} "$INSTDIR\Uninstall Serapi.exe"
    Abort
  ${endif}
  ${if} ${FileExists} "$PROFILE\.serapi\dictionaries\tomoshi\tomoshi.ifo"
  ${orIf} ${FileExists} "$PROFILE\.serapi\dictionaries\tomoshi\tomoshi.dict.dz"
  ${orIf} ${FileExists} "$INSTDIR\dictionaries\tomoshi\tomoshi.ifo"
  ${orIf} ${FileExists} "$INSTDIR\dictionaries\tomoshi\tomoshi.dict.dz"
    Abort
  ${endif}

  GetDlgItem $0 $HWNDPARENT 1037
  SendMessage $0 0x000C 0 "STR:可选词典"
  GetDlgItem $0 $HWNDPARENT 1038
  SendMessage $0 0x000C 0 "STR:Tomoshi 完整日中词典"
  nsDialogs::Create 1018
  Pop $TomoshiDialog
  ${If} $TomoshiDialog == error
    Abort
  ${EndIf}
  ${NSD_CreateLabel} 0 0 100% 22u "是否需要安装 Tomoshi 完整日中词典？"
  Pop $0
  ${NSD_CreateLabel} 0 24u 100% 42u "适合需要覆盖更多生僻词的场景。约 19 MB，包含 217,538 个词条、495,646 个词形索引和简体中文释义。默认不勾选；之后也可以自行放到用户词典目录。"
  Pop $0
  ${NSD_CreateCheckbox} 0 74u 100% 24u "安装 Tomoshi 完整日中词典（CC BY-SA 4.0，来源与许可见安装目录 README）"
  Pop $TomoshiCheckbox
  ${NSD_Uncheck} $TomoshiCheckbox
  nsDialogs::Show
FunctionEnd

Function SerapiTomoshiPageLeave
  ${NSD_GetState} $TomoshiCheckbox $TomoshiChoice
FunctionEnd

!macro customInit
  StrCpy $TomoshiChoice "0"
  ${GetParameters} $R0
  ; The E370+ in-app updater always sends /update-choice; only then does an
  ; unchecked box mean "skip Tomoshi". Older apps/manual GUI updates send no
  ; such flag, so an update keeps existing users' dictionary working by
  ; installing Tomoshi when it is not already present.
  ${GetOptions} $R0 "/tomoshi" $R1
  ${IfNot} ${Errors}
    StrCpy $TomoshiChoice "1"
  ${EndIf}
  ${GetOptions} $R0 "/update-choice" $R1
  ${If} ${Errors}
    ${If} ${FileExists} "$INSTDIR\Serapi.exe"
    ${AndIfNot} ${FileExists} "$PROFILE\.serapi\dictionaries\tomoshi\tomoshi.ifo"
    ${AndIfNot} ${FileExists} "$PROFILE\.serapi\dictionaries\tomoshi\tomoshi.dict.dz"
      StrCpy $TomoshiChoice "1"
    ${EndIf}
  ${EndIf}
  ClearErrors
!macroend

!macro customPageAfterChangeDir
  Page custom SerapiTomoshiPage SerapiTomoshiPageLeave
!macroend

!macro customInstall
  ${if} $TomoshiChoice == "1"
    CreateDirectory "$PROFILE\.serapi\dictionaries\tomoshi"
    SetOutPath "$PROFILE\.serapi\dictionaries\tomoshi"
    File /r "${BUILD_RESOURCES_DIR}\installer-dictionaries\tomoshi\*.*"
  ${endIf}
!macroend
!endif
