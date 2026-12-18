import assert from "node:assert/strict";
import test from "node:test";
import { parse } from "node-html-parser";
import { createCurriculumFields, isCurriculumLink } from "../utils/curriculum-fields.ts";

const body = '<p>Read <a href="/teacher/resources/page/123">the lesson</a>.</p><iframe src="https://example.org/video"></iframe>';

test("staff see staff links and only admins collect editor fields", () => {
    const rpm = createCurriculumFields(new Map(), true, false);
    const admin = createCurriculumFields(new Map(), true, true);
    const staffHtml = rpm.html("body", body, "Page text");

    assert.equal(parse(staffHtml).querySelector("a").getAttribute("href"), "/curriculum/page/123");
    assert.equal(rpm.fields.length, 0);
    assert.equal(admin.html("body", body, "Page text"), staffHtml);
    assert.equal(admin.fields.find(({ kind }) => kind === "link").value, "/teacher/resources/page/123");
});

test("saved edits keep formatting, escape text, and route teachers to the teacher view", () => {
    const admin = createCurriculumFields(new Map(), true, true);
    admin.html("body", body, "Page text");
    const label = admin.fields.find(({ value }) => value === "the lesson");
    const link = admin.fields.find(({ kind }) => kind === "link");
    const teacher = createCurriculumFields(new Map([
        [label.key, "<Updated lesson>"],
        [link.key, "/curriculum/page/456?a=1&copy;b=2"],
    ]), false, false);
    const result = parse(teacher.html("body", body, "Page text"));
    const anchor = result.querySelector("p a");

    assert.equal(anchor.text, "<Updated lesson>");
    assert.equal(anchor.getAttribute("href"), "/teacher/resources/page/456?a=1&copy;b=2");
    assert.equal(result.querySelector("iframe").getAttribute("src"), "https://example.org/video");
});

test("link validation rejects executable and protocol-relative URLs", () => {
    for (const value of ["javascript:alert(1)", "data:text/html,example", "//example.org", "/\\example.org"]) {
        assert.equal(isCurriculumLink(value), false);
    }
    assert.equal(isCurriculumLink("/resources/lesson.pdf"), true);
    assert.equal(isCurriculumLink("https://example.org/lesson"), true);
});

test("section headings group imported fields without changing saved keys", () => {
    const markup = '<p>Introduction</p><section><h2>Materials</h2><a href="/lesson.pdf">Worksheet</a></section>';
    const admin = createCurriculumFields(new Map(), true, true);
    admin.html("body", markup, "Page text");
    const worksheet = admin.fields.find(({ value }) => value === "Worksheet");
    const url = admin.fields.find(({ kind }) => kind === "link");
    assert.equal(worksheet.section.title, "Materials");
    assert.equal(worksheet.section.id, url.section.id);
    assert.equal(admin.fields[0].section.title, "Lesson content");

    const edits = new Map([[worksheet.key, "Published worksheet"]]);
    const reloaded = createCurriculumFields(edits, true, true);
    reloaded.html("body", markup, "Page text");
    assert.equal(reloaded.fields.find(({ key }) => key === worksheet.key).original, "Worksheet");
    assert.equal(reloaded.fields.find(({ key }) => key === worksheet.key).value, "Published worksheet");
});

test("inline editor markers target the existing text and link fields", () => {
    const markup = '<section><h2>Introduction</h2><p>Read <a href="/lesson.pdf"><strong>the lesson</strong></a>.</p></section>';
    const admin = createCurriculumFields(new Map(), true, true);
    const result = parse(admin.html("body", markup, "Page text", true));
    const heading = admin.fields.find(({ value }) => value === "Introduction");
    const url = admin.fields.find(({ kind }) => kind === "link");
    const label = admin.fields.find(({ value }) => value === "the lesson");

    assert.equal(result.querySelector("h2 span").getAttribute("data-curriculum-text"), heading.key);
    assert.equal(result.querySelector("p a").getAttribute("data-curriculum-link"), url.key);
    assert.equal(result.querySelector("p a strong span").getAttribute("data-curriculum-text"), label.key);
    assert.equal(result.querySelector("p").text, "Read the lesson.");
    assert.equal(createCurriculumFields(new Map(), true, false).html("body", markup, "Page text", true), markup);
});
