"""Private, authored checks for cues shared by multiple bank problems."""

from bank import SIGNALS

# A match describes behavior on a complete suite, never the student's intent.
PREFIX = "suite2:"


def confirmed(tag):
    return tag.removeprefix(PREFIX) if tag and tag.startswith(PREFIX) else None


def corroborate(observations, total):
    if len(observations) != total:
        return "mismatch"
    failures = {tag for tag, _ in observations if tag != "accepted"}
    outputs = {value for _, value in observations}
    if (
        len(failures) == 1
        and failures <= SIGNALS.keys()
        and len(outputs) > 1
        and any(tag == "accepted" for tag, _ in observations)
    ):
        return PREFIX + next(iter(failures))
    return "mismatch"


QUESTIONS = {
    "zero_baseline": (
        "Starting a scan",
        "Which starting value works for both a minimum and a maximum scan of a nonempty list?",
        ["Zero", "The first item", "The number of items"],
        1,
        "For −11 and −7, starting the maximum at zero invents a value. Start at −11 and update to −7. Try the same method on two positive values for the minimum.",
    ),
    "counts": (
        "Letter frequencies",
        "Can aabbc be rearranged into abbcc?",
        ["Yes, the letters match", "Yes, the lengths match", "No, the counts differ"],
        2,
        "The first string has two a’s. The second has one. Tally each letter and compare the counts.",
    ),
    "opposite_end": (
        "Removal order",
        "Insert 12, then 19. What leaves first from a stack and a queue, respectively?",
        ["19 and 12", "12 and 19", "19 and 19"],
        0,
        "Stack removal undoes the latest push, 19. Queue removal serves the oldest arrival, 12. Draw the two ends and mark the removal side.",
    ),
    "last_match": (
        "First occurrence",
        "In [2, 6, 6, 6, 9], what is the first zero-based position of 6?",
        ["3", "1", "2"],
        1,
        "Index 2 matches, but index 1 also matches. Check the left boundary before returning a match.",
    ),
    "empty_choice": (
        "Empty choices",
        "How many ways can you select exactly zero people from a group of five?",
        ["Five", "Zero", "One"],
        2,
        "The empty selection is one valid choice. List the selections for zero and one person before extending the recurrence.",
    ),
    "count_nodes": (
        "Distance in edges",
        "A route goes from P to Q to R to S. How many edges does it use?",
        ["3", "4", "2"],
        0,
        "The source starts at distance zero. Label each hop in turn. Q is 1, R is 2 and S is 3.",
    ),
    "empty_result": (
        "Empty output",
        "A task requires the token EMPTY for no results. What should an empty result produce?",
        ["A blank line", "EMPTY", "0"],
        1,
        "Read the output rule before printing. An empty collection may still need an explicit token. Other tasks may specify a different marker.",
    ),
    "last_only": (
        "Counting matches",
        "How many copies of 5 occur in [1, 5, 5, 5, 8]?",
        ["1", "2", "3"],
        2,
        "Mark positions 1, 2 and 3. Finding one match is only the start of a frequency count.",
    ),
    "no_overlap": (
        "Adjacent choices",
        "For [6, 10, 6], what is the largest total without adjacent picks?",
        ["12", "10", "22"],
        0,
        "Taking the middle gives 10. Skipping it permits both ends for 12. Compare taking and skipping at each step.",
    ),
}
