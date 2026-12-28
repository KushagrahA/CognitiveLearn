"""Fail closed before enabling the private worker. Only controlled fixtures."""

import ssl
from types import SimpleNamespace
import httpx
from verify_runner import PROBE
import remote_judge as judge


def require(condition):
    if not condition:
        raise RuntimeError("Runner preflight failed")


def check():
    judge.check_profile()
    ca = ssl.create_default_context(cafile="/judge/ca.crt")
    try:
        httpx.get(judge.URL + "/languages", verify=ca, trust_env=False, timeout=4)
    except httpx.TransportError:
        pass
    else:
        raise RuntimeError("Client certificate not required")
    with judge.connection() as c:
        require(
            c.post(
                "/submissions/batch", json={"submissions": [{"language_id": 1}]}
            ).status_code
            == 422
        )
    for n, expected in [
        (1, None),
        (2, "time_limit"),
        (3, "output_limit"),
        (4, "time_limit"),
        (5, "memory_limit"),
        (6, "runtime_error"),
        (7, None),
        (8, "compile_error"),
    ]:
        job = SimpleNamespace(source=PROBE if n != 8 else "int main( {", receipts={})
        cases = [([0] * n, 0, None)]
        answer = judge.batch(job, cases, lambda *a, **kw: None, lambda: None)
        error, out = answer[0]
        require(error == expected)
        if n == 1:
            require(out == "isolated")
        if n == 7:
            require(len(out) == 65536)
        if n == 8:
            require(bool(out))
        require(answer == judge.batch(job, cases, lambda *a, **kw: None, lambda: None))
        print("Passed remote fixture", n, expected or "normal exit", flush=True)
    judge.check_profile()


if __name__ == "__main__":
    check()
