"""Phase 9 authoring bank. No fixtures or answers belong in the browser bundle."""

from collections import Counter, deque
from itertools import combinations, permutations
from functools import lru_cache
from math import comb

TOPICS = dict(
    zip(
        "ASLKTBQRGD",
        [
            "Arrays",
            "Strings",
            "Linked Lists",
            "Stacks",
            "Trees",
            "Searching and Sorting",
            "Queues",
            "Recursion",
            "Graphs",
            "Dynamic Programming",
        ],
    )
)
LEGACY = {"A04": "two-sum", "A05": "pair-difference", "A08": "pair-budget"}
# ID, label, matched skill, prerequisite, output, strategic prompt
ROWS = """A01|Maximum value|Extrema scan|-|Print the largest value.|Start with a real element. Would zero work for all negative values?
A02|Reverse in place|Two pointers|A01|Reverse in place and print the result.|Swap opposite ends until the pointers meet.
A03|Sorted check|Adjacent comparisons|A01|Print YES for nondecreasing order, otherwise NO.|Look for a strict drop between neighbours.
A04|Two Sum|Distinct positions|A01||Check for a complement before storing the current position.
A05|Pair Difference|Distinct positions|A04||Try both signs of the difference.
A06|Trapping rainwater|Boundary maxima|A02|Print total water units trapped between unit-width bars.|At each bar compare the smaller side maximum with its height.
A07|Minimum value|Extrema scan|A01|Print the smallest value.|Update the running candidate through the last position.
A08|Pair Budget|Distinct positions|A04||Look for an earlier cost before storing this one.
S01|Reverse a word|Character indexing|-|Print the word in reverse.|Start at the last valid index and stop after index zero.
S02|Count vowels|Character scan|S01|Count English vowels a e i o u in either case.|Compare a lower-case copy of each letter.
S03|Palindrome check|Mirror comparison|S01|Print YES if the word equals its reverse, otherwise NO.|Move inward while the two characters match.
S04|Anagram test|Frequency table|S02|Print YES if rearranging the first word gives the second, otherwise NO.|Increment counts for one word and decrement for the other.
S05|Longest unique segment|Sliding window|S04|Print the longest substring length without repeated letters.|Never move the left edge backwards when you meet an old duplicate.
S06|Minimum cover|Window counts|S05|Print the shortest substring length of the first word covering every letter of the second with multiplicity. Print -1 if impossible.|Expand until all counts suffice, then shrink while valid.
S07|Mirror label|Mirror comparison|S03|Print YES if the label reads the same in both directions, otherwise NO.|Check the innermost pair too.
S08|Inventory match|Frequency table|S04|Print YES if both inventories contain identical letter counts, otherwise NO.|Compare quantities for each symbol, including repeated ones.
L01|Count nodes|List traversal|-|Print the number of reachable nodes.|Advance once per node, stopping at null.
L02|Find a key|Pointer search|L01|Print the first zero-based position of the key or -1.|Check the current node before advancing.
L03|Insert at front|Head update|L01|Prepend the key and print the new list.|Point the new node to the old head before replacing it.
L04|Reverse a list|Pointer reversal|L03|Reverse all links and print the resulting list.|Save the next pointer before reversing each link.
L05|Find a cycle|Slow and fast pointers|L02|Print YES if a cycle exists, otherwise NO.|Advance at two speeds and check for a meeting after moving.
L06|Reverse complete groups|Group rewiring|L04|Reverse consecutive groups of k nodes. Leave an incomplete tail unchanged. Print the list.|Check that k nodes remain before changing links.
L07|Count matching nodes|List traversal|L01|Print the number of nodes equal to the key.|Keep walking after a match.
L08|Reverse a route|Pointer reversal|L04|Reverse the linked route and print stops from the new head.|The old head becomes a tail ending in null.
K01|Process stack commands|Last in first out|-|Remove the newest item on each removal.|The most recent surviving push is on top.
K02|Reverse a sequence|Push and pop|K01|Push the sequence then print all pops.|Pop until empty, retaining duplicates.
K03|Balance parentheses|Stack depth|K01|Use only ( and ). Print YES for a balanced sequence, otherwise NO.|Depth must stay nonnegative and finish at zero.
K04|Match mixed brackets|Nested order|K03|Print YES if (), [] and {} are correctly nested, otherwise NO.|Each closer must match the newest unmatched opener.
K05|Next greater element|Monotonic stack|K01|For each value print the first strictly larger value to its right, or -1.|Scan from the right and discard smaller or equal candidates.
K06|Largest histogram area|Stack boundaries|K05|Print the largest rectangular area under contiguous unit-width bars.|Keep increasing heights and flush remaining bars at the end.
K07|Undo commands|Last in first out|K01|Each removal undoes the most recent edit.|An undo consumes just one outstanding edit.
K08|Validate nested tags|Nested order|K04|Uppercase A B C open tags and lowercase a b c close their matching tags. Print YES for proper nesting, otherwise NO.|A closing tag must match the top tag, even if counts balance.
T01|Count nodes|Recursive base case|R01|Print the node count.|A missing child contributes zero. Combine both subtrees with the root.
T02|Count leaves|Tree structure|T01|Count nodes with no children.|Test both child pointers before counting a leaf.
T03|Find maximum depth|Recursive height|T01|Print the longest root-to-leaf path in nodes, or 0 for empty.|Use one plus the taller child height.
T04|Level order|Breadth-first traversal|Q01|Print real nodes in breadth-first order, left before right.|Enqueue only existing children, left first.
T05|Validate a search tree|Ancestor bounds|T03|Print YES for a strict binary search tree with no duplicate keys, otherwise NO.|Carry open lower and upper bounds from all ancestors.
T06|Tree diameter|Postorder state|T03|Print the longest simple path length in edges, or 0 for empty.|Track the sum of child heights at every node separately from returned height.
T07|Count internal nodes|Tree structure|T02|Print the number of nodes with at least one child.|Only nodes with neither child are leaves.
T08|Level sums|Breadth-first traversal|T04|Print one sum per level from root downward.|Process exactly the original queue size at each level.
B01|Linear search|First occurrence|A01|Print the first zero-based key position or -1.|Stop at the first match.
B02|Binary search|Binary search|B01|Use binary search to print the first zero-based key position or -1.|Retain the left half on equality and verify the final candidate.
B03|Insert into sorted prefix|Shifting|A03|Insert the last value into the sorted prefix and print the array.|Save the final value before shifting larger elements right.
B04|First and last position|Boundary search|B02|Print first and last zero-based key positions or -1 -1 if absent.|Find the first value at least the key and the first value greater.
B05|Merge intervals|Interval sweep|A03|Merge overlapping or touching closed intervals. Print endpoint pairs by increasing start.|Sort by start and extend the running end with a maximum.
B06|Count inversions|Merge counting|B03|Print the number of pairs i < j with a[i] > a[j].|During merge count remaining left elements only on a strict inversion.
B07|Search a sorted shelf|Binary search|B02|Find the first zero-based shelf position of the requested key or -1.|Keep the candidate when narrowing left on equality.
B08|Count occurrences|Boundary search|B04|Print the number of copies of the key.|Subtract the lower bound from the upper bound.
Q01|Process queue commands|First in first out|-|Serve the oldest item on each removal.|Add to the back and remove from the front.
Q02|First k arrivals|Queue order|Q01|Print the first k arrivals in order, or all if fewer.|Stop when k items have been taken or the queue empties.
Q03|Rotate a queue|Modular indexing|Q01|Move the front to the back k times and print final order.|For a nonempty queue reduce k modulo its length.
Q04|Bounded circular queue|Wraparound|Q03|Serve oldest first. Ignore arrivals when full.|Track size separately and wrap indices modulo capacity.
Q05|Queue using two stacks|Transfer order|K01|Implement FIFO with two stacks. Serve oldest first.|Transfer incoming items only when the outgoing stack is empty.
Q06|Sliding window maximum|Monotonic deque|Q03|Print each contiguous length-k window maximum in order.|Keep indices, expire old ones and maintain decreasing values.
Q07|Ticket counter|First in first out|Q01|Each removal serves the earliest waiting ticket.|Remove exactly one ticket per successful request.
Q08|Ring buffer simulator|Wraparound|Q04|Serve oldest first. If full, overwrite the oldest item on arrival.|On overwrite, advance the oldest position too.
R01|Sum a prefix|Recursive base case|-|Recursively sum the first k elements and print the sum.|An empty prefix sums to zero. Add the last included value.
R02|Digit sum|Decimal recursion|R01|Print the sum of decimal digits.|Peel off the last digit and recurse on the quotient.
R03|Reverse a word|Smaller interval|R01|Print the reversed word using recursion.|Process the suffix before printing the first character.
R04|Generate subsets|Include or exclude|R01|Print all subsets as ascending comma-separated values, one token each. Use _ for the empty set. Sort tokens lexicographically.|Branch on taking or skipping each member. Emit at the end.
R05|Unique permutations|Backtracking|R04|Print every distinct permutation once in lexicographic order.|Choose one available letter per level and restore its count.
R06|Place nonattacking queens|Pruning|R05|Print the number of arrangements of n nonattacking queens on an n by n board.|Place one queen per row and track columns and both diagonals.
R07|Count digits|Decimal recursion|R02|Print the decimal digit count. Zero has one digit.|Stop when the remaining number is below ten.
R08|Select team combinations|Include or exclude|R04|Print the number of ways to choose k distinct team members regardless of order.|Split by membership of the last person. Choosing none gives one team.
G01|Build adjacency lists|Adjacency representation|-|For each vertex in order print its degree followed by its neighbours in ascending order.|Insert both directions and keep isolated rows.
G02|Count vertex degrees|Edge accounting|G01|Print each degree in vertex order.|Each undirected edge contributes twice in total.
G03|Is a path possible?|Visited set|G01|Print YES if destination is reachable from source, otherwise NO.|Mark the source visited immediately.
G04|Shortest unweighted path|BFS layers|G03|Print the shortest distance in edges or -1 if unreachable.|Assign each neighbour its first distance when enqueued.
G05|Find connected components|Repeated traversal|G03|Print the number of connected components.|Start a traversal at every still-unvisited vertex.
G06|Order dependent tasks|Topological ordering|G05|Print the lexicographically smallest topological order or CYCLE if impossible.|Choose the smallest zero-indegree vertex and check the final count.
G07|Reachable stations|Visited set|G03|Print the number of stations reachable from source including itself.|Count each discovered station just once.
G08|Minimum transfers|BFS layers|G04|Print the minimum number of edges from source to destination or -1 if impossible.|Explore shorter routes first and ignore revisits.
D01|Fibonacci table|Base states|R01|Print Fibonacci F(n) with F(0)=0 and F(1)=1.|Each later state sums the two preceding terms.
D02|Climb stairs|Two prior states|D01|Count ordered ways to climb n steps taking 1 or 2 at a time. Count one empty way.|Partition by final step size.
D03|Minimum climbing cost|State transition|D02|Start on stair 0 or 1. Pay its cost when leaving a stair. Move 1 or 2 steps. Print minimum cost to reach n.|Reaching 0 or 1 costs zero. Compare both paid predecessors.
D04|Non-adjacent sum|Take or skip|D03|Print the maximum sum of a subset with no adjacent indices. Empty is allowed.|Compare skipping the last value with taking it and skipping its neighbour.
D05|Minimum coins|Unreachable state|D03|Print the fewest coins needed for target or -1 if impossible. Each denomination has unlimited copies.|Seed zero and only extend reachable totals.
D06|Edit distance|Two-dimensional state|S04|Print the minimum number of single-letter insertions, deletions and replacements to turn the first word into the second.|Initialize empty-prefix costs. Compare left, above and diagonal states.
D07|Tile a narrow strip|Two prior states|D02|Count tilings of a 2 by n rectangle with 2 by 1 dominoes in either orientation. Count one empty tiling.|A vertical domino covers one column, a horizontal pair covers two.
D08|Select spaced rewards|Take or skip|D04|Print the maximum total reward with no consecutive selections. Selecting none is allowed.|Keep best totals for the previous two prefixes."""
META = {}
for line in ROWS.splitlines():
    key, title, skill, pre, goal, tip = line.split("|")
    slug = LEGACY.get(key, key.lower())
    META[slug] = dict(
        code=key,
        title=title,
        skill=skill,
        pre=pre,
        goal=goal,
        tip=tip,
        topic=TOPICS[key[0]],
        difficulty=["Easy", "Medium", "Hard"]["EMH".index("EEEMMHEM"[int(key[2]) - 1])],
    )


