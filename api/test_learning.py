from types import SimpleNamespace
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from learning import DAY, aggregate, schedule, evidence, recommend
from store import Base, Assignment, Learning, Feedback, Job
from problem import TASKS, ORIGINAL, check, private_cases


def row(slug, i, verdict="accepted", tag=None, hints=0):
    j = Job(
        id=str(i),
        version=slug + "-v1",
        created=i,
        workspace="learner",
        kind="submit",
        mode="docker",
        result={"verdict": verdict},
        tag=tag,
        hints=hints,
        key=str(i),
        source="",
    )
    return j, Feedback(attempt=j.id, workspace=j.workspace, completed=i + 0.1)


def test_thresholds_and_deduplication():
    rows = []
    for slug, n, hints, tag, passed in [
        ("two-sum", 1, 0, None, True),
        ("pair-difference", 2, 0, "invalid_index", True),
        ("pair-mean", 1, 0, None, True),
        ("pair-budget", 2, 1, "self_pair", True),
        ("sensor-gap", 3, 0, "self_pair", False),
        ("balance", 2, 0, "invalid_index", True),
    ]:
        for i in range(n):
            success = passed and i == n - 1
            rows.append(
                row(
                    slug,
                    len(rows) + 1,
                    "accepted" if success else "wrong_answer",
                    None if success else tag,
                    hints,
                )
            )
    rows.append(row("balance", 12, "wrong_answer", "self_pair"))
    rows.append(row("relay", 13, "infrastructure_error"))
    rows.append(row("relay", 14))
    rows[-1][0].kind = "run"
    for i in (0, 2):
        rows[i][1].review = {"matches": i == 0, "at": 15}
    r = aggregate(rows, 16)
    assert (r["solved"], r["unaided"], r["first_pass"], r["submits"]) == (5, 4, 2, 11)
    assert [m["value"] for m in r["metrics"]] == [100, None, 0, 50, 50, -66.7, 66.7]
    assert aggregate(rows, 16) == r
    assert all(m["value"] is None for m in aggregate([], 16)["metrics"])
    rows.extend([row("sensor-gap", 17), row("relay", 18)])
    assert aggregate(rows, 19)["metrics"][1]["value"] == 100
    assert aggregate(rows, 19)["metrics"][2]["value"] == 50
    state = SimpleNamespace(reviews=[])
    recommend(state, r, 16)
    recommend(state, r, 16)
    assert len(state.reviews) == 1 and state.reviews[0]["tag"] == "self_pair"


def test_schedule():
    db = create_engine("sqlite://")
    Base.metadata.create_all(db)
    with Session(db) as s:
        state = Learning(
            workspace="learner",
            since=0,
            reviews=[dict(id="r", tag="self_pair", status="pending", at=100)],
        )
        s.add(state)
        assert schedule(s, state, set(), 100) == []
        state.reviews[0]["status"] = "skipped"
        assert schedule(s, state, set(), 100) == []
        state.reviews[0]["status"] = "correct"
        first = schedule(s, state, set(), 100)
        assert first == schedule(s, state, set(), 100)
        assert all(x["slug"] is None for x in first)
        assert schedule(s, state, set(), 100 + DAY)[0]["slug"] == "pair-budget"
        assert schedule(s, state, set(), 99 + DAY * 7)[1]["slug"] is None
        assert schedule(s, state, set(), 100 + DAY * 7)[1]["slug"] == "balance"
        a = s.get(Assignment, ("learner", "delayed", "balance"))
        s.add_all(row("balance", 101 + 7 * DAY))
        assert not evidence(s, "learner", 200 + 7 * DAY)
        a.opened = a.due
        assert len(evidence(s, "learner", 200 + 7 * DAY)) == 1
        a.completed = a.due + 2
        slots = schedule(s, state, {"balance"}, a.completed + 7 * DAY)
        assert slots[1]["slug"] == "relay"


def test_problem_contracts():
    for slug in ORIGINAL:
        _, _, rule, _, samples = TASKS[slug]
        for a, t, expected in samples:
            assert check(a, t, expected, rule) == "accepted"
        for a, t in private_cases(slug):
            pairs = [
                (i, j)
                for i, x in enumerate(a)
                for j, y in enumerate(a)
                if i != j
                and (
                    abs(x - y) == t
                    if rule == "gap"
                    else x + y == t * (2 if rule == "mean" else 1)
                )
            ]
            assert (check(a, t, "NONE", rule) == "accepted") == (not pairs)
            for i, j in pairs:
                assert check(a, t, f"{i} {j}", rule) == "accepted"
