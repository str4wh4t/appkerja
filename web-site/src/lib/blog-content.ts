type BlogNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: BlogNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};

function renderMarks(text: string, marks?: BlogNode["marks"]) {
  let output = text;
  for (const mark of marks ?? []) {
    if (mark.type === "bold") output = `<strong>${output}</strong>`;
    else if (mark.type === "italic") output = `<em>${output}</em>`;
    else if (mark.type === "code") output = `<code>${output}</code>`;
    else if (mark.type === "link") {
      const href = String(mark.attrs?.href ?? "");
      output = `<a href="${href}" rel="noopener noreferrer" target="_blank">${output}</a>`;
    }
  }
  return output;
}

let headingCounter = 0;

function renderBlock(node: BlogNode): string {
  const children = (node.content ?? []).map(renderBlock).join("");
  if (node.type === "doc") return children;
  if (node.type === "paragraph") return children ? `<p>${children}</p>` : "";
  if (node.type === "text") return renderMarks(node.text ?? "", node.marks);
  if (node.type === "heading") {
    const id = `cms-heading-${headingCounter++}`;
    const level = node.attrs?.level === 3 ? 3 : 2;
    return `<h${level} id="${id}">${children}</h${level}>`;
  }
  if (node.type === "bulletList") return `<ul>${children}</ul>`;
  if (node.type === "orderedList") return `<ol>${children}</ol>`;
  if (node.type === "listItem") return `<li>${children}</li>`;
  if (node.type === "blockquote") return `<blockquote>${children}</blockquote>`;
  if (node.type === "horizontalRule") return "<hr>";
  return "";
}

export function renderBlogContent(content?: string | null): string {
  if (!content) return "";
  try {
    const document = JSON.parse(content) as BlogNode;
    headingCounter = 0;
    return document.type === "doc" ? renderBlock(document) : "";
  } catch {
    return "";
  }
}