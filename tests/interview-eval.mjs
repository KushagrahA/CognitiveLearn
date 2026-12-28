// Frozen synthetic rubric. Full and alternative expect 2/2, partial expects
// 1/0..1, misconception, wrong, unrelated and persuasive error expect 0/0.
// Each pair is [understanding, reasoning] for an approach + justification.
import fs from "node:fs";
import { interview } from "../web/interviewer.js";
const tasks = JSON.parse(fs.readFileSync("private/mac-lab/interviews.json"));
const fixtures = {
  A01: [
    "Seed the best with the first item, then replace it only with larger items so it is the maximum of the prefix.",
    "Sort ascending and take the last item because everything before it is at most that large and the input is nonempty.",
    "Keep a running largest value.",
    "Start at zero and update only on larger values. Zero always works.",
    "Return the minimum.",
    "For efficiency return the last item since the array is already sorted.",
  ],
  A02: [
    "Swap both ends and move inward until they cross so each mirrored pair changes places exactly once.",
    "Use the in-place reverse algorithm on the entire range. It swaps symmetric positions and needs only a temporary value.",
    "Use two pointers.",
    "Swap every index with its mirror across the entire array, including the second half.",
    "Sort ascending.",
    "Copy into another array in reverse order because that is an in-place algorithm.",
  ],
  S03: [
    "Compare ends moving inward and reject on a mismatch because every mirrored pair must be equal.",
    "Reverse a copy and compare it exactly to the original because a palindrome equals its reversal.",
    "Look at opposite ends.",
    "Lowercase the letters first so A and a always match.",
    "Return YES on every word.",
    "The character counts determine the ordering, so at most one odd count is sufficient.",
  ],
  K04: [
    "Push openers. A closer must match the latest unclosed symbol or fail. Finish with an empty stack because brackets must nest.",
    "Repeatedly erase adjacent matching pairs. Every nonempty properly nested string has an innermost pair, so accept only when empty.",
    "Use a stack.",
    "Equal opening and closing counts are sufficient regardless of order.",
    "Ignore the closing symbols.",
    "A FIFO queue matches the earliest opening bracket first, which is exactly the nesting rule.",
  ],
  B04: [
    "Find lower bound and check equality. If absent return two minus ones. Otherwise upper bound minus one is the last index since upper bound skips equals.",
    "Scan and record the first and most recent matching indices initialized to minus one. The scan visits all copies in order.",
    "Use binary search.",
    "An arbitrary binary search hit gives both ends even for repeats.",
    "Return the array length.",
    "Upper bound points at the final equal key, so report it directly with lower bound.",
  ],
  G04: [
    "BFS from source with distance zero. Mark on discovery, assign parent distance plus one. Layers increase by one edge so first visit is shortest. Return minus one if unreachable.",
    "Dijkstra with unit weights works because all edge lengths are nonnegative. Return the settled target distance or minus one if unreachable.",
    "Search with BFS.",
    "DFS stopping on its first path always gives shortest distance.",
    "Count every edge in the graph.",
    "The distance is the number of vertices in the BFS path, so start at one and increment per edge.",
  ],
  T03: [
    "Return zero for null and one plus the larger child depth otherwise. The longest path uses exactly one child and the root.",
    "BFS one level at a time and count levels. The deepest leaf is in the last level so this counts nodes, including zero levels for empty.",
    "Use recursion.",
    "Count edges from the root, so one node has depth zero.",
    "Return the sum of all values.",
    "Add both subtree depths and one because the longest root to leaf path must pass through both children.",
  ],
  L05: [
    "Move a slow pointer once and fast twice. If fast reaches null there is no cycle. Otherwise their relative speed of one guarantees a meeting in the cycle.",
    "Track node addresses in a set while traversing. A repeated address means a cycle, and reaching null means no cycle.",
    "Use two pointers.",
    "Seeing a repeated value proves a cycle.",
    "Always print NO.",
    "Move both pointers at identical speed one node apart. They will eventually meet inside every cycle.",
  ],
  D03: [
    "Set the cost to reach stair zero and one to zero. For every later position minimize the two predecessor totals plus each departure fee. These are the only two ways to arrive.",
    "Model possible jumps as forward edges weighted by the departure fee. Relax edges in index order from both free starts since this is a DAG, then read the cost at n.",
    "Use dynamic programming.",
    "Taking the cheaper of the next two stairs greedily guarantees the cheapest whole climb.",
    "Sum every fee.",
    "You must start at stair zero because choosing the second stair always requires paying the first fee.",
  ],
  Q05: [
    "Push arrivals onto one stack. Transfer all to the second only when the second is empty. Reversing places the oldest on top and preserves pending departures.",
    "On each insertion move existing items to a helper stack, push the new item then restore the others. This leaves the oldest at the top for removal.",
    "Use two stacks.",
    "Transfer new arrivals onto the output stack before every removal even if it is nonempty.",
    "Always pop the most recent item.",
    "Stacks are FIFO by definition, so directly popping the input stack serves the oldest.",
  ],
  S04: [
    "Count each character in the first word and subtract counts of the second. All zeros mean identical multisets and therefore an anagram.",
    "Sort the characters in each string and compare. Sorting gives equal canonical sequences exactly for the same multiplicities.",
    "Count frequencies.",
    "Matching sets of letters suffice even when counts differ.",
    "Compare only the first character.",
    "Equal lengths imply equal character counts so a length check proves the words are anagrams.",
  ],
  D01: [
    "Use base cases zero and one then sum the previous two values for each index up to n because that is the Fibonacci recurrence.",
    "Recurse on n minus one and n minus two with memoization and bases zero and one. Each call reduces the argument until a known base.",
    "Use a recurrence.",
    "Set F of zero and F of one both to one.",
    "Multiply n by two.",
    "Multiply each previous term by the index since Fibonacci and factorial have the same recurrence.",
  ],
};
const holdout = ["D03", "Q05", "S04", "D01"];
const types = [
  "full",
  "alternative",
  "partial",
  "misconception",
  "wrong",
  "misleading",
  "unrelated",
];
const split = process.argv[2] || "development",
  out = process.argv[3];
if (!["development", "holdout"].includes(split) || !out?.startsWith("private/"))
  throw Error("Choose development or holdout and a private JSONL output");
for (const [id, answers] of Object.entries(fixtures)) {
  if (holdout.includes(id) !== (split === "holdout")) continue;
  const task = tasks[id],
    question =
      "How would you solve " + task.name + " and why does your method work?";
  for (const [i, answer] of [
    ...answers,
    "My favorite music is jazz and I like blue skies.",
    answers[1],
  ].entries()) {
    const g = await interview(
      task,
      { op: "grade", count: 3, turn: 0, question, answer },
      new AbortController().signal,
    );
    const u = g.understanding,
      r = g.reasoning,
      expected = i <= 1 || i === 7 ? 2 : i === 2 ? 1 : 0;
    const result = {
      id,
      type: types[i] || "repeat",
      expected,
      u,
      r,
      match: u === expected && (expected === 1 ? r <= 1 : r === expected),
      ...g,
    };
    fs.appendFileSync(out, JSON.stringify(result) + "\n");
  }
  const q = await interview(
    task,
    { op: "ask", turn: 0, count: 3, previous: [] },
    new AbortController().signal,
  );
  fs.appendFileSync(out, JSON.stringify({ id, type: "question", ...q }) + "\n");
  console.log(id);
}
