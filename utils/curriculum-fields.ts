import { createHash } from "node:crypto";
import { NodeType, parse, type HTMLElement, type Node, type TextNode } from "node-html-parser";

export function curriculumHref(href: string, staff: boolean) {
    return staff
        ? href.replace(/^\/teacher\/resources(?=\/|$|[?#])/, "/curriculum")
        : href;
}

export type CurriculumSection = { id: string; title: string };
export type CurriculumField = {
    key: string;
    id: string;
    label: string;
    kind: "text" | "link";
    value: string;
    original: string;
    section: CurriculumSection;
};

const pageHeader = { id: "page-header", title: "Page header" };

export function isCurriculumLink(value: string) {
    if (!value) return true;
    if (/[\\\u0000-\u0020\u007f]/.test(value)) return false;
    if (value.startsWith("#") || /^\/(?!\/)/.test(value)) return true;
    try {
        return ["https:", "http:", "mailto:", "tel:"].includes(new URL(value).protocol);
    } catch {
        return false;
    }
}

export function createCurriculumFields(edits: Map<string, string>, staff: boolean, editable: boolean) {
    const fields: CurriculumField[] = [];

    function addField(id: string, label: string, original: string, kind: CurriculumField["kind"], section: CurriculumSection) {
        const digest = createHash("sha256").update(original).digest("hex").slice(0, 16);
        const key = `${kind}:${id}:${digest}`;
        const saved = edits.get(key);
        const value = saved !== undefined && (kind === "text" || isCurriculumLink(saved)) ? saved : original;
        if (editable) fields.push({ key, label, value, original, kind, section, id });
        return value;
    }

    function field(id: string, label: string, original: string, section = pageHeader) {
        return addField(id, label, original, "text", section);
    }

    function link(id: string, label: string, original: string, section = pageHeader) {
        const value = addField(id, label, original, "link", section);
        return curriculumHref(value.replace(/^\/curriculum(?=\/|$|[?#])/, "/teacher/resources"), staff);
    }

    function html(id: string, markup: string, label: string, inline = false) {
        inline = inline && editable;
        if (!staff && !edits.size) return markup;
        const root = parse(markup, { comment: true });
        let index = 0;
        let changed = false;

        let sectionIndex = 0;
        const fallback = id === "title" ? pageHeader : { id: "lesson-content", title: "Lesson content" };

        function visit(node: Node, section: CurriculumSection, insideLink = false) {
            if (node.nodeType === NodeType.TEXT_NODE) {
                const text = node as TextNode;
                const original = text.text.trim();
                if (!original) return;
                const value = field(`${id}-${index++}`, insideLink ? "Link label" : label, original, section);
                if (value !== original || inline) {
                    const safe = value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
                    const rendered = inline
                        ? `<span data-curriculum-text="${fields.at(-1)!.key}">${safe}</span>`
                        : safe;
                    text.rawText = (text.rawText.match(/^\s*/)?.[0] ?? "") + rendered + (text.rawText.match(/\s*$/)?.[0] ?? "");
                    changed = true;
                }
                return;
            }

            if (node.nodeType !== NodeType.ELEMENT_NODE) return;
            const element = node as HTMLElement;
            if (["SCRIPT", "STYLE", "IFRAME", "TEXTAREA"].includes(element.tagName)) return;
            if (editable && element.tagName === "SECTION") {
                const heading = element.childNodes.find((child) =>
                    child.nodeType === NodeType.ELEMENT_NODE && /^H[2-6]$/.test((child as HTMLElement).tagName),
                )?.text.trim();
                if (heading) section = { id: `lesson-section-${sectionIndex++}`, title: heading };
            }
            const isLink = element.tagName === "A";
            const href = isLink ? element.getAttribute("href") : undefined;
            if (href !== undefined) {
                const value = link(`${id}-${index++}`, element.text.trim() || "Link", href, section);
                if (inline) {
                    element.setAttribute("data-curriculum-link", fields.at(-1)!.key);
                    changed = true;
                }
                if (value !== href) {
                    if (value) element.setAttribute("href", value.replaceAll("&", "&amp;"));
                    else element.removeAttribute("href");
                    changed = true;
                }
            }
            element.childNodes.forEach((child) => visit(child, section, insideLink || isLink));
        }

        root.childNodes.forEach((child) => visit(child, fallback));
        return changed ? root.toString() : markup;
    }

    return { fields, field, link, html };
}
