"""One loopback demo run via the same verified containers, without access to grades."""

import contextlib
import json
import sys

import sandbox
from verify_runner import verify


def main():
    req = json.load(sys.stdin)
    if len(req["source"].encode()) > 32768 or len(req["input"].encode()) > 8192:
        raise ValueError
    sandbox.require_local_engine()
    images = sandbox.images()
    if req.get("verified") != list(images):
        with contextlib.redirect_stdout(sys.stderr):
            if verify() != images:
                raise RuntimeError
    err, data = sandbox.compile_source(images[0], req["source"])
    if not err:
        err, data = sandbox.run_case(images[1], data, req["input"])
    print(
        json.dumps(
            {"verified": images, "result": data if not err else err + " " + data[:700]}
        )
    )


if __name__ == "__main__":
    main()
