// A fixed hit target and separately deformable optical layer keep text stable.
export function attachWater() {
  document.documentElement.classList.add("liquid");
  const selector =
    ":is(.submit,.invite,.ghost,.node,.utilities button,.links a,.steps button,.answers button,.controls button,.tracks button,.mac~main button.primary,.oralLink,.mapTools button,.progressButton,.companionOption)";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let pressed: HTMLElement | null = null;
  function locate(e: Event) {
    const node =
      e.target instanceof Element
        ? e.target.closest<HTMLElement>(selector)
        : null;
    return node && !node.matches(":disabled") ? node : null;
  }
  function aim(e: PointerEvent) {
    const node = locate(e);
    if (node && !reduced.matches) {
      const r = node.getBoundingClientRect();
      node.style.setProperty(
        "--water-x",
        Math.round(((e.clientX - r.left) * 100) / r.width) + "%",
      );
      node.style.setProperty(
        "--water-y",
        Math.round(((e.clientY - r.top) * 100) / r.height) + "%",
      );
    }
  }
  function down(e: Event) {
    if (reduced.matches) return;
    if (e instanceof PointerEvent) aim(e);
    const node = locate(e);
    if (!node) return;
    clear();
    pressed = node;
    node.classList.remove("swell");
    node.classList.add("pressed");
  }
  function clear() {
    pressed?.classList.remove("pressed");
    pressed = null;
  }
  function release() {
    const node = pressed;
    clear();
    if (node?.isConnected && !reduced.matches) {
      node.classList.add("swell");
      window.setTimeout(() => node.classList.remove("swell"), 560);
    }
  }
  document.addEventListener("pointermove", aim, { passive: true });
  document.addEventListener("pointerdown", down, { passive: true });
  document.addEventListener("keydown", (e) => {
    if (!e.repeat && (e.key === " " || e.key === "Enter")) down(e);
  });
  document.addEventListener("keyup", release);
  window.addEventListener("pointerup", release);
  document.addEventListener("dragstart", clear);
  window.addEventListener("pointercancel", clear);
  window.addEventListener("blur", clear);
}