# Input contracts and deterministic suites. The first two inputs are public.
def series(rows):
    return [str(len(a)) + "\n" + " ".join(map(str, a)) for a in rows]


def inputs(k):
    group = k[0]
    arrays = [
        [3, 1, 4, 1],
        [7],
        [],
        [-8, -2, -6],
        [2, 2, 3],
        [4, 3, 2, 1],
        [1, 3, 2, 7, 0],
        [0, 0],
        [-1000, 1000, -999],
    ]
    if k in ("S04", "S06", "S08", "D06"):
        return "Two lines, one word per line.", [
            v.replace(" ", "\n")
            for v in "ab ba;ab ac;_ _;_ abc;aa ab;abc _;abb bab;abc aabc;baaac aa;A a;kitten sitting".split(
                ";"
            )
        ]
    if group == "S" or k in ("R03", "R05", "K03", "K04", "K08"):
        cases = {
            "K03": "(()) (() )( _ () ()() ( ) ())( (())()",
            "K04": "([]) ([)] _ ) [] {}() ( (( {[]()} [} ()]",
            "K08": "ABba ABab _ a Aa BbCc AA AaAa ABCcba Cb AaB",
            "R05": "ab aab _ a aaa abc aba baa abcd Aa bcdb",
        }
        return (
            "One token of the specified symbols." if group == "K" else "One word.",
            cases.get(k, "level abcd _ a aa ab abba abca Aa eIOu bbcaabc ryt").split(),
        )
    if group == "T":
        trees = "4 2 7 null 3;5;_;1 null 2 null 3;8 4 10 2 9;1 1;0 -2 3 null -1;9 4 null 3 5 1 null null 6;3 1 5 0 2 4 7"
        return (
            "Read a token count then breadth-first values. Use null for missing children. Each real node takes left then right. Omitted children are null. Zero tokens means empty. Recall that recursive calls stop at a missing node.",
            series([t.split() if t != "_" else [] for t in trees.split(";")]),
        )
    if group == "G":
        directed = k == "G06"
        header = "n m" + (
            " source destination"
            if k in ("G03", "G04", "G08")
            else " source"
            if k == "G07"
            else ""
        )
        graphs = []
        for n, edges, s, t in [
            (4, "01 13 02", 0, 3),
            (3, "12", 0, 2),
            (1, "", 0, 0),
            (5, "", 1, 4),
            (4, "01 12 20", 0, 3),
            (5, "02 01 13 23 34", 0, 4),
            (4, "32 21 10", 3, 0),
            (3, "21 20", 1, 1),
            (6, "01 23 45", 2, 3),
        ]:
            pairs = edges.split()
            graphs.append(
                " ".join(map(str, [n, len(pairs), s, t][: len(header.split())]))
                + "".join("\n" + " ".join(p) for p in pairs)
            )
        return (
            f"Read {header}, then m "
            + (
                "directed edges u v (u before v)"
                if directed
                else "undirected edges u v"
            )
            + ". Vertices are 0 to n−1. Simple, possibly disconnected graph. Visit neighbours in ascending order. 1 ≤ n ≤ 60, 0 ≤ m ≤ 120.",
            graphs,
        )
    if k in ("K01", "K07", "Q01", "Q04", "Q05", "Q07", "Q08"):
        bounded = k in ("Q04", "Q08")
        cmds = [
            "2 3 0 4 0 0",
            "0 8 0 0",
            "",
            "1 2 3 0 0 0",
            "0",
            "5 5 0 0",
            "1 2 0 3 4 0 0 0",
            "6 7 8",
            "1 0 2 0 3 0",
        ]
        return (
            "Read n"
            + (" and capacity (1–60)" if bounded else "")
            + ", then n commands. Commands range from 0 to 1000. Positive values add items. Zero removes. Print each removed value or EMPTY for each failed removal.",
            [
                str(len(c.split())) + (f" {cap}" if bounded else "") + "\n" + c
                for c, cap in zip(cmds, [2, 1, 1, 1, 1, 2, 2, 3, 1])
            ],
        )
    if k == "B05":
        return "Read n then n pairs start end with start ≤ end.", series(
            [
                "1,4 2,5 7,8".split(),
                ["0,0"],
                [],
                ["1,9", "2,4"],
                ["4,6", "1,4"],
                ["2,2", "2,2"],
                ["-5,-2", "0,1", "-3,1"],
                ["4,5", "2,3", "0,1"],
            ]
        )
    if k in ("R02", "R07", "D01", "D02", "D07", "R06", "R04", "R08"):
        if k == "R08":
            return "Read n k with 0 ≤ k ≤ n ≤ 30.", [
                "4 2",
                "5 1",
                "0 0",
                "4 0",
                "3 3",
                "10 4",
                "6 2",
                "30 15",
            ]
        limit = 8 if k in ("R04", "R06") else 10**9 if k in ("R02", "R07") else 40
        return f"Read a single integer n, {int(k == 'R06')} ≤ n ≤ {limit}." + (
            " Members are numbered 1 through n." if k == "R04" else ""
        ), ["3", "4", "1", "2", "5", "6", "7", str(limit)] + (
            [] if k == "R06" else ["0"]
        ) + (["10203", "909"] if limit > 40 else [])
    if k in (
        "B01",
        "B02",
        "B04",
        "B07",
        "B08",
        "L02",
        "L03",
        "L05",
        "L06",
        "L07",
        "Q02",
        "Q03",
        "Q06",
        "R01",
        "D05",
    ):
        label = "key"
        if k == "D05":
            return "Read n target then n positive denominations. Target is 0–1000.", [
                "3 6\n1 3 4",
                "1 7\n2",
                "0 0",
                "0 5",
                "2 8\n4 5",
                "2 3\n4 7",
                "3 0\n2 3 5",
                "2 9\n2 5",
                "1 1000\n1",
            ]
        if k in ("B02", "B04", "B07", "B08"):
            arrays = list(map(sorted, arrays))
            label = "key for a nondecreasing sequence"
        if k in ("Q02", "Q03", "L06", "R01", "Q06"):
            label = (
                "k (0–1000)"
                if k in ("Q02", "Q03")
                else "k (1–60)"
                if k == "L06"
                else "k (0–n)"
                if k == "R01"
                else "k (1–n)"
            )
        params = {
            "L05": [1, -1, -1, 0, 2, -1, 3, 0, -1],
            "Q02": [2, 3, 0, 5, 0, 1, 3, 2, 1],
            "Q03": [2, 3, 1, 7, 0, 4, 2, 1, 1000],
            "L06": [2, 3, 1, 2, 4, 1, 3, 2, 2],
            "R01": [2, 1, 0, 3, 0, 4, 1, 2, 2],
            "Q06": [2, 1, 0, 2, 2, 4, 3, 1, 2],
        }.get(k, [1, 8, 7, -6, 2, 4, 0, 0, -999])
        if k == "Q06":
            arrays.append([4, 4, 1, 2])
            params.append(2)
        if k == "L05":
            arrays[1] = [9, 2]
            arrays.append([3])
            params.append(0)
            return (
                "Read n then the list, then a zero-based entry index for the tail link, or -1 for null.",
                [v + "\n" + str(t) for v, t in zip(series(arrays), params)],
            )
        if k in ("B04", "B08", "L07"):
            arrays.extend([[2, 2, 2], [1, 2, 2]])
            params.extend([2, 2])
        return f"Read n and {label}, then n integers.", [
            f"{len(a)} {t}\n" + " ".join(map(str, a))
            for a, t in zip(arrays, params)
            if k != "Q06" or a
        ]
    if k in ("A06", "K06", "D03", "D04", "D08"):
        arrays = [
            [2, 0, 2],
            [3, 1, 4, 2],
            [0, 0],
            [2, 2, 2],
            [4, 3, 2, 1],
            [1, 2, 3, 4],
            [5, 1, 1, 5],
            [2, 9, 1, 3],
            [0, 3, 0, 2, 0, 4],
        ]
        if k != "D03":
            arrays.extend([[], [7]])
    if k == "B03":
        arrays = [sorted(a[:-1]) + a[-1:] for a in arrays]
    minimum = 2 if k == "D03" else int(k in ("A01", "A07", "B03"))
    return f"Read n (at least {minimum}) then n " + (
        "nonnegative " if k in ("A06", "K06", "D03", "D04", "D08") else ""
    ) + "integers.", series([a for a in arrays if len(a) >= minimum])


