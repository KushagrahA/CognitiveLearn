"""Bounded, local selection from server-owned teaching phrases."""

import asyncio
import json
import time

import httpx
from pydantic import BaseModel, ConfigDict, Field


from problem import TASKS
from store import Feedback, Learning, Session, Workspace

MODEL = "qwen2.5:1.5b"
PROMPT = "indices-tip-v1"
TIPS = {
    "self_pair": [
        "Check that the two indices are different before printing them.",
        "Trace which earlier positions are available before adding the current position.",
    ],
    "invalid_index": [
        "Write down the valid positions for an array of length three.",
        "Compare the last index you access with n minus one.",
    ],
    "missing_pair": [
        "Trace every candidate, including the final element.",
        "Check when your loop decides that no pair exists.",
    ],
    "wrong_sum": [
        "Substitute the two selected values into the target expression.",
        "Recalculate the required condition for a sample pair by hand.",
    ],
    "invalid_format": [
        "Print just two integer indices or the single word NONE.",
        "Check the output format against the sample before submitting.",
    ],
}


class Reply(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    evidence_ids: list[str] = Field(min_length=2, max_length=8)
    explanation: str = Field(min_length=1, max_length=480)
    next_task_id: str


def facts_for(trace):
    tag = trace["tag"]
    return dict(
        observations=[
            dict(id=f"e{i}", task=TASKS[slug][0], tag=tag)
            for i, slug in enumerate(trace["tasks"], 1)
        ],
        allowed_next="trace-" + tag,
    )


async def request_tip(client, facts):
    allowed = TIPS[facts["observations"][0]["tag"]]
    ids = [item["id"] for item in facts["observations"]]
    schema = Reply.model_json_schema()
    schema["properties"]["explanation"]["enum"] = allowed
    schema["properties"]["next_task_id"]["enum"] = [facts["allowed_next"]]
    schema["properties"]["evidence_ids"].update(
        minItems=len(ids), maxItems=len(ids), items={"type": "string", "enum": ids}
    )
    instruction = (
        "Choose one exact teaching tip from "
        + json.dumps(allowed)
        + ". Copy every observation id once in order into evidence_ids. Copy allowed_next into next_task_id. Return JSON only."
    )
    response = await client.post(
        "/api/chat",
        json=dict(
            model=MODEL,
            stream=False,
            format=schema,
            think=False,
            options=dict(temperature=0, num_predict=160, num_ctx=2048),
            messages=[
                dict(role="system", content=instruction),
                dict(role="user", content=json.dumps(facts)),
            ],
        ),
    )
    response.raise_for_status()
    data = response.json()
    reply = Reply.model_validate_json(data["message"]["content"])
    if (
        reply.evidence_ids == ids
        and reply.next_task_id == facts["allowed_next"]
        and reply.explanation in allowed
        and len(reply.explanation.split()) <= 60
    ):
        return reply.explanation
    return None


async def explain(facts, transport=None):
    try:
        async with (
            asyncio.timeout(10),
            httpx.AsyncClient(
                base_url="http://127.0.0.1:11434",
                trust_env=False,
                timeout=9,
                transport=transport,
            ) as client,
        ):
            return await request_tip(client, facts)
    except (httpx.HTTPError, TimeoutError, ValueError, KeyError, TypeError):
        return None


def finish(attempt, workspace, trace):
    started = time.monotonic()
    tip = asyncio.run(explain(facts_for(trace)))
    with Session.begin() as s:
        s.get(Workspace, workspace, with_for_update=True)
        state = s.get(Learning, workspace)
        item = s.get(Feedback, attempt)
        if not state or not item or item.status != "writing":
            return
        meta = item.snapshot["tutor"]
        item.snapshot = dict(
            item.snapshot,
            tutor=dict(meta, latency_ms=round(1000 * (time.monotonic() - started))),
        )
        item.status = "fallback"
        if (
            tip
            and time.time() < meta["expires"]
            and state.reviews
            and state.reviews[-1] == trace
        ):
            item.status = "ready"
            item.message = f"{len(trace['tasks'])} problems showed the same pattern. {tip} Try the quick check in Progress."
