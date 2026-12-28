import asyncio
import json

import httpx
import pytest
from local_tutor import TIPS, explain, facts_for


@pytest.mark.parametrize(
    "case",
    [
        "valid",
        "offline",
        "unknown",
        "wrong_task",
        "malformed",
        "free_text",
        "extra",
        "duplicate",
    ],
)
def test_local_tutor(case):
    facts = facts_for(
        dict(
            tag="self_pair",
            tasks=["two-sum", "pair-difference"],
            source="SECRET_SOURCE",
        )
    )
    tip = TIPS["self_pair"][0]

    def respond(request):
        assert request.url.host == "127.0.0.1"
        assert b"SECRET_SOURCE" not in request.content
        if case == "offline":
            raise httpx.ConnectError("unavailable")
        obj = dict(
            evidence_ids=["e1", "e2"],
            next_task_id=facts["allowed_next"],
            explanation=tip,
        )
        if case == "extra":
            obj["score"] = 42
        if case == "unknown":
            obj["evidence_ids"][1] = "e3"
        if case == "duplicate":
            obj["evidence_ids"][1] = "e1"
        if case == "wrong_task":
            obj["next_task_id"] = "other"
        if case == "free_text":
            obj["explanation"] = "Use this link"
        return httpx.Response(
            200,
            json={
                "message": {"content": "{" if case == "malformed" else json.dumps(obj)}
            },
        )

    assert asyncio.run(explain(facts, httpx.MockTransport(respond))) == (
        tip if case == "valid" else None
    )