def contract(k):
    fmt, raw = inputs(k)
    # Reserved variants have fresh inputs, including changed examples.
    fresh = {
        "A07": [
            "4 9 2 6 -1",
            "1 -4",
            "2 7 9",
            "3 -1 -5 -4",
            "2 3 3",
            "4 0 9 -1 -9",
            "3 1000 -1000 0",
        ],
        "S07": "kayak abbaX _ bb X abdcba xxaaax aaab Aa ABBA".split(),
        "S08": [
            "xy yx",
            "xx xy",
            "_ _",
            "B b",
            "xxy xyy",
            "abca caba",
            "abb ab",
            "_ bb",
            "ace eca",
        ],
        "L07": ["4 8 8 7 8 9", "0 3", "3 7 7 7 7", "1 -2 -2", "2 1 9 8", "3 0 0 2 0"],
        "L08": ["3 8 1 5", "1 9", "0", "2 7 6", "4 -1 3 3 4", "5 2 1 9 0 7"],
        "K07": ["4 7 1 0 0", "2 0 0", "0", "5 2 0 0 8 0", "3 6 6 0", "2 3 9"],
        "T07": ["3 6 2 9", "1 8", "0", "3 3 null 7", "4 4 1 null 2", "5 9 2 3 1 7"],
        "T08": [
            "4 3 4 8 2",
            "1 -9",
            "0",
            "3 1 null -9",
            "5 2 -2 2 3 5",
            "6 -5 4 2 null 1 3",
        ],
        "B07": [
            "4 8 1 2 8 8",
            "2 4 2 6",
            "0 8",
            "1 4 4",
            "1 6 4",
            "3 9 1 6 9",
            "3 0 0 0 2",
        ],
        "B08": [
            "4 1 1 1 1 2",
            "2 4 1 2",
            "0 4",
            "1 3 3",
            "4 2 0 1 2 2",
            "3 5 5 5 5",
            "4 -1 -2 -1 -1 1",
        ],
        "Q07": ["4 7 1 0 0", "2 0 0", "0", "5 2 0 0 8 0", "3 6 6 0", "2 3 9"],
        "Q08": [
            "5 2 3 4 5 0 0",
            "2 1 0 0",
            "0 1",
            "3 1 3 2 0",
            "7 2 7 0 2 3 0 0 0",
            "4 3 7 1 3 0",
        ],
        "R07": ["509", "7", "0", "10", "1000000000", "9001", "89", "10000"],
        "G07": [
            "4 2 0/0 1/1 3",
            "2 0 1",
            "1 0 0",
            "4 3 1/1 2/2 3/3 1",
            "3 1 0/1 2",
            "5 4 4/0 1/1 2/2 3/3 4",
        ],
        "G08": [
            "4 2 1 2/1 0/0 2",
            "2 0 0 1",
            "3 0 1 1",
            "4 4 0 3/0 1/0 2/1 3/2 3",
            "2 1 1 0/0 1",
            "5 4 0 4/0 1/1 2/2 3/3 4",
        ],
        "D07": "5 3 0 1 2 8 12 32 39".split(),
        "D08": [
            "4 2 8 5 6",
            "1 6",
            "0",
            "3 0 0 0",
            "4 7 3 4 5",
            "5 2 9 4 1 8",
            "2 1 8",
        ],
    }
    if k in fresh:
        raw = [v.replace("/", "\n") for v in fresh[k]]
        if k.startswith("T") or k == "L08":
            raw = [s.replace(" ", "\n", 1) for s in raw]
        if k == "S08":
            raw = [s.replace(" ", "\n") for s in raw]
    if k == "B05":
        raw = [x.replace(",", " ") for x in raw]
    if k.startswith("L"):
        fmt += " Values are given head to tail. Use the supplied Node helper."
    if k.startswith("S") or k in ("D06", "R03", "R05", "K03", "K04", "K08"):
        fmt += (
            " Use _ for an empty token on input or output. "
            + (
                "Use only the bracket or tag alphabet above."
                if k.startswith("K")
                else "ASCII letters, case sensitive unless stated."
            )
            + (" Length ≤ 6." if k == "R05" else " Length ≤ 60.")
        )
    elif k not in (
        "R02",
        "R04",
        "R06",
        "R07",
        "R08",
        "D01",
        "D02",
        "D07",
    ) and not k.startswith("G"):
        fmt += " Unless restricted above, 0 ≤ n ≤ 60 and integer values range from −1000 to 1000."
    fmt += " Separate output tokens by whitespace. Print EMPTY for no output."
    return fmt, [x.strip() + "\n" for x in raw]


