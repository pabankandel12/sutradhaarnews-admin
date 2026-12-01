export type ArticleImage = { src: string; alt: string; caption: string };
export function imageDocument(html: string) {
  return new DOMParser().parseFromString(html, "text/html");
}
export function readArticleImages(html: string): ArticleImage[] {
  if (typeof window === "undefined") return [];
  return [...imageDocument(html).body.querySelectorAll("img")].map((image) => ({
    src: image.getAttribute("src") || "",
    alt: image.getAttribute("alt") || "",
    caption:
      image.closest("figure")?.querySelector("figcaption")?.textContent || "",
  }));
}
export function imageFigure(document: Document, image: ArticleImage) {
  const figure = document.createElement("figure"),
    img = document.createElement("img");
  img.setAttribute("src", image.src);
  img.setAttribute("alt", image.alt);
  figure.append(img);
  if (image.caption) {
    const caption = document.createElement("figcaption");
    caption.textContent = image.caption;
    figure.append(caption);
  }
  return figure;
}
export function appendArticleImages(html: string, images: ArticleImage[]) {
  const document = imageDocument(html);
  const existing = new Set(
    [...document.body.querySelectorAll("img")].map((img) =>
      img.getAttribute("src"),
    ),
  );
  for (const image of images) {
    try {
      if (
        !["http:", "https:"].includes(new URL(image.src).protocol) ||
        existing.has(image.src)
      )
        continue;
    } catch {
      continue;
    }
    document.body.append(imageFigure(document, image));
    existing.add(image.src);
  }
  return document.body.innerHTML;
}
export function editArticleImage(
  html: string,
  index: number,
  change: Partial<ArticleImage> | "remove" | -1 | 1,
) {
  const document = imageDocument(html),
    images = [...document.body.querySelectorAll("img")];
  const image = images[index];
  if (!image) return html;
  const target = image.closest("figure") || image;
  if (change === "remove") {
    target.remove();
  } else if (typeof change === "number") {
    const other = images[index + change];
    if (!other) return html;
    // Swap only image blocks; leave the article's intervening paragraphs in place.
    const otherTarget = other.closest("figure") || other;
    if (target === otherTarget) return html;
    const copy = target.cloneNode(true);
    target.replaceWith(otherTarget.cloneNode(true));
    otherTarget.replaceWith(copy);
  } else {
    if (change.alt !== undefined) image.setAttribute("alt", change.alt);
    if (change.caption !== undefined) {
      let figure = image.closest("figure");
      if (!figure) {
        figure = document.createElement("figure");
        image.replaceWith(figure);
        figure.append(image);
      }
      const caption =
        figure.querySelector("figcaption") ||
        document.createElement("figcaption");
      caption.textContent = change.caption;
      if (change.caption) figure.append(caption);
      else caption.remove();
    }
  }
  return document.body.innerHTML;
}
