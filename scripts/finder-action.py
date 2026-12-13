"""Build an optional Automator Quick Action for a Mac with Biloba in Applications."""
from pathlib import Path
import plistlib
import sys

name = "用 Biloba 导入并打开"
output = Path(sys.argv[1]) / (name + ".workflow") / "Contents"
output.mkdir(parents=True, exist_ok=True)
info = Path(__file__).resolve().parents[1] / "src-tauri/Info.plist"
docs = plistlib.loads(info.read_bytes())["CFBundleDocumentTypes"]
extensions = sorted({ext for doc in docs for ext in doc["CFBundleTypeExtensions"]})
service = dict(NSMenuItem={"default": name}, NSMessage="runWorkflowAsService",
               NSSendFileTypes=["public.item"], NSRequiredContext={"NSApplicationIdentifier": "com.apple.finder"})
script = """files=()
for item in "$@"; do
  [[ -f "$item" ]] || continue
  case "${item:e:l}" in
    """ + "|".join(extensions) + """) files+=("$item") ;;
  esac
done
if (( ${#files[@]} )); then
  /usr/bin/open -a /Applications/Biloba.app "${files[@]}"
fi
"""
action_id = "com.apple.RunShellScript"
params = dict(COMMAND_STRING=script, CheckedForUserDefaultShell=True, inputMethod=1,
              shell="/bin/zsh", source="", **{"ActionBundlePath":"/System/Library/Automator/Run Shell Script.action"})
action = dict(AMAccepts={"Container":"List", "Optional":True, "Types":["com.apple.cocoa.string"]},
              AMProvides={"Container":"List","Types":["com.apple.cocoa.string"]},
              AMActionVersion="2.0.3", AMApplication=["Automator"], AMParameterProperties={},
              ActionBundlePath=params.pop("ActionBundlePath"), ActionName="Run Shell Script",
              ActionParameters=params, BundleIdentifier=action_id, CFBundleVersion="2.0.3",
              CanShowSelectedItemsWhenRun=False, CanShowWhenRun=True, Category=["AMCategoryUtilities"],
              ClassName="RunShellScriptAction", InputUUID="2117DDE4-6F96-4D88-B8B5-C9DE3BCD9B3C",
              OutputUUID="B1D37186-4E73-4116-A351-310E196132EE", UUID="7B32DB10-F17E-460E-846B-BA2B666934DF",
              Keywords=["Shell","Script"], isViewVisible=True, location="309.000000:253.000000",
              name="Run Shell Script", nibPath="RunShellScriptAction", version="2.0.3")
metadata = dict(applicationBundleID="com.apple.finder", applicationBundleIDs=["com.apple.finder"],
                applicationPath="/System/Library/CoreServices/Finder.app",
                applicationPaths=["/System/Library/CoreServices/Finder.app"],
                inputTypeIdentifier="com.apple.Automator.fileSystemObject", outputTypeIdentifier="com.apple.Automator.nothing",
                presentationMode=11, processesInput=0, serviceApplicationBundleID="com.apple.finder",
                serviceApplicationPath="/System/Library/CoreServices/Finder.app",
                serviceInputTypeIdentifier="com.apple.Automator.fileSystemObject",
                serviceOutputTypeIdentifier="com.apple.Automator.nothing", serviceProcessesInput=0,
                workflowTypeIdentifier="com.apple.Automator.servicesMenu")
document = dict(AMApplicationBuild="523", AMApplicationVersion="2.10", AMDocumentVersion="2",
                actions=[dict(action=action,isViewVisible=True)], connectors={}, workflowMetaData=metadata)
for file,data in [("Info.plist",dict(NSServices=[service])), ("document.wflow",document)]:
    (output / file).write_bytes(plistlib.dumps(data))
