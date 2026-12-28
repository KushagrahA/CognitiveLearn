"""No live services, keys or learner records."""

from pathlib import Path
import runpy
import json
import subprocess
import pytest
import time


@pytest.fixture
def ops(tmp_path):
    g = runpy.run_path(str(Path(__file__).resolve().parents[1] / "infra/ops"))[
        "check"
    ].__globals__
    g.update(OUT=tmp_path, PRIVATE=tmp_path, KEY=tmp_path / "keys" / "identity.txt")
    return g


def test_backup_authentication(ops):
    run = ops["run"]
    ops.update(
        sql=lambda *_: b"{}",
        run=lambda *args, **kw: (
            b"PGDMPexample" if args[0] == "docker" else run(*args, **kw)
        ),
    )
    ops["backup"]()
    data = ops["latest"]().read_bytes()
    assert b"PGDMPexample" not in data
    with pytest.raises(subprocess.CalledProcessError):
        ops["decrypt"](data[:-10])
    ops["KEY"].chmod(0o644)
    with pytest.raises(PermissionError):
        ops["identity"]()
    ops["KEY"].unlink()
    with pytest.raises(FileNotFoundError):
        ops["backup"]()


def test_thresholds(ops):
    now = time.time()
    old = dict(at=now - 60, since=now - 301)
    ops.update(
        read=lambda name: old if name == "health.json" else {},
        sql=lambda *_: b"[61,100,3]",
        run=lambda *_: b"True",
        probe=lambda: 500,
    )
    assert set(ops["check"]()["alerts"]) == {
        "queue",
        "infrastructure",
        "read_latency",
        "backup",
        "restore",
    }
    old["at"] = now - 200
    ops.update(sql=lambda *_: b"[61,100,2]", probe=lambda: 499)
    assert ops["check"]()["alerts"] == ["backup", "restore"]


def test_mismatch_destroys_isolated_copy(ops):
    calls = []

    def run(*args, **kwargs):
        calls.append(args)
        return b"cid"

    (ops["OUT"] / "pilot-1.age").touch()
    ops.update(
        run=run,
        sql=lambda db, _: json.dumps(dict(n=1)).encode(),
        decrypt=lambda _: b"{}\nPGDMP",
    )
    with pytest.raises(ValueError):
        ops["drill"]()
    assert "none" in calls[1] and "--tmpfs" in calls[1]
    assert calls[-1] == ("docker", "rm", "-f", "cid")
    assert not (ops["OUT"] / "restore.json").exists()
