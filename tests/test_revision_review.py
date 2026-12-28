"""Offline mutation checks for the six proposals and five skills under review."""

from itertools import combinations, combinations_with_replacement, product
from review_batch import REVISIONS, FLAGGED, ROOT, bank, problem, editorial


def proposal_inputs():
    proposals = {}
    for line in (ROOT / "tests/quality_cases.txt").read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        code, raw, right, wrong, _, _ = line.split("|")
        slug = code.lower()
        if slug not in REVISIONS:
            continue
        existing = {" ".join(v.split()) for v, t in problem.private_cases(slug)}
        existing.update(" ".join(v.split()) for v, t, e in problem.TASKS[slug][-1])
        if raw not in existing:
            assert slug not in proposals
            assert editorial.parse(slug, raw)[1] == right
            assert problem.check(raw, right, wrong, slug) != "accepted"
            proposals[slug] = (raw, right)
    assert proposals.keys() == REVISIONS
    return proposals


def mistaken(slug, raw, expected):
    parts = raw.split()
    if slug == "k04":
        # Separate counters accept crossings even when no prefix underflows.
        for a, b in ("()", "[]", "{}"):
            depth = 0
            for char in parts[0]:
                depth += (char == a) - (char == b)
                if depth < 0:
                    return "NO"
            if depth:
                return "NO"
        return "YES"
    n = int(parts[0])
    if slug == "a02" and n == 1:
        return "EMPTY"
    if slug == "t02" and n == 1:
        return "0"
    if slug == "d03" and n == 2:
        return parts[1]
    if slug in ("q07", "k07"):
        return bank.reference("K07" if slug == "q07" else "Q07", raw)
    if slug in ("b02", "b07"):
        positions = [i for i, x in enumerate(parts[2:]) if x == parts[1]]
        return str(positions[-1] if positions else -1)
    if slug == "g03" and parts[2] == parts[3]:
        return "NO"
    if slug == "g07":
        return str(int(expected) - 1)
    return expected


def test_deltas():
    proposals = proposal_inputs()
    for s in sorted(REVISIONS | FLAGGED):
        _, purpose, _, _, samples = problem.TASKS[s]
        hidden = problem.private_cases(s)

        def misses(rows):
            return sum(
                problem.check(v, t, mistaken(s, v, t), s) != "accepted" for v, t in rows
            )

        old = misses(hidden)
        new = misses(hidden + ([proposals[s]] if s in proposals else []))
        public = misses([(v, t) for v, t, _ in samples])
        print(s, public, old, new)
        if s in proposals:
            assert old == 0 and new == 1
            assert len(hidden) + len(samples) + 1 <= 12
        else:
            assert old > 0
        meta = bank.META[s]
        if s in FLAGGED:
            assert meta["difficulty"] == "Easy"
        if purpose == "delayed":
            parent = bank.META[meta["pre"].lower()]
            assert all(meta[k] == parent[k] for k in ("skill", "difficulty", "topic"))


def test_difficulty_oracles():
    count = 0

    def verify(code, raw, expected):
        nonlocal count
        bank.validate_input(code, raw)
        assert str(bank.reference(code, raw)) == str(expected)
        count += 1

    for n in range(8):
        for a in combinations_with_replacement((-1, 0, 1), n):
            for key in range(-2, 3):
                lo, hi = 0, n
                while lo < hi:
                    mid = (lo + hi) // 2
                    if a[mid] < key:
                        lo = mid + 1
                    else:
                        hi = mid
                for code in ("B02", "B07"):
                    verify(
                        code,
                        " ".join(map(str, [n, key, *a])),
                        lo if lo < n and a[lo] == key else -1,
                    )
    for n in range(1, 5):
        edges = list(combinations(range(n), 2))
        for mask in range(1 << len(edges)):
            pairs = [edge for i, edge in enumerate(edges) if mask >> i & 1]
            labels = list(range(n))
            for x, y in pairs:
                labels = [labels[x] if val == labels[y] else val for val in labels]
            suffix = " ".join(str(v) for pair in pairs for v in pair)
            for src in range(n):
                verify(
                    "G07",
                    f"{n} {len(pairs)} {src} " + suffix,
                    labels.count(labels[src]),
                )
                for dst in range(n):
                    verify(
                        "G03",
                        f"{n} {len(pairs)} {src} {dst} " + suffix,
                        "YES" if labels[src] == labels[dst] else "NO",
                    )
    for n in range(2, 8):
        for a in product((0, 1, 1000), repeat=n):
            x, y = 0, 0
            for i in range(2, n + 1):
                x, y = y, min(x + a[i - 2], y + a[i - 1])
            verify("D03", " ".join(map(str, [n, *a])), y)
    print("Independent difficulty comparisons", count)
