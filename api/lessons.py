"""Authored mini-exercises. No student input, grader fixtures or model calls."""

from functools import lru_cache

# Each warm-up uses a separate example from the graded task.
GUIDES = {
    "b02": (
        "First occurrence",
        "Read positions from zero. When several values match, the smallest matching index wins.",
        "In [1, 4, 4, 4, 8], where does 4 first appear?",
        ["0", "1", "3"],
        1,
        "Index 1 holds the first 4. Finding another 4 farther right would not settle the question.",
        "Use the sorted order to eliminate a block of positions at each comparison.",
    ),
    "b07": (
        "Search boundaries",
        "A sorted shelf may contain several copies of a book. Think about the earliest place its number could fit.",
        "The shelf holds [3, 6, 6, 9]. You find 6 at position 2. Which position still needs checking?",
        ["1", "3", "None"],
        0,
        "The previous position may hold an earlier copy. Positions to the right cannot improve this answer.",
        "Keep a possible first match as a boundary while checking earlier shelves.",
    ),
    "g03": (
        "Undirected neighbours",
        "An edge connects its endpoints in both directions. A route can use several edges.",
        "The edges are 0–2, 1–2 and 1–3. Which vertices directly touch 2?",
        ["0 only", "0 and 3", "0 and 1"],
        2,
        "Both edges containing 2 count. Vertex 3 requires another hop.",
        "Start at the source. Keep a queue of discovered vertices that still need exploring.",
    ),
    "g07": (
        "Count each station once",
        "A cycle can bring you back to a station you have already counted. The starting station counts too.",
        "You travel 4 → 2 → 1 → 4. How many distinct stations did you visit?",
        ["4", "3", "2"],
        1,
        "The second visit to 4 adds nothing. Count stations when you first discover them.",
        "Explore the entire connected component. Several routes can lead to the same station.",
    ),
    "d03": (
        "Two ways to arrive",
        "A move can cover one or two stairs. The fee belongs to the stair you leave, even when the next move skips a stair.",
        "From which stairs can you reach position 5 in one move?",
        ["3 and 4", "4 and 5", "2 and 3"],
        0,
        "A two-step move starts at 3. A one-step move starts at 4. You pay only the departure fee.",
        "Record the cheapest cost of reaching each position. The top lies one position beyond the last fee.",
    ),
}
SEARCH = """lo ← 0, hi ← length
while lo < hi:
    mid ← lo + floor((hi − lo) / 2)
    if value[mid] < key: lo ← mid + 1
    otherwise: hi ← mid
if lo < length and value[lo] = key: return lo
return −1"""
GRAPH = """mark source and enqueue it
while queue is not empty:
    u ← dequeue front
    for each neighbour v of u:
        if v is unmarked:
            mark v and enqueue it"""
STAIRS = """best[0] ← 0, best[1] ← 0
for i from 2 through n:
    one ← best[i−1] + fee[i−1]
    two ← best[i−2] + fee[i−2]
    best[i] ← min(one, two)
return best[n]"""


def search(name, a, key):
    lo, hi = 0, len(a)
    frames = []
    while lo < hi:
        mid = (lo + hi) // 2
        less = a[mid] < key
        reason = (
            f"{a[mid]} is below {key}. Move low to {mid + 1}."
            if less
            else f"{a[mid]} matches. Keep {mid} as a candidate and check earlier positions."
            if a[mid] == key
            else f"{a[mid]} exceeds {key}. Move high to {mid}."
        )
        frames.append(dict(lo=lo, hi=hi, mid=mid, note=reason))
        if less:
            lo = mid + 1
        else:
            hi = mid
    result = lo if lo < len(a) and a[lo] == key else -1
    frames.append(
        dict(
            lo=lo,
            hi=hi,
            mid=result,
            note=f"First match at index {result}."
            if result >= 0
            else "No matching value at the boundary. Return −1.",
        )
    )
    return dict(name=name, values=a, target=key, frames=frames)


def graph(name, edges, start, target):
    visited = [start]
    queue = [start]

    def frame(node, note):
        return dict(node=node, visited=visited.copy(), queue=queue.copy(), note=note)

    frames = [frame(start, f"Mark {start} and add it to the queue.")]
    while queue:
        u = queue.pop(0)
        added = []
        for v in sorted(b if a == u else a for a, b in edges if u in (a, b)):
            if v not in visited:
                visited.append(v)
                queue.append(v)
                added.append(v)
        frames.append(
            frame(
                u,
                f"Process {u}. "
                + (
                    "Discover " + ", ".join(map(str, added)) + "."
                    if added
                    else "No new neighbours."
                ),
            )
        )
    note = (
        f"Count {len(visited)} distinct stations, including {start}."
        if target is None
        else f"Reached {target}. Return YES."
        if target in visited
        else f"Queue empty without reaching {target}. Return NO."
    )
    frames.append(frame(None, note))
    return dict(name=name, edges=edges, start=start, target=target, frames=frames)


def stairs(name, fees):
    best = [0, 0]
    frames = [
        dict(
            best=best.copy(),
            note="Starting on stair 0 or 1 is free. Neither departure fee has been paid yet.",
        )
    ]
    for i in range(2, len(fees) + 1):
        one, two = best[-1] + fees[i - 1], best[-2] + fees[i - 2]
        best.append(min(one, two))
        frames.append(
            dict(
                best=best.copy(),
                note=f"Reach {i} for min({best[i - 1]} + {fees[i - 1]}, {best[i - 2]} + {fees[i - 2]}) = {best[i]}."
                + (" This is the top." if i == len(fees) else ""),
            )
        )
    return dict(name=name, values=fees, frames=frames)


@lru_cache(maxsize=15)
def guide(slug, level):
    if slug not in GUIDES or level not in (1, 2, 3):
        return None
    title, intro, question, choices, correct, explanation, strategy = GUIDES[slug]
    data = dict(
        title=title,
        intro=intro,
        question=question,
        choices=choices,
        correct=correct,
        explanation=explanation,
    )
    if level < 2:
        return data
    if slug.startswith("b"):
        a, key = (
            ([2, 5, 5, 5, 8, 13], 5) if slug == "b02" else ([3, 7, 10, 14, 14, 19], 14)
        )
        data.update(
            kind="search",
            cases=[
                search("Duplicates", a, key),
                search("Missing", a, 6),
                search("Past end", a, 25),
                search("Empty", [], key),
            ],
        )
        code = SEARCH
        cost = "O(log n) comparisons and O(1) extra space. Check the boundary before reading it."
    elif slug.startswith("g"):
        target = 5 if slug == "g03" else None
        edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]
        data.update(
            kind="graph",
            cases=[
                graph("Connected", edges + [[4, 5]], 0, target),
                graph("Split", edges, 0, target),
                graph("Isolated", edges, 5, target),
            ],
        )
        code = GRAPH + (
            "\nreturn YES if destination is marked, else NO"
            if target is not None
            else "\nreturn the number of marked stations"
        )
        cost = "O(V + E) traversal with adjacency lists and O(V) extra space. Visit neighbours in ascending order."
    else:
        data.update(
            kind="stairs",
            cases=[
                stairs("Cheapest path", [6, 2, 7, 3, 8]),
                stairs("Two stairs", [12, 5]),
                stairs("Tie", [4, 4, 0, 4]),
            ],
        )
        code = STAIRS
        cost = "O(n) time. The table uses O(n) space, or keep just the last two costs for O(1) extra space."
    data["strategy"] = strategy
    if level == 3:
        data.update(code=code, cost=cost)
    return data
