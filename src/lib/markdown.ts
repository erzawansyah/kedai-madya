import "server-only";
import { Marked } from "marked";
import sanitizeHtml from "sanitize-html";

/** Markdown -> sanitized HTML for blog posts. Content comes from admins and agents, so it is always sanitized. */
const md = new Marked({ gfm: true, breaks: false, async: false });

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "hr", "h2", "h3", "h4", "strong", "b", "em", "i", "s", "del", "blockquote", "cite", "q",
    "ul", "ol", "li", "a", "img", "figure", "figcaption", "code", "pre", "table", "thead", "tbody", "tr", "th", "td", "sup", "sub",
  ],
  allowedAttributes: {
    a: ["href", "title", "rel", "target"],
    img: ["src", "alt", "title", "width", "height", "loading"],
    th: ["scope"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["http", "https"] },
  allowProtocolRelative: false,
  transformTags: {
    // Article headings start at h2 (the page title is the h1).
    h1: "h2",
    a: (tagName, attribs) => {
      const external = /^https?:\/\//i.test(attribs.href ?? "");
      return { tagName, attribs: external ? { ...attribs, target: "_blank", rel: "noopener noreferrer" } : attribs };
    },
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
  },
};

export function renderMarkdown(src: string): string {
  const html = md.parse(src ?? "") as string;
  return sanitizeHtml(html, OPTIONS);
}

/** Plain-text version of a markdown body, e.g. for meta descriptions. */
export function markdownToText(src: string): string {
  return sanitizeHtml(md.parse(src ?? "") as string, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
}
