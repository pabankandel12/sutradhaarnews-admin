const allowedTags = new Set([
  "P",
  "BR",
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "S",
  "A",
  "H2",
  "H3",
  "BLOCKQUOTE",
  "UL",
  "OL",
  "LI",
  "IMG",
  "FIGURE",
  "FIGCAPTION",
]);
const removeWithContents = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "SVG",
  "MATH",
  "TEMPLATE",
]);
export const isSafeUrl = (value: string) => {
  try {
    return ["http:", "https:"].includes(
      new URL(value, window.location.origin).protocol,
    );
  } catch {
    return false;
  }
};
export function safeRichHtml(value: string) {
  if (typeof window === "undefined") return "";
  const documentValue = new DOMParser().parseFromString(value, "text/html");
  const clean = (node: Element) => {
    [...node.children].forEach((child) => {
      clean(child);
      if (removeWithContents.has(child.tagName)) {
        child.remove();
        return;
      }
      if (!allowedTags.has(child.tagName)) {
        child.replaceWith(...[...child.childNodes]);
        return;
      }
      [...child.attributes].forEach((attribute) => {
        const allowed =
          (child.tagName === "A" &&
            ["href", "target", "rel"].includes(attribute.name)) ||
          (child.tagName === "IMG" &&
            ["src", "alt"].includes(attribute.name)) ||
          (child.tagName === "FIGURE" && attribute.name === "class");
        if (
          !allowed ||
          ((attribute.name === "href" || attribute.name === "src") &&
            !isSafeUrl(attribute.value))
        )
          child.removeAttribute(attribute.name);
      });
      if (child.tagName === "A") {
        child.setAttribute("target", "_blank");
        child.setAttribute("rel", "noopener noreferrer");
      }
    });
  };
  clean(documentValue.body);
  return documentValue.body.innerHTML;
}
