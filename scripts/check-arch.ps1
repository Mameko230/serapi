# Windows-friendly entry point; the canonical implementation is check_arch.py.
$ErrorActionPreference = "Stop"
python "$PSScriptRoot\check_arch.py" @args
exit $LASTEXITCODE