def yes(b):
    return "YES" if b else "NO"


def tokens(a):
    return " ".join(map(str, a)) or "EMPTY"


def tree(raw):
    items = deque(raw.split())
    assert int(items.popleft()) == len(items)

    def node():
        if not items:
            return None
        v = items.popleft()
        return None if v == "null" else [int(v), None, None]

    root = node()
    q = deque([root] if root else [])
    while q:
        p = q.popleft()
        for i in (1, 2):
            p[i] = node()
            if p[i]:
                q.append(p[i])
    if items:
        raise ValueError("Unattached tree tokens")
    return root


def reference(k, raw):
    fields = raw.split()
    if k.startswith("S") or k in ("K03", "K04", "K08", "R03", "R05", "D06"):
        a, b = ([v if v != "_" else "" for v in fields] + [""])[:2]
        if k in ("S01", "R03"):
            return a[::-1] or "_"
        if k == "S02":
            return sum(v in "aeiou" for v in a.lower())
        if k in ("S03", "S07"):
            return yes(a == a[::-1])
        if k in ("S04", "S08"):
            return yes(sorted(a) == sorted(b))
        if k == "R05":
            return tokens(sorted({"".join(p) or "_" for p in permutations(a)}))
        if k == "D06":

            @lru_cache(None)
            def edit(i, j):
                if not i or not j:
                    return i + j
                return min(
                    edit(i - 1, j) + 1,
                    edit(i, j - 1) + 1,
                    edit(i - 1, j - 1) + (a[i - 1] != b[j - 1]),
                )

            return edit(len(a), len(b))
        if k.startswith("K"):
            pairs = ("Aa", "Bb", "Cc") if k == "K08" else ("()", "[]", "{}")
            for _ in range(len(a)):
                for p in pairs:
                    a = a.replace(p, "")
            return yes(not a)
        subs = [a[i:j] for i in range(len(a) + 1) for j in range(i, len(a) + 1)]
        if k == "S05":
            return max(len(s) for s in subs if len(set(s)) == len(s))
        return min((len(s) for s in subs if not Counter(b) - Counter(s)), default=-1)
    if k.startswith("T"):
        root = tree(raw)
        levels = []
        layer = [root] if root else []
        while layer:
            levels.append(layer)
            layer = [v for p in layer for v in p[1:] if v]
        nodes = sum(levels, [])
        leaves = sum(not any(v[1:]) for v in nodes)
        if k == "T01":
            return len(nodes)
        if k == "T02":
            return leaves
        if k == "T03":
            return len(levels)
        if k == "T04":
            return tokens(v[0] for v in nodes)
        if k == "T07":
            return len(nodes) - leaves
        if k == "T08":
            return tokens(sum(v[0] for v in row) for row in levels)

        def inorder(p):
            return inorder(p[1]) + [p[0]] + inorder(p[2]) if p else []

        if k == "T05":
            a = inorder(root)
            return yes(a == sorted(set(a)))

        def depth(p):
            return 1 + max(depth(p[1]), depth(p[2])) if p else 0

        return max((depth(v[1]) + depth(v[2]) for v in nodes), default=0)
    n, *a = map(int, fields)
    if k.startswith("G"):
        m = a.pop(0)
        s = a.pop(0) if k in ("G03", "G04", "G07", "G08") else 0
        t = a.pop(0) if k in ("G03", "G04", "G08") else 0
        assert len(a) == 2 * m
        edges = list(zip(a[::2], a[1::2]))
        if k == "G06":
            return next(
                (
                    tokens(p)
                    for p in permutations(range(n))
                    if all(p.index(u) < p.index(v) for u, v in edges)
                ),
                "CYCLE",
            )
        adj = [
            sorted(y for x, y in edges + [(v, u) for u, v in edges] if x == i)
            for i in range(n)
        ]
        if k == "G01":
            return tokens(tokens([len(r), *r]) for r in adj)
        if k == "G02":
            return tokens(map(len, adj))
        d = [
            [0 if i == j else 1 if j in adj[i] else n for j in range(n)]
            for i in range(n)
        ]
        for h in range(n):
            for i in range(n):
                for j in range(n):
                    d[i][j] = min(d[i][j], d[i][h] + d[h][j])
        if k == "G03":
            return yes(d[s][t] < n)
        if k == "G05":
            return sum(
                min(j for j in range(n) if r[j] < n) == i for i, r in enumerate(d)
            )
        if k == "G07":
            return sum(v < n for v in d[s])
        return d[s][t] if d[s][t] < n else -1
    if k == "R04":
        return tokens(
            sorted(
                ",".join(map(str, c)) or "_"
                for r in range(n + 1)
                for c in combinations(range(1, n + 1), r)
            )
        )
    if k == "R08":
        return comb(n, a[0])
    if k == "R06":
        return sum(
            len({i + x for i, x in enumerate(p)})
            == len({i - x for i, x in enumerate(p)})
            == n
            for p in permutations(range(n))
        )
    if k == "R02":
        return sum(map(int, str(n)))
    if k == "R07":
        return len(str(n))
    if k in ("D01", "D02", "D07"):
        x, y = 0, 1
        for _ in range(n):
            x, y = y, x + y
        return x if k == "D01" else y
    if k == "B05":
        out = []
        for l, r in sorted(zip(a[::2], a[1::2])):
            if out and l <= out[-1]:
                out[-1] = max(out[-1], r)
            else:
                out.extend([l, r])
        return tokens(out)
    if k == "L05":
        return yes(a[-1] >= 0)
    t = a.pop(0) if len(a) > n else None
    assert len(a) == n
    if k == "A01":
        return max(a)
    if k == "A07":
        return min(a)
    if k in ("A02", "K02", "L04", "L08"):
        return tokens(a[::-1])
    if k == "A03":
        return yes(a == sorted(a))
    if k == "A06":
        return sum(min(max(a[: i + 1]), max(a[i:])) - v for i, v in enumerate(a))
    if k == "L01":
        return n
    if k in ("B01", "B02", "B07", "L02"):
        return a.index(t) if t in a else -1
    if k == "L03":
        return tokens([t] + a)
    if k == "L06":
        return tokens(
            v
            for i in range(0, n, t)
            for v in (a[i : i + t][::-1] if i + t <= n else a[i:])
        )
    if k in ("L07", "B08"):
        return a.count(t)
    if k in ("K01", "K07", "Q01", "Q04", "Q05", "Q07", "Q08"):
        q = []
        out = []
        for v in a:
            if v == 0:
                out.append(q.pop(-1 if k.startswith("K") else 0) if q else "EMPTY")
            elif len(q) != t:
                q.append(v)
            elif k == "Q08":
                q = q[1:] + [v]
        return tokens(out)
    if k == "K05":
        return tokens(
            next((x for x in a[i + 1 :] if x > v), -1) for i, v in enumerate(a)
        )
    if k == "K06":
        return max(
            ((j - i) * min(a[i:j]) for i in range(n) for j in range(i + 1, n + 1)),
            default=0,
        )
    if k == "B03":
        return tokens(sorted(a))
    if k == "B04":
        return f"{a.index(t)} {n - 1 - a[::-1].index(t)}" if t in a else "-1 -1"
    if k == "B06":
        return sum(x > y for x, y in combinations(a, 2))
    if k == "Q02":
        return tokens(a[:t])
    if k == "Q03":
        return tokens(a[t % n :] + a[: t % n]) if n else "EMPTY"
    if k == "Q06":
        return tokens(max(a[i : i + t]) for i in range(n - t + 1))
    if k == "R01":
        return sum(a[:t])
    if k == "D03":

        def cost(i):
            return 0 if i >= n else a[i] + min(cost(i + 1), cost(i + 2))

        return min(cost(0), cost(1))
    if k in ("D04", "D08"):
        return max(
            sum(v for i, v in enumerate(a) if mask >> i & 1)
            for mask in range(1 << n)
            if not mask & (mask >> 1)
        )
    if k == "D05":
        seen = {0}
        for i in range(t + 1):
            if t in seen:
                return i
            seen = {x + y for x in seen for y in a if x + y <= t}
        return -1
    raise ValueError(k)


