import re
import bank

START = """#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    long long target;
    cin >> n >> target;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;

    // Print two distinct indices or NONE.
    cout << "NONE";
}
"""
BUG = START.replace(
    "    // Print two distinct indices or NONE.",
    """    for (int i = 0; i < n; ++i) {
        for (int j = i; j < n; ++j) {
            if (a[i] + a[j] == target) {
                cout << i << " " << j;
                return 0;
            }
        }
    }""",
)
FIX = BUG.replace("j = i;", "j = i + 1;")
HINTS = [
    "Trace the first comparison. Which positions do i and j refer to?",
    "Equal values are allowed. The two positions must be different.",
    "For a nested loop, start j at i + 1. For a faster search, check earlier values before storing the current one.",
]
SAMPLES = [([3, 4, 5], 6, "NONE"), ([2, 7, 11, 15], 9, "0 1"), ([3, 3], 6, "0 1")]
PRIVATE = [
    ([], 0),
    ([3], 6),
    ([-5, 9, 2], -3),
    ([1, 4, 2, 3], 5),
    ([-(10**9), 10**9], 0),
    ([1, 2, 3], 9),
]


def exists(values, target, rule="sum"):
    seen = set()
    for x in values:
        partners = (x + target, x - target) if rule == "gap" else (target - x,)
        if any(v in seen for v in partners):
            return True
        seen.add(x)
    return False


def check(values, target, output, rule="sum"):
    if rule in NEW:
        return bank.assess(rule, values, target, output)
    if rule == "mean":
        target *= 2
    if len(output) > 65536:
        return "output_limit"
    parts = output.split()
    if parts == ["NONE"]:
        return "missing_pair" if exists(values, target, rule) else "accepted"
    if len(parts) != 2 or any(not re.fullmatch(r"[+-]?[0-9]{1,10}", v) for v in parts):
        return "invalid_format"
    i, j = map(int, parts)
    if not (0 <= i < len(values) and 0 <= j < len(values)):
        return "invalid_index"
    if i == j:
        return "self_pair"
    actual = abs(values[i] - values[j]) if rule == "gap" else values[i] + values[j]
    return "accepted" if actual == target else "wrong_sum"


def stdin(a, t):
    if isinstance(a, str):
        return a
    return f"{len(a)} {t}\n" + " ".join(map(str, a)) + "\n"


def fixture(source, a, t):
    if isinstance(a, str):
        return None
    if source == START:
        return "NONE"
    if source not in (BUG, FIX):
        return None
    for i, x in enumerate(a):
        for j in range(i + (source == FIX), len(a)):
            if x + a[j] == t:
                return f"{i} {j}"
    return "NONE"


# All these tasks assess distinct positions at the same difficulty.
TASKS = {
    "two-sum": (
        "Two Sum",
        "direct",
        "sum",
        "Find two distinct positions whose values add up to the target.",
        SAMPLES,
    ),
    "pair-difference": (
        "Pair Difference",
        "direct",
        "gap",
        "Find two distinct positions whose absolute difference in value equals the target.",
        [([3, 4, 5], 0, "NONE"), ([8, 3, 2], 6, "0 2"), ([4, 4], 0, "0 1")],
    ),
    "pair-mean": (
        "Pair Mean",
        "direct",
        "mean",
        "Find two distinct positions whose exact arithmetic mean equals the target. Do not round.",
        [([4, 2, 5], 4, "NONE"), ([1, 7, 2], 4, "0 1"), ([-3, -3], -3, "0 1")],
    ),
    "pair-budget": (
        "Pair Budget",
        "transfer",
        "sum",
        "Choose two different items whose prices spend the exact budget. Return their positions.",
        [([5, 8, 9], 10, "NONE"), ([5, 5], 10, "0 1"), ([2, 8, 5], 7, "0 2")],
    ),
    "sensor-gap": (
        "Sensor Gap",
        "transfer",
        "gap",
        "Choose two distinct sensors whose readings differ by exactly the target, in either direction.",
        [([1, 4, 8], 0, "NONE"), ([6, 1, 4], 2, "0 2"), ([8, 8], 0, "0 1")],
    ),
    "balance": (
        "Balance Point",
        "delayed",
        "mean",
        "Choose two separate readings whose midpoint is exactly the given calibration target.",
        [([5, 1, 2], 5, "NONE"), ([-4, 6], 1, "0 1"), ([3, 3], 3, "0 1")],
    ),
    "relay": (
        "Relay Split",
        "delayed",
        "sum",
        "Choose two different runners whose recorded times total the target time.",
        [([8, 9, 4], 16, "NONE"), ([6, 6], 12, "0 1"), ([3, 4, 7], 10, "0 2")],
    ),
}


ORIGINAL = frozenset(TASKS)
NEW, SUITES = bank.build()
TASKS.update(NEW)


def starter(slug):
    return bank.starter(slug) if slug in NEW else START


def task_hints(slug):
    if slug in NEW:
        m = bank.META[slug]
        return [
            "Trace the first sample on paper. Record each change to the working state.",
            "Focus on " + m["skill"].lower() + ". Check the smallest allowed input.",
            m["tip"],
        ]
    rule = TASKS[slug][2]
    return [
        *HINTS[:2],
        {
            "sum": HINTS[2],
            "gap": "For each x, look for x + target or x − target among earlier positions.",
            "mean": "Look for 2 × target − x among earlier values. Use long long.",
        }[rule],
    ]


def private_cases(slug):
    if slug in NEW:
        return SUITES[slug]
    if slug == "two-sum":
        return PRIVATE
    if TASKS[slug][2] == "gap":
        return [
            ([], 0),
            ([2], 0),
            ([0, 1, 0], 0),
            ([-9, 6, 8], 17),
            ([1, 4, 7], 2),
            ([10**9, 0], 10**9),
        ]
    if TASKS[slug][2] == "mean":
        return [
            ([], 0),
            ([3], 3),
            ([-8, 2], -3),
            ([2, 3], 2),
            ([10**9, 10**9], 10**9),
            ([1, 9, 5, 5], 5),
        ]
    return [
        ([], 0),
        ([6], 12),
        ([1, 5, 4, 7], 8),
        ([0, 10**9], 10**9),
        ([0, 0], 0),
        ([1, 4, 6], 9),
    ]
