"""Private mTLS-only subset of the Judge0 batch API for one C++17 profile."""

import json
import secrets
import ssl
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlsplit
from pathlib import Path
import sandbox
from verify_runner import verify

PROFILE = dict(
    language_id=54,
    cpu_time_limit=2,
    wall_time_limit=5,
    memory_limit=262144,
    max_file_size=64,
    enable_network=False,
)
STATUS = {
    None: 3,
    "time_limit": 5,
    "compile_error": 6,
    "runtime_error": 11,
    "infrastructure_error": 13,
    "memory_limit": 15,
    "output_limit": 16,
    "compile_limit": 17,
}
pending = threading.BoundedSemaphore(1)
guard = threading.Lock()
results = {}
ready = False


def validate(payload):
    if not isinstance(payload, dict) or set(payload) != {"submissions"}:
        raise ValueError
    jobs = payload["submissions"]
    if not isinstance(jobs, list) or not 1 <= len(jobs) <= 12:
        raise ValueError
    for j in jobs:
        if not isinstance(j, dict) or set(j) != set(PROFILE) | {"stdin", "source_code"}:
            raise ValueError
        if any(type(j[k]) != type(v) or j[k] != v for k, v in PROFILE.items()):
            raise ValueError
        if (
            not isinstance(j["source_code"], str)
            or not 0 < len(j["source_code"].encode()) <= 32768
            or j["source_code"] != jobs[0]["source_code"]
        ):
            raise ValueError
        if not isinstance(j["stdin"], str) or len(j["stdin"].encode()) > 4096:
            raise ValueError
    return jobs


def result(error, out=""):
    return dict(
        status={"id": STATUS[error]},
        stdout=out if not error else "",
        compile_output=out if error == "compile_error" else "",
    )


def execute(jobs, tokens):
    global ready
    values = []
    try:
        error, data = sandbox.compile_source(verified[0], jobs[0]["source_code"])
        if error:
            values.append(result(error, data))
        else:
            for j in jobs:
                error, out = sandbox.run_case(verified[1], data, j["stdin"])
                values.append(result(error, out))
                if error:
                    break
        if sandbox.docker("ps", "-aq", "--filter", "label=cl.practice=isolated"):
            raise sandbox.RunnerError("Cleanup failed")
    except Exception:
        ready = False
        values = []
    finally:
        with guard:
            for i, key in enumerate(tokens):
                results[key] = (
                    time.monotonic() + 300,
                    values[i] if i < len(values) else result("infrastructure_error"),
                )
        pending.release()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/languages":
            if not ready:
                return self.reply(503, {})
            return self.reply(
                200, [dict(id=54, name="C++17 (isolated)", profile="cl-cpp17-v1")]
            )
        if path.startswith("/submissions/"):
            with guard:
                entry = results.get(path.split("/")[-1])
            if entry and entry[0] > time.monotonic():
                return self.reply(200, entry[1])
        self.reply(404, {})

    def do_POST(self):
        if self.path != "/submissions/batch":
            return self.reply(404, {})
        if not ready:
            return self.reply(503, {})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 1 <= size <= 640 * 1024:
                raise ValueError
            jobs = validate(json.loads(self.rfile.read(size)))
        except (ValueError, RecursionError):
            return self.reply(422, {})
        if not pending.acquire(False):
            return self.reply(429, {})
        keys = [secrets.token_hex(24) for _ in jobs]
        with guard:
            for key in keys:
                results[key] = (time.monotonic() + 300, dict(status={"id": 2}))
        threading.Thread(target=execute, args=(jobs, keys), daemon=True).start()
        self.reply(201, [dict(token=k) for k in keys])


class Server(HTTPServer):
    def get_request(self):
        sock, addr = super().get_request()
        sock.settimeout(4)
        try:
            return context.wrap_socket(sock, server_side=True), addr
        except OSError:
            sock.close()
            raise

    def handle_error(self, *args):
        pass


def monitor():
    global ready
    while ready:
        time.sleep(4)
        with guard:
            for k in [k for k, v in results.items() if v[0] < time.monotonic()]:
                del results[k]
        try:
            if sandbox.images() != verified:
                raise sandbox.RunnerError("Images changed")
            sandbox.cleanup_expired()
        except Exception:
            ready = False


if __name__ == "__main__":
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_3
    context.load_cert_chain("server.crt", "server.key")
    context.load_verify_locations("ca.crt")
    context.verify_mode = ssl.CERT_REQUIRED
    for cid in sandbox.docker(
        "ps", "-aq", "--filter", "label=cl.practice=isolated"
    ).splitlines():
        sandbox.docker("rm", "-f", cid)
    verified = verify()
    if sandbox.docker("ps", "-aq", "--filter", "label=cl.practice=isolated"):
        raise RuntimeError("Cleanup failed")
    ready = True
    threading.Thread(target=monitor, daemon=True).start()
    server = Server(("127.0.0.1", 19443), Handler)
    server.timeout = 1
    while ready:
        server.handle_request()
    raise SystemExit(1)
