// Only direct bank entries can create a graded session.
export function practiceURL(id: string) {
  if (/^nc\d+$/.test(id) || /^[A-Z]0[78]$/.test(id)) return "/practice/" + id;
  if (id === "A04") return "/solve/two-sum";
  if (id === "A05") return "/solve/pair-difference";
  return /^[A-Z]0[1-6]$/.test(id)
    ? "/solve/" + id.toLowerCase()
    : "/lab/#problems";
}

export async function request(kind: string, body: object): Promise<string> {
  const r = await fetch("/lab/" + kind, {
    method: "POST",
    headers: { "X-CL-Demo": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Wait a moment for the previous request to finish."
        : kind === "hint"
          ? "Check that Ollama and Qwen2.5 1.5B are running."
          : "Runner unavailable. Check Docker and the isolation checks.",
    );
  return (await r.json()).result;
}