def validate_input(k, raw):
    """Fail closed on malformed author data before constructing the checker."""

    def require(ok):
        if not ok:
            raise ValueError("Invalid input for " + k)

    v = raw.split()
    require(v and len(raw.encode()) <= 4096)
    if k.startswith("S") or k in ("R03", "R05", "K03", "K04", "K08", "D06"):
        require(len(v) == (2 if k in ("S04", "S06", "S08", "D06") else 1))
        alphabet = {"K03": "()", "K04": "()[]{}", "K08": "ABCabc"}.get(k)
        for w in v:
            require(len(w) <= (6 if k == "R05" else 60))
            require(
                w == "_"
                or (
                    set(w) <= set(alphabet) if alphabet else w.isascii() and w.isalpha()
                )
            )
        return
    n = int(v[0])
    if k.startswith("T"):
        require(0 <= n <= 60 and n == len(v) - 1 and (not n or v[1] != "null"))
        require(all(x == "null" or abs(int(x)) <= 1000 for x in v[1:]))
        tree(raw)
        return
    a = list(map(int, v[1:]))
    if k.startswith("G"):
        headers = 2 if k in ("G03", "G04", "G08") else int(k == "G07")
        require(
            1 <= n <= 60 and a and 0 <= a[0] <= 120 and len(a) == 1 + headers + 2 * a[0]
        )
        require(all(0 <= x < n for x in a[1:]))
        edges = a[1 + headers :]
        pairs = [
            (x, y) if k == "G06" else tuple(sorted((x, y)))
            for x, y in zip(edges[::2], edges[1::2])
        ]
        require(len(set(pairs)) == len(pairs) and all(x != y for x, y in pairs))
        return
    if k in ("R02", "R07", "D01", "D02", "D07", "R04", "R06"):
        limit = 8 if k in ("R04", "R06") else 10**9 if k in ("R02", "R07") else 40
        require(not a and int(k == "R06") <= n <= limit)
        return
    if k == "R08":
        require(len(a) == 1 and 0 <= a[0] <= n <= 30)
        return
    require(0 <= n <= 60 and all(abs(x) <= 1000 for x in a))
    if k == "B05":
        require(len(a) == n * 2 and all(x <= y for x, y in zip(a[::2], a[1::2])))
        return
    if k == "L05":
        require(len(a) == n + 1 and -1 <= a[-1] < n)
        return
    if k in (
        "B01",
        "B02",
        "B04",
        "B07",
        "B08",
        "L02",
        "L03",
        "L06",
        "L07",
        "Q02",
        "Q03",
        "Q04",
        "Q06",
        "Q08",
        "R01",
        "D05",
    ):
        require(len(a) == n + 1)
        t = a.pop(0)
        if k in ("B02", "B04", "B07", "B08"):
            require(a == sorted(a))
        if k in ("L06", "Q04", "Q08"):
            require(1 <= t <= 60)
        if k in ("Q02", "Q03", "D05"):
            require(t >= 0)
        if k in ("R01", "Q06"):
            require(int(k == "Q06") <= t <= n)
    require(len(a) == n)
    if k in ("A01", "A07", "B03"):
        require(n >= 1)
    if k == "B03":
        require(sorted(a[:-1]) == a[:-1])
    if k == "D03":
        require(n >= 2)
    if k == "D05":
        require(all(x > 0 for x in a))
    if k in (
        "A06",
        "D03",
        "D04",
        "D08",
        "K06",
        "K01",
        "K07",
        "Q01",
        "Q04",
        "Q05",
        "Q07",
        "Q08",
    ):
        require(all(x >= 0 for x in a))


def build():
    tasks = {}
    private = {}
    for slug, m in META.items():
        k = m["code"]
        if k in LEGACY:
            continue
        fmt, inputs_ = contract(k)
        for raw in inputs_:
            validate_input(k, raw)
        rows = [(v, str(reference(k, v))) for v in inputs_]
        if not 6 <= len(rows) <= 12 or len(set(inputs_)) != len(rows):
            raise ValueError(k)
        purpose = {"7": "delayed", "8": "transfer"}.get(k[-1], "direct")
        tasks[slug] = (
            m["title"],
            purpose,
            slug,
            m["goal"] + " " + fmt,
            [(v, e, e) for v, e in rows[:2]],
        )
        private[slug] = rows[2:]
    return tasks, private


# Only identify observable signatures. A single match is not a diagnosis.
SIGNALS = {
    "zero_baseline": "Compare against an actual value before updating the running best.",
    "strict_order": "Check whether equality is allowed between adjacent elements.",
    "case_fold": "Try counting uppercase vowels as well as lowercase ones.",
    "counts": "Compare frequencies, not just the set of letters present.",
    "opposite_end": "Trace two arrivals followed by one removal. Which end should leave first?",
    "last_match": "A later match must not replace the first occurrence.",
    "edge_height": "Count nodes along the path, including the root.",
    "empty_choice": "Remember the one way to select nothing or fill a zero-length prefix.",
    "visit_source": "Mark the starting vertex even before traversing an edge.",
    "equal_pairs": "Equal values are not strict inversions.",
    "missing_zero": "Zero has a decimal representation of one digit.",
    "count_nodes": "A path of one edge visits two nodes. Check the requested distance unit.",
    "non_strict": "Equal values do not qualify as greater.",
    "empty_result": "Use the specified placeholder for an empty result.",
    "partial_group": "Trace the final group before reversing. Is it complete?",
    "last_only": "A match does not end a frequency count.",
    "no_overlap": "Trace the previous selection before adding the next reward.",
}


