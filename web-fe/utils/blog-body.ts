type BlogBodyMark = {
  type?: string;
  attrs?: { href?: string };
};

type BlogBodyNode = {
  type?: string;
  text?: string;
  content?: BlogBodyNode[];
  marks?: BlogBodyMark[];
  attrs?: { level?: number; href?: string };
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const parseBlogBodyJson = (value: string): BlogBodyNode | null => {
  const trimmed = String(value || "").trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed) as BlogBodyNode;
    if (!parsed || parsed.type !== "doc") return null;
    return parsed;
  } catch {
    return null;
  }
};

export const blogBodyPlainText = (value: string): string => {
  const doc = parseBlogBodyJson(value);
  if (doc) return collectText(doc).replace(/\s+/g, " ").trim();
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();
};

export const blogBodyToEditorContent = (value: string) => {
  const doc = parseBlogBodyJson(value);
  if (doc) return doc;
  return value || "";
};

export const stringifyBlogBody = (value: unknown) => JSON.stringify(value ?? {});

export const blogBodyToHtml = (value: string): string => {
  const doc = parseBlogBodyJson(value);
  if (!doc) return String(value || "");
  return renderNodes(doc.content || []);
};

const collectText = (node: BlogBodyNode): string => {
  if (node.type === "text") return node.text || "";
  if (node.type === "hardBreak") return " ";
  return (node.content || []).map(collectText).join(" ");
};

const renderMarks = (text: string, marks: BlogBodyMark[] = []) =>
  marks.reduce((html, mark) => {
    if (mark.type === "bold") return `<strong>${html}</strong>`;
    if (mark.type === "italic") return `<em>${html}</em>`;
    if (mark.type === "strike") return `<s>${html}</s>`;
    if (mark.type === "link") {
      const href = String(mark.attrs?.href || "").trim();
      if (!/^(https?:\/\/|mailto:)/i.test(href)) return html;
      return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`;
    }
    return html;
  }, escapeHtml(text));

const renderNodes = (nodes: BlogBodyNode[]): string =>
  nodes.map(renderNode).join("");

const renderNode = (node: BlogBodyNode): string => {
  const inner = renderNodes(node.content || []);
  if (node.type === "text") return renderMarks(node.text || "", node.marks);
  if (node.type === "hardBreak") return "<br>";
  if (node.type === "paragraph") return `<p>${inner}</p>`;
  if (node.type === "heading") {
    const level = node.attrs?.level === 3 ? 3 : 2;
    return `<h${level}>${inner}</h${level}>`;
  }
  if (node.type === "bulletList") return `<ul>${inner}</ul>`;
  if (node.type === "orderedList") return `<ol>${inner}</ol>`;
  if (node.type === "listItem") return `<li>${inner}</li>`;
  if (node.type === "blockquote") return `<blockquote>${inner}</blockquote>`;
  if (node.type === "horizontalRule") return "<hr>";
  return inner;
};
