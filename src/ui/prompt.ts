import "@fontsource/nunito/latin-800.css";

// Use one text flow for English wrapping, screen readers and highlighted quantities.
export function fillPrompt(target: HTMLElement, text: string) {
  target.lang = "en";
  target.classList.add("word-problem");
  target.replaceChildren();
  for (const [index, part] of text.split(/(\d+)/).entries()) {
    if (index % 2) {
      const number = document.createElement("mark");
      number.textContent = part;
      target.append(number);
    } else target.append(part);
  }
}
