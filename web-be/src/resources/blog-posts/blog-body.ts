import { BadRequestException } from '@nestjs/common';
import { BLOG_CONTENT_MAX } from './blog-posts.constants.js';

const ALLOWED_NODES = new Set([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'horizontalRule',
  'hardBreak',
  'text',
]);

const ALLOWED_MARKS = new Set(['bold', 'italic', 'strike', 'link']);
const LINK_HREF = /^(https?:\/\/|mailto:)/i;

type BlogBodyNode = {
  type?: unknown;
  text?: unknown;
  content?: unknown;
  marks?: unknown;
  attrs?: unknown;
};

function asNode(value: unknown): BlogBodyNode {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('Content must be valid editor JSON.');
  }
  return value as BlogBodyNode;
}

function collectText(node: BlogBodyNode): string {
  if (node.type === 'text') {
    return typeof node.text === 'string' ? node.text : '';
  }
  if (node.type === 'hardBreak') return ' ';
  if (!Array.isArray(node.content)) return '';
  return node.content.map((child) => collectText(asNode(child))).join(' ');
}

function validateMarks(marks: unknown): void {
  if (marks === undefined) return;
  if (!Array.isArray(marks)) {
    throw new BadRequestException('Content contains unsupported content.');
  }
  for (const markValue of marks) {
    const mark = asNode(markValue);
    if (typeof mark.type !== 'string' || !ALLOWED_MARKS.has(mark.type)) {
      throw new BadRequestException('Content contains unsupported content.');
    }
    if (mark.type === 'link') {
      const attrs =
        mark.attrs && typeof mark.attrs === 'object' && !Array.isArray(mark.attrs)
          ? (mark.attrs as { href?: unknown })
          : {};
      const href = String(attrs.href || '').trim();
      if (!LINK_HREF.test(href)) {
        throw new BadRequestException('Content contains an invalid link.');
      }
    }
  }
}

function validateNode(value: unknown, isRoot = false): void {
  const node = asNode(value);
  if (typeof node.type !== 'string' || !ALLOWED_NODES.has(node.type)) {
    throw new BadRequestException('Content contains unsupported content.');
  }
  if (isRoot && node.type !== 'doc') {
    throw new BadRequestException('Content must be valid editor JSON.');
  }
  if (node.type === 'text') {
    if (typeof node.text !== 'string') {
      throw new BadRequestException('Content contains unsupported content.');
    }
    validateMarks(node.marks);
    return;
  }
  if (node.type === 'heading') {
    const attrs =
      node.attrs && typeof node.attrs === 'object' && !Array.isArray(node.attrs)
        ? (node.attrs as { level?: unknown })
        : {};
    if (attrs.level !== 2 && attrs.level !== 3) {
      throw new BadRequestException('Content contains unsupported content.');
    }
  }
  validateMarks(node.marks);
  if (node.content === undefined) return;
  if (!Array.isArray(node.content)) {
    throw new BadRequestException('Content contains unsupported content.');
  }
  for (const child of node.content) validateNode(child);
}

export function normalizeBlogBody(raw: unknown): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) throw new BadRequestException('Content is required.');
  if (trimmed.length > BLOG_CONTENT_MAX) {
    throw new BadRequestException(
      `Content must be at most ${BLOG_CONTENT_MAX} characters.`,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new BadRequestException('Content must be valid editor JSON.');
  }
  validateNode(parsed, true);
  if (!collectText(asNode(parsed)).trim()) {
    throw new BadRequestException('Content is required.');
  }
  const stored = JSON.stringify(parsed);
  if (stored.length > BLOG_CONTENT_MAX) {
    throw new BadRequestException(
      `Content must be at most ${BLOG_CONTENT_MAX} characters.`,
    );
  }
  return stored;
}

export const blogBodyColumn = {
  to: (value: unknown) => {
    if (value == null || value === '') return value;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed.startsWith('{')) return value;
      try {
        return JSON.parse(trimmed);
      } catch {
        return value;
      }
    }
    return value;
  },
  from: (value: unknown) => {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
  },
};
