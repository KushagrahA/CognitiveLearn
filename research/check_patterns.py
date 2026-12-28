"""In-memory plumbing check only. No files or student metrics are produced."""

from train_patterns import fit, LABELS, RUBRIC

rows = []
for i in range(6):
    for index, label in enumerate(LABELS):
        tasks = [
            dict(
                slug=slug,
                ids=[slug],
                solved=True,
                hints=False,
                compile=0,
                tags=[],
                review=None,
                last_at=0,
            )
            for slug in ("two-sum", "pair-difference")
        ]
        rows.append(
            dict(
                origin="reviewed-cpp",
                consent=True,
                rubric=RUBRIC,
                learner_key=str(i),
                cutoff=index + 1,
                split="final" if i == 5 else "dev",
                tasks=tasks,
                reviews=[
                    dict(reviewer=r, label=label, evidence=["two-sum"])
                    for r in ("A", "B")
                ],
            )
        )
model, audit = fit(rows)
assert model.n_features_in_ == 8 and audit["held_learners"] == 1
for edit in [
    dict(consent=False),
    dict(origin="java"),
    dict(learner_key="1"),
    dict(reviews=[rows[-1]["reviews"][0]] * 2),
]:
    try:
        fit(rows[:-1] + [dict(rows[-1], **edit)])
    except ValueError:
        continue
    raise AssertionError("Expected rejection")
print("Synthetic plumbing and refusal tests passed. No model saved.")
