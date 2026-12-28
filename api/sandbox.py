"""Local Docker Desktop backend. Only the worker invokes these commands."""

import os
import re
import selectors
import struct
import subprocess
import time
import uuid
from threading import Thread


class RunnerError(Exception):
    pass


def docker(*args):
    try:
        return (
            subprocess.run(
                ["docker", *args],
                timeout=10,
                check=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            .stdout.decode()
            .strip()
        )
    except (subprocess.SubprocessError, OSError) as exc:
        raise RunnerError("Docker operation failed") from exc


def require_local_engine():
    endpoint = os.getenv("DOCKER_HOST") or docker(
        "context", "inspect", "--format", "{{.Endpoints.docker.Host}}"
    )
    if (
        not endpoint.startswith("unix://")
        or docker("info", "--format", "{{.OSType}}") != "linux"
    ):
        raise RunnerError("A local Docker Linux engine is required")


def cleanup_expired():
    # No live invocation should outlast 18 seconds plus Docker startup.
    for cid in docker(
        "ps", "-aq", "--filter", "label=cl.practice=isolated"
    ).splitlines():
        name, created = docker(
            "inspect", "--format", "{{.Name}} {{.Created}}", cid
        ).split()
        from datetime import datetime

        age = time.time() - datetime.fromisoformat(created).timestamp()
        if age > 60 and re.fullmatch(r"/cl-sandbox-[a-f0-9]{32}", name):
            docker("rm", "-f", cid)


def images():
    return tuple(
        docker("image", "inspect", "--format", "{{.Id}}", f"cl-{name}:local")
        for name in ("compiler", "runtime")
    )


def feed(stream, data):
    try:
        with stream:
            stream.write(data)
    except BrokenPipeError:
        pass


def oom_kills():
    # The VM serializes jobs in a dedicated cgroup v2 slice. Docker can
    # lose the OOMKilled flag when a short-lived scope is torn down.
    with open("/sys/fs/cgroup/cljobs.slice/memory.events") as events:
        return int(dict(line.split() for line in events)["oom_kill"])


def invoke(image, data, compile_step=False):
    name = "cl-sandbox-" + uuid.uuid4().hex
    memory = "512m" if compile_step else "256m"
    args = [
        "create",
        "-i",
        "--pull=never",
        "--name",
        name,
        "--label",
        "cl.practice=isolated",
        "--network=none",
        "--ipc=none",
        "--read-only",
        "--cap-drop=ALL",
        "--user=65534:65534",
        "--security-opt=no-new-privileges",
        "--log-driver=none",
        "--cpus=1",
        "--memory=" + memory,
        "--memory-swap=" + memory,
        "--ulimit=core=0:0",
        "--ulimit=nofile=64:64",
    ]
    if compile_step:
        args += [
            "--tmpfs=/tmp:rw,nosuid,nodev,noexec,size=64m,mode=1777",
            "--pids-limit=16",
            "--ulimit=cpu=10:11",
            "--ulimit=fsize=16777216:16777216",
        ]
    else:
        args += ["--pids-limit=1", "--ulimit=cpu=2:3", "--ulimit=fsize=4194304:4194304"]
    before = None
    if os.getenv("CL_JOB_SLICE") == "1":
        before = oom_kills()
        args.append("--cgroup-parent=cljobs.slice")
    docker(*args, image)
    proc = None
    try:
        proc = subprocess.Popen(
            ["docker", "start", "-ai", name],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        writer = Thread(target=feed, args=(proc.stdin, data), daemon=True)
        writer.start()
        deadline = time.monotonic() + (18 if compile_step else 5)
        stdout, stderr = bytearray(), bytearray()
        with selectors.DefaultSelector() as poll:
            poll.register(proc.stdout, selectors.EVENT_READ, stdout)
            poll.register(proc.stderr, selectors.EVENT_READ, stderr)
            while poll.get_map():
                left = deadline - time.monotonic()
                if left <= 0:
                    return "compile_limit" if compile_step else "time_limit", b""
                for key, _ in poll.select(left):
                    chunk = os.read(key.fd, 16384)
                    if not chunk:
                        poll.unregister(key.fileobj)
                        continue
                    key.data.extend(chunk)
                    if compile_step:
                        if len(stdout) > 4194304 or len(stderr) > 65536:
                            return "compile_limit", b""
                    elif len(stdout) + len(stderr) > 65536:
                        return "output_limit", b""
        code = proc.wait(timeout=3)
        if code:
            state = docker(
                "inspect", "--format", "{{.State.Status}} {{.State.OOMKilled}}", name
            )
            if not state.startswith("exited ") or code == 125:
                raise RunnerError("Container unavailable")
            if state.endswith("true") or (before is not None and oom_kills() > before):
                return "memory_limit", b""
            if code in (137, 152):
                return "compile_limit" if compile_step else "time_limit", b""
            if compile_step:
                return "compile_error", bytes(stderr[:2048])
            return "runtime_error", b""
        return None, bytes(stdout)
    finally:
        try:
            docker("rm", "-f", name)
        finally:
            if proc:
                if proc.poll() is None:
                    proc.kill()
                proc.wait()
                proc.stdout.close()
                proc.stderr.close()


def clean(data):
    return re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", " ", data.decode("utf8", "replace"))


def compile_source(image, source):
    error, data = invoke(image, source.encode(), True)
    if error:
        return error, re.sub(r"/[^\s:]+/", "", clean(data)).replace(
            "<stdin>", "main.cpp"
        )[:700]
    if not data.startswith(b"\x7fELF"):
        raise RunnerError("Compiler did not produce a program")
    return None, data


def run_case(image, binary, case):
    error, out = invoke(image, struct.pack("<I", len(binary)) + binary + case.encode())
    return error, clean(out)
