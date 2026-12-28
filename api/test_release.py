import hashlib
import json
from unittest.mock import Mock
import httpx
import pytest
from fastapi.testclient import TestClient
import remote_judge
from main import app
from problem import SAMPLES, stdin


def test_contract():
    signature = hashlib.sha256(
        json.dumps(app.openapi(), sort_keys=True).encode()
    ).hexdigest()
    assert (
        signature == "1266e2fca78df0cb922d76b31155b44880d231f1c37f1202ea5ea60e28babbe6"
    )


def test_catalogue_boundary():
    response = TestClient(app).get("/api/v1/problems/two-sum")
    assert response.status_code == 200
    data = response.json()
    assert set(data) == {"title", "description", "example", "starter", "samples"}
    assert data["samples"] == [
        {"input": stdin(a, t), "expected": e} for a, t, e in SAMPLES
    ]


def test_read_retry(monkeypatch):
    monkeypatch.setattr(remote_judge.time, "sleep", lambda _: None)
    c = Mock()
    c.get.side_effect = [
        httpx.ReadError("read"),
        httpx.Response(
            200, json=[], request=httpx.Request("GET", "https://example.invalid")
        ),
    ]
    assert remote_judge.read_result(c, "/languages") == []
    assert c.get.call_count == 2
    c.get.side_effect = httpx.ConnectError("offline")
    with pytest.raises(httpx.ConnectError):
        remote_judge.read_result(c, "/languages")
    assert c.get.call_count == 5
    c.post.assert_not_called()
