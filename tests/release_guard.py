"""Check distributable files without printing any matching content."""

import re
import subprocess
from pathlib import Path
import os

os.chdir(Path(__file__).resolve().parents[1])
paths = {
    Path(os.fsdecode(f))
    for f in subprocess.check_output(
        ["git", "ls-files", "-co", "--exclude-standard", "-z"]
    ).split(b"\0")
    if f
}
for folder in ("private/pilot/site", "web/dist"):
    paths.update(p for p in Path(folder).rglob("*") if p.is_file())
values = set()
for config in [
    "api/.env",
    "private/pilot/config.env",
    "private/pilot/worker.env",
    ".env.local",
]:
    if Path(config).is_file():
        for line in Path(config).read_bytes().splitlines():
            key, _, v = line.partition(b"=")
            if re.search(
                rb"PASSWORD|PASS|SECRET|TOKEN|DATABASE_URL|DB_ADMIN|DB_APP|SIGNING_KEY",
                key,
            ):
                values.add(v.strip().strip(b'"').strip(b"'"))
for folder in ("private/pilot/codes", "private/invitations"):
    for f in Path(folder).rglob("*.txt"):
        values.update(f.read_bytes().splitlines())
private = re.compile(
    rb"-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY|AGE-SECRET-KEY-1[A-Z0-9]{40,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[A-Z0-9]{16}|sk-[a-zA-Z0-9_-]{36,}"
)
bad = 0
for p in paths:
    if (
        p.is_symlink()
        or p.name.startswith(".env")
        or p.suffix in (".age", ".dump", ".key", ".pem", ".sqlite")
        or (p.parts[0] == "private" and p.parts[:3] != ("private", "pilot", "site"))
    ):
        bad += 1
        continue
    if p.is_file():
        data = p.read_bytes()
        if private.search(data) or any(v in data for v in values if len(v) >= 16):
            bad += 1
if bad:
    raise SystemExit(
        f"Blocked release. {bad} sensitive file(s) or patterns. Inspect locally."
    )
print(f"Checked {len(paths)} paths for private files and credential patterns.")
