/** A piece of text on top of the dots. */
export function label(over, text = "", className = "") {
  const element = document.createElement("span");
  element.textContent = text;
  element.className = className;
  element.at = (x, y) => { element.style.translate = `${x}px ${y}px`; };
  over.append(element);
  return element;
}