def wrong_variant(k, raw):
    v = raw.split()
    if k in ("S04", "S08"):
        return "counts", yes(set(v[0]) == set(v[1]))
    if k == "S02":
        return "case_fold", sum(x in "aeiou" for x in v[0])
    if k.startswith("T"):
        if k == "T03":
            return "edge_height", max(0, reference(k, raw) - 1)
        return None, None
    if k.startswith("S") or k in ("K03", "K04", "K08", "R03", "R05", "D06"):
        return None, None
    n, *a = map(int, v)
    if k in ("A01", "A07"):
        return "zero_baseline", (max if k == "A01" else min)(a + [0])
    if k == "A03":
        return "strict_order", yes(all(x < y for x, y in zip(a, a[1:])))
    if k in ("K01", "K07", "Q01", "Q05", "Q07"):
        return "opposite_end", reference("Q01" if k.startswith("K") else "K01", raw)
    if k in ("B01", "B02", "B07", "L02"):
        t, *a = a
        if t in a:
            return "last_match", n - 1 - a[::-1].index(t)
    if k in ("D02", "D07", "R08", "R07") and n == 0:
        return ("missing_zero" if k == "R07" else "empty_choice"), 0
    if k == "G07":
        return "visit_source", reference(k, raw) - 1
    if k in ("G04", "G08") and reference(k, raw) >= 0:
        return "count_nodes", reference(k, raw) + 1
    if k == "B06":
        return "equal_pairs", sum(x >= y for x, y in combinations(a, 2))
    if k == "K05":
        return "non_strict", tokens(
            next((x for x in a[i + 1 :] if x >= v), -1) for i, v in enumerate(a)
        )
    if k == "L06":
        t, *a = a
        return "partial_group", tokens(
            x for i in range(0, n, t) for x in a[i : i + t][::-1]
        )
    if k in ("L07", "B08"):
        return "last_only", int(a[0] in a[1:])
    if k in ("D04", "D08"):
        return "no_overlap", sum(a)
    return None, None


