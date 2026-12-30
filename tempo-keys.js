document.addEventListener("keydown", (event) => {
  const { key } = event;
  if (
    event.defaultPrevented ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    document.querySelector("dialog[open]")
  ) return;
  const vertical = key === "ArrowUp" || key === "ArrowDown";
  if (vertical && (!document.querySelector("#sky") || event.target.matches("input"))) return;
  const arrow = vertical || key === "ArrowLeft" || key === "ArrowRight";
  if (arrow && (event.shiftKey || event.target.matches("select"))) return;
  if (!arrow && !["+", "-", "−"].includes(key)) return;
  event.preventDefault();
  const faster = key === "+" || key === "ArrowRight" || key === "ArrowUp";
  document.querySelector(faster ? "#faster" : "#slower").click();
});
