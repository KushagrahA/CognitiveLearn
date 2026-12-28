"""Compare current content with the offline v1 audit."""

import hashlib, json
import bank, problem


def manifest():
    result = {}
    for slug, m in bank.META.items():
        title, purpose, rule, description, examples = problem.TASKS[slug]
        hidden = problem.private_cases(slug)
        payload = [
            m,
            slug,
            title,
            purpose,
            rule,
            description,
            examples,
            hidden,
            problem.task_hints(slug),
            problem.starter(slug),
        ]
        digest = hashlib.sha256(
            json.dumps(payload, ensure_ascii=False, sort_keys=True).encode()
        ).hexdigest()
        result[m["code"]] = dict(
            sha256=digest, revision=1, public=len(examples), private=len(hidden)
        )
    return result
