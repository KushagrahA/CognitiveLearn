"""Build the private Mac lab from authored examples and problem metadata."""

import base64
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

web = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(web.parent / "api"))
from lessons import GRAPH, SEARCH, STAIRS, graph, search, stairs

a = [1, 3, 6, 6, 9, 11]
edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]
data = [
    {
        "kind": "search",
        "title": "Find the first match",
        "intro": "Start at index zero. The middle element matches your target, but an earlier copy could still exist.",
        "question": "In [2, 3, 3, 8], which index holds the first 3?",
        "choices": ["0", "1", "2"],
        "correct": 1,
        "explanation": "The two copies sit at indices 1 and 2. We want the smaller index.",
        "strategy": "Watch the blue search range shrink. Predict the next midpoint before each step.",
        "cases": [
            search("Repeated value", a, 6),
            search("Missing value", a, 8),
            search("Beyond the end", a, 15),
        ],
        "code": SEARCH,
        "cost": "O(log n) time · O(1) extra space",
    },
    {
        "kind": "graph",
        "title": "Explore a network",
        "intro": "Breadth-first search visits nearby nodes before distant ones. Each new node joins the back of a queue.",
        "question": "The queue contains 2 then 4. You add 5. Which node leaves next?",
        "choices": ["2", "4", "5"],
        "correct": 0,
        "explanation": "Node 2 arrived first. The new queue will be 4, 5.",
        "strategy": "Start at 0 and try to reach 5. Watch what changes when the last edge disappears.",
        "cases": [
            graph("Bridge", edges + [[4, 5]], 0, 5),
            graph("No bridge", edges, 0, 5),
            graph("Shortcut", edges + [[2, 5]], 0, 5),
        ],
        "code": GRAPH + "\nreturn whether the target was marked",
        "cost": "O(V + E) time with adjacency lists · O(V) extra space",
    },
    {
        "kind": "stairs",
        "title": "Choose a cheaper climb",
        "intro": "Start on step 0 or 1 for free. Pay the current fee when you leave a step, moving one or two steps at a time.",
        "question": "With fees [8, 3], what is the minimum cost to reach step 2?",
        "choices": ["11", "8", "3"],
        "correct": 2,
        "explanation": "Start at step 1 and pay just 3 to reach the top.",
        "strategy": "Compare both ways to reach each position. Keep the cheaper total for the next decision.",
        "cases": [
            stairs("Short climb", [7, 4, 8, 2]),
            stairs("Free step", [3, 0, 9, 4, 6]),
            stairs("Equal fees", [5, 5, 5, 5]),
        ],
        "code": STAIRS,
        "cost": "O(n) time · O(n) table space",
    },
]
from topics import lessons, library

data = lessons(data)
out = web.parent / "private" / "mac-lab"
tasks = library()
external = json.loads((web / "open/neetcode.json").read_text())
drills = (web / "open/drills.txt").read_text().splitlines()
assert len(external) == len(drills) == len({t["path"] for t in external}) == 150
for item, exercise in zip(external, drills):
    assert item["path"].startswith("/problems/")
    item["text"] = exercise
hints = {t["id"]: t["text"] + " " + t["hint"] for t in tasks}
hints.update({d["kind"]: d["intro"] + " " + d["strategy"] for d in data})
hints.update({"nc" + str(i): t["text"] for i, t in enumerate(external)})
traces = (web / "open/trace-cases.txt").read_text().splitlines()
assert len(set(traces)) == len(traces) == len(external)
contexts = {
    t["id"]: {
        "name": t["name"],
        "text": t["text"],
        "case": "the first sample input "
        + t["samples"][0][0].replace("\n", " then ")[:100],
        "concept": t["hint"],
        "sampleResult": t["samples"][0][1][:160],
    }
    for t in tasks
}
# Use the same check as the learner saw, rather than a generic topic prompt.
checks = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {checks} from './checks.ts'; console.log(JSON.stringify(checks))",
        ],
        cwd=web / "open",
    )
)
assert len(checks) == len(data) == 11
for d, group in zip(data, checks):
    assert len(group) == 3
    for n, check in enumerate(group):
        contexts[d["kind"] + "-" + str(n)] = {
            "name": d["name"] + " · Check " + str(n + 1),
            "text": check["question"],
            "concept": check["feedback"][check["correct"]],
        }
contexts.update(
    {
        "nc" + str(i): {"name": d["name"], "text": d["text"], "case": traces[i]}
        for i, d in enumerate(external)
    }
)
assert len(contexts) == 263
out.mkdir(parents=True, exist_ok=True)
# Only already-public exercises and practice variants, never the assessment bank.
practice = [t for t in tasks if t.get("variant")] + [
    {**d, "id": f"nc{i}", "trace": traces[i]} for i, d in enumerate(external)
]
assert len(practice) == 170
(out / "practice.json").write_text(json.dumps(practice))
(out / "interviews.json").write_text(json.dumps(contexts))
with tempfile.TemporaryDirectory(dir=web) as tmp:
    p = Path(tmp)
    for f in ["index.html", "main.tsx", "style.css", "checks.ts", "Session.tsx", "Studio.tsx", "studio.css","Tide.tsx","practice.ts","Water.ts","water.css","tide.css"]:
        shutil.copy(web / "open" / f, p)
    (p / "examples.json").write_text(json.dumps(data))
    (p / "library.json").write_text(json.dumps(tasks))
    (p / "neetcode.json").write_text(json.dumps(external))
    subprocess.run(
        [
            web / "node_modules/.bin/tsc",
            "--noEmit",
            "--target",
            "es2022",
            "--module",
            "esnext",
            "--moduleResolution",
            "bundler",
            "--skipLibCheck",
            "--jsx",
            "react-jsx",
            "--resolveJsonModule",
            "--strict",
            "--types",
            "vite/client",
            "--ignoreConfig",
            "main.tsx",
        ],
        cwd=p,
        check=True,
    )
    subprocess.run(
        [web / "node_modules/.bin/vite", "build", "--base", "./"], cwd=p, check=True
    )
    assets = p / "dist/assets"
    js = next(assets.glob("*.js")).read_text()
    css = next(assets.glob("*.css")).read_text()
    assert "</script" not in js.lower() and "</style" not in css.lower()
    html = (
        (p / "index.html")
        .read_text()
        .replace(
            '<script type="module" src="/main.tsx"></script>',
            f'<style>{css}</style><script type="module">{js}</script>',
        )
    )
    (out / "index.html").write_text(html)

    def pin(s):
        return (
            "'sha256-"
            + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
            + "'"
        )

    csp = f"default-src 'none'; connect-src 'self'; img-src 'self'; font-src 'self'; script-src 'self' {pin(js)}; style-src {pin(css)}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    for asset in [
        "mark.svg",
        "northern-lake.png",
        "ui.woff2",
        "display-italic.woff2",
        "display-normal.woff2",
    ]:
        shutil.copy(web / "open/art" / asset, out)
    shutil.copy(web / "open/pcm.js", out)
    (out / "_headers").write_text(
        f"Content-Security-Policy: {csp}\nPermissions-Policy: camera=(), microphone=(self), geolocation=()\nReferrer-Policy: no-referrer\nX-Content-Type-Options: nosniff\n"
    )
    (out / "hints.json").write_text(json.dumps(hints))
