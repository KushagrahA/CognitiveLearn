"""Small, public traces. These use no classroom fixtures or submissions."""


def frame(values, active, note, labels=None):
    return {
        "items": [str(v) for v in values],
        "active": active,
        "note": note,
        "labels": labels or list(range(len(values))),
    }


def array(a):
    return [
        frame(a, i, f"Index {i} holds {v}. The running sum is {sum(a[: i + 1])}.")
        for i, v in enumerate(a)
    ]


def string(s):
    result = []
    for i in range((len(s) + 1) // 2):
        j = len(s) - 1 - i
        match = s[i] == s[j]
        result.append(
            frame(
                s,
                [i, j],
                f"Compare positions {i} and {j}. "
                + (
                    "They differ, so this is not a palindrome."
                    if not match
                    else "All pairs match. This is a palindrome."
                    if j - i <= 1
                    else "They match. Move both pointers inward."
                ),
            )
        )
        if not match:
            break
    return result


def sort(data):
    a = list(data)
    frames = [frame(a, 0, "Treat the first value as a sorted group of one.")]
    for i in range(1, len(a)):
        x = a.pop(i)
        j = i
        while j and a[j - 1] > x:
            j -= 1
        a.insert(j, x)
        frames.append(
            frame(
                a,
                j,
                f"Insert {x} at index {j}. Shift {i - j} larger values right. The first {i + 1} values are sorted.",
            )
        )
    return frames


def links(a):
    return [
        frame(
            a,
            i,
            f"Read {x}. "
            + (
                f"Follow its link to {a[i + 1]}."
                if i + 1 < len(a)
                else "The next link is null. Stop here."
            ),
            [
                "Head" if k == 0 else "Tail" if k == len(a) - 1 else ""
                for k in range(len(a))
            ],
        )
        for i, x in enumerate(a)
    ]


def counts(s):
    keys = list(dict.fromkeys(s))
    return [
        frame(
            [s[: i + 1].count(k) for k in keys],
            keys.index(x),
            f"Read {x} at index {i}. Increase the count for {x} to {s[: i + 1].count(x)}.",
            keys,
        )
        for i, x in enumerate(s)
    ]


def removal(a):
    return [
        frame(
            a, -1, "Add each item from left to right. The first item is at the front."
        ),
        frame(a, len(a) - 1, f"A stack removes {a[-1]} first. It arrived last."),
        frame(
            a,
            0,
            f"With the same starting items, a queue removes {a[0]} first. It arrived first.",
        ),
    ]


def recursion(n):
    import math

    return [
        frame(
            [str(k) + "!" for k in range(n, i - 1, -1)],
            n - i,
            f"{i}! needs {i} × {i - 1}! Save this call and solve the smaller one."
            if i
            else "0! is 1. Return without another call.",
        )
        for i in range(n, -1, -1)
    ] + [
        frame(
            [str(k) + "!" for k in range(n, i, -1)] + [math.factorial(i)],
            n - i,
            f"Return {i} × {math.factorial(i - 1)} = {math.factorial(i)} for {i}!.",
        )
        for i in range(1, n + 1)
    ]


def tree(order):
    return [
        {
            "tree": True,
            "active": x,
            "seen": order[: i + 1],
            "note": f"Visit {x}. The traversal so far is "
            + " → ".join(order[: i + 1])
            + ".",
        }
        for i, x in enumerate(order)
    ]


def lessons(originals):
    rows = []

    def add(key, name, intro, goal, trace, cases, code, cost):
        rows.append(
            {
                "kind": key,
                "name": name,
                "title": goal,
                "intro": intro,
                "strategy": intro,
                "cases": [
                    {"name": title, "frames": trace(a), "goal": goal.format(a)}
                    for title, a in cases
                ],
                "code": code,
                "cost": cost,
            }
        )

    add(
        "arrays",
        "Arrays",
        "An array stores values in order. Count positions from zero and add each value once to find the total.",
        "Add the highlighted values",
        array,
        [
            ("Running sum", [4, 2, 7, 1]),
            ("Negative values", [6, -3, 2]),
            ("Repeated values", [5, 5, 0, 1]),
        ],
        "total ← 0\nfor each value in array:\n    total ← total + value\nreturn total",
        "O(n) time · O(1) extra space",
    )
    add(
        "strings",
        "Strings",
        "A palindrome reads the same in either direction. Compare the outer characters, then work toward the middle.",
        "Does this read the same backwards?",
        string,
        [("Odd length", "RADAR"), ("Even length", "NOON"), ("Mismatch", "ROPE")],
        "left ← 0, right ← length − 1\nwhile left < right:\n    if s[left] ≠ s[right]: return false\n    left ← left + 1\n    right ← right − 1\nreturn true",
        "O(n) time · O(1) extra space",
    )
    add(
        "sorting",
        "Sorting",
        "Insertion sort grows a sorted prefix. Insert the next value just after the last value no larger than it.",
        "Sort from smallest to largest",
        sort,
        [
            ("Mixed", [5, 2, 4, 1]),
            ("Already sorted", [1, 2, 3, 4]),
            ("Duplicates", [5, 2, 2, 3]),
        ],
        "for i from 1 to length − 1:\n    x ← a[i], j ← i\n    while j > 0 and a[j−1] > x:\n        a[j] ← a[j−1]\n        j ← j−1\n    a[j] ← x",
        "O(n²) worst-case time · O(1) extra space",
    )
    add(
        "links",
        "Linked lists",
        "Each node holds a value and a link to the next node. Start at the head and follow links until you reach null.",
        "Follow the links from the head",
        links,
        [
            ("Three nodes", [8, 3, 9]),
            ("Short list", [7, 2]),
            ("Equal values", [4, 4, 2, 4]),
        ],
        "node ← head\nwhile node ≠ null:\n    visit node.value\n    node ← node.next",
        "O(n) time · O(1) extra space",
    )
    add(
        "hash",
        "Hash maps",
        "A map stores a value for each distinct key. Use each letter as a key and count its appearances.",
        "Count letters in {}",
        counts,
        [("Repeated letters", "APPLE"), ("All distinct", "CODE"), ("One key", "AAA")],
        "counts ← empty map\nfor letter in word:\n    counts[letter] ← counts.get(letter, 0) + 1\nreturn counts",
        "O(n) expected time · O(k) space for k keys",
    )
    search, graph, dp = originals
    rows.append(
        dict(
            search,
            name="Binary search",
            intro="In a sorted array, compare the middle value with the target. Even after a match, search left for an earlier copy. High is the first excluded index.",
        )
    )
    add(
        "queue",
        "Stacks & queues",
        "A stack removes the newest item first, like a stack of plates. A queue removes the oldest first, like a line at a counter.",
        "Compare two ways to remove an item",
        removal,
        [("Letters", "ABCD"), ("Numbers", [9, 2, 4]), ("Two items", "XY")],
        "for item in input:\n    stack.push(item)\n    queue.enqueue(item)\nnewest ← stack.pop()\noldest ← queue.dequeue()",
        "O(n) to fill · O(1) per removal with linked ends",
    )
    rows.append(dict(graph, name="Graph traversal"))
    add(
        "recursion",
        "Recursion",
        "A recursive function calls itself with a smaller input. For factorial, multiply down to zero, then return the saved results.",
        "Evaluate {}! one call at a time",
        recursion,
        [("Three calls + base", 3), ("Two calls + base", 2), ("Four calls + base", 4)],
        "factorial(n):\n    if n = 0: return 1\n    return n × factorial(n−1)",
        "O(n) calls · O(n) stack space",
    )
    add(
        "trees",
        "Trees",
        "A binary tree has at most two children per node. Preorder visits the root before both subtrees, inorder between them and postorder after them.",
        "Visit the left subtree before the right",
        tree,
        [("Preorder", "ABDECFG"), ("Inorder", "DBEAFCG"), ("Postorder", "DEBFGCA")],
        "visit(node):\n    if node = null: return\n    process node here for preorder\n    visit(node.left)\n    process node here for inorder\n    visit(node.right)\n    process node here for postorder",
        "Choose one process line · O(n) time · O(height) call stack",
    )
    rows.append(
        dict(
            dp,
            name="Dynamic programming",
            intro=dp["intro"]
            + " Save the cheapest cost to reach each step so you can reuse it later.",
        )
    )
    return rows


def library():
    from problem import TASKS, bank, starter, stdin

    rows = []
    for slug, m in bank.META.items():
        code = m["code"]
        entry = {"id": code, "topic": m["topic"], "level": m["difficulty"]}
        rows.append(entry)
        if code[-1] in "78":
            _, name, text, raw, answer, hint = next(
                row.split("|")
                for row in variants.splitlines()
                if row.startswith(code + "|")
            )
            entry.update(
                name=name,
                text=text,
                samples=[[raw.replace(";", "\n"), answer]],
                hint=hint,
                variant=True,
                starter="#include <iostream>\nusing namespace std;\nint main() {\n    // Read the input and print the result.\n}\n",
            )
            continue
        name, purpose, _rule, text, samples = TASKS[slug]
        assert purpose == "direct"
        if code in ("A04", "A05"):
            text += " Read n and the target, then n integers. Print any two distinct zero-based indices separated by a space, or NONE if no pair exists."
        entry.update(
            name=name,
            text=text,
            samples=[[stdin(a, t).strip(), str(e)] for a, t, e in samples],
            hint=m["tip"],
            starter=starter(slug),
        )
    assert len(rows) == 80 and sum("variant" not in r for r in rows) == 60
    return rows


# Public replacements for assessment slots. Never import reserved prompts or tests.
variants = """A07|Coldest hour|Read a line of temperatures. Print the smallest reading.|8 6 -8 2 -4|-8|Start with the first temperature.
A08|Exact change|Read a target then a line of coin values. Print YES if two different coins sum to it, otherwise NO.|17;8 6 9 3|YES|Check for the complement before adding the coin.
S07|Mirror digits|Print YES if the input string of digits reads the same backwards, otherwise NO.|83138|YES|Compare outer digits first.
S08|Scrambled codes|Read two codes on separate lines. Print YES if their case-sensitive character counts match, otherwise NO.|PPQZX;QXPZZ|NO|Check repeated symbols too.
L07|Count stops|Read a key then a line of linked stops in traversal order. Print how often the key appears.|11;11 12 11 7 11|3|Continue after a match.
L08|Reverse trail|Read a line of stops. Build a linked list, reverse its links and print the new order.|13 9 5 7|7 5 9 13|Save the next node before reversing each link.
K07|Undo history|Read a string of capital letters and dashes. Each dash undoes the last remaining letter if any. Print the remaining word or EMPTY.|HID-E|HIE|Remove the newest letter first.
K08|Nested signals|A plus opens a group and a minus closes it. Print YES if all groups close in order without an unmatched minus, otherwise NO.|++--+-|YES|Never let the open count go negative.
T07|Branch count|Read a line of child counts for a rooted tree in level order. Print how many nodes have at least one child.|2 1 2 0 0 0|3|Count positive entries.
T08|Layer totals|Read a perfect binary tree in breadth-first order on one line. Print each level’s sum.|7 4 6 9 3 1 8|7 10 21|Level sizes double from 1.
B07|First train|Read a key then a line of sorted departures. Print its first zero-based index or -1.|16;9 11 16 16 18|2|Search left on a match.
B08|Equal scores|Read a score then a line of sorted scores. Print its frequency.|33;9 14 33 33 33 56|3|Subtract the lower boundary from the upper one.
Q07|Next caller|Read a sequence of capital letters and dashes. Letters join the queue. Each dash serves the oldest caller if present. Print the remaining queue or EMPTY.|AB-C-D|CD|Remove from the front.
Q08|Recent visits|Read a positive capacity and then a line of visits. Print only the most recent visits that fit, oldest first.|3;7 6 8 9 13|8 9 13|Remove the oldest when full.
R07|Parcel digits|Read a nonnegative integer in decimal without leading zeroes. Recursively count its digits.|9845612|7|Divide by ten until one digit remains.
R08|Committee count|Read n and k. Print the number of unordered groups of k people from n distinct people.|9 3|84|Split by including or excluding the last person.
G07|Connected rooms|Read n, m and a starting room, then m undirected edges. Rooms are numbered from 0. Count reachable rooms including the start.|6 3 2;2 5;1 5;0 4|3|Mark each room when first discovered.
G08|Shortest walk|Read n, m, start, end and then m undirected edges. Nodes are numbered from 0. Print minimum hops or -1.|6 4 1 4;1 5;5 2;2 4;0 1|3|Each breadth-first layer adds one hop.
D07|Path count|Read a length n. Count ordered ways to travel exactly n using moves of one or two. The empty path counts once.|13|377|Group paths by their final move.
D08|Rest days|Read a line of positive daily rewards. Print the maximum total without working consecutive days.|8 4 7 12 6|21|Compare skipping today with taking today after a rest day."""
