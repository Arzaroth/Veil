import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile


ACCESS_ERROR = re.compile(
    r"(?:failed to|cannot|could not|unable to) (?:open|read|load|access) |"
    r"no such file or directory|permission denied|unknown option", re.I,
)


def diagnostics(lint, path):
    if not path.is_file() or not os.access(path, os.R_OK):
        raise ValueError(f"Cannot read QML file {path}")
    result = subprocess.run([lint, "--json", "-", path], capture_output=True, text=True)
    if result.stderr.strip():
        raise ValueError(result.stderr.strip())
    (entry,) = json.loads(result.stdout)["files"]
    if Path(entry["filename"]).resolve() != path.resolve():
        raise ValueError("unexpected filename in qmllint report")
    warnings = entry["warnings"]
    if not isinstance(warnings, list) or (not warnings and entry.get("success") is False):
        raise ValueError("invalid qmllint diagnostics")
    return result.returncode, warnings


def check(lint, path):
    status, messages = diagnostics(lint, path)
    warnings = []
    for item in messages:
        category = item.get("id")
        message = item["message"]
        location = f"{path}:{item.get('line', '?')}:{item.get('column', '?')}"
        diagnostic = f"{location}: {message} [{category}]"
        if category == "import":
            message = re.sub(r"^failed to load module ", "", message, flags=re.I)
        if item["type"] not in {"info", "warning"} or category == "syntax" or ACCESS_ERROR.search(message):
            raise ValueError(diagnostic)
        if item["type"] == "warning":
            warnings.append(diagnostic)
            if status and not category:
                raise ValueError(diagnostic)
    if status and (status != 1 or not warnings):
        raise ValueError("\n".join([f"qmllint exited {status}", *warnings]))


lint = sys.argv[1]
with tempfile.TemporaryDirectory() as tmp:
    probe = Path(tmp) / "Invalid.qml"
    probe.write_text("Item { property int x: }\n")
    try:
        status, messages = diagnostics(lint, probe)
        if status not in (0, 1, 255):
            raise ValueError(f"probe exited {status}")
        if not any(item.get("id") == "syntax" for item in messages):
            raise ValueError("no syntax diagnostic")
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        raise SystemExit(f"{lint} must report [syntax] for invalid QML. Select a compatible Qt 6 qmllint with QMLLINT. {error}") from None

for filename in sys.argv[2:]:
    try:
        check(lint, Path(filename))
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        raise SystemExit(f"{filename}: {error}") from None