def assess(slug, raw, expected, out):
    if len(out) > 65536:
        return "output_limit"
    actual = " ".join(out.split())
    if actual == expected:
        return "accepted"
    if not actual and expected in ("EMPTY", "_"):
        return "empty_result"
    tag, answer = wrong_variant(META[slug]["code"], raw)
    return tag if tag and actual == str(answer) else "mismatch"


def tip(slug, tag):
    return SIGNALS.get(tag, META[slug]["tip"])


def starter(slug):
    k = META[slug]["code"]
    headers = "#include <iostream>\n#include <vector>\n#include <string>\n#include <algorithm>\n#include <queue>\n#include <stack>\nusing namespace std;\n"
    if k[0] == "L":
        param = k in ("L02", "L03", "L06", "L07")
        is_list = k in ("L03", "L04", "L06", "L08")
        setup = "cin >> n >> key;" if param else "cin >> n;"
        link = (
            "if (n && entry>=0) nodes.back().next=&nodes[entry];" if k == "L05" else ""
        )
        return (
            headers
            + """
struct Node { int value; Node* next; };
"""
            + ("Node*" if is_list else "string")
            + """ solve(Node* head, int key) {
    // Return """
            + (
                "the new head.\n    return head;"
                if is_list
                else 'the output as a string.\n    return "";'
            )
            + """
}
int main(){
    int n, key=0;
    """
            + setup
            + """
    vector<Node> nodes(n);
    for(int i=0;i<n;++i){
        cin >> nodes[i].value;
        nodes[i].next=i+1<n ? &nodes[i+1] : nullptr;
    }
    """
            + ("int entry; cin>>entry; " + link if link else "")
            + """
    auto result=solve(n ? &nodes[0] : nullptr,key);
    """
            + (
                """if(!result) cout<<"EMPTY";
    for(int i=0; result && i<n+"""
                + str(int(k == "L03"))
                + """; ++i){
        cout<<result->value<<" ";
        result=result->next;
    }
    if(result) cout<<"LOOP";"""
                if is_list
                else "cout<<result;"
            )
            + "\n}\n"
        )
    return (
        headers
        + "\nint main() {\n    // "
        + META[slug]["goal"]
        + "\n    return 0;\n}\n"
    )
