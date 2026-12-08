import { describe, expect, it } from "vitest";
import { LinkIncludingShortenedCollectionAndTags } from "@linkwarden/types/global";
import { getFormatStatus, PreservedFormat } from "./formatStats";

const ALL_FORMATS: PreservedFormat[] = [
  "monolith",
  "image",
  "pdf",
  "readable",
];

function makeLink(
  overrides: Partial<LinkIncludingShortenedCollectionAndTags> = {}
): LinkIncludingShortenedCollectionAndTags {
  return {
    id: 1,
    name: "Example",
    type: "url",
    description: "",
    createdById: 1,
    collectionOrder: 0,
    icon: null,
    iconWeight: null,
    color: null,
    url: "https://example.com",
    textContent: null,
    preview: null,
    image: null,
    pdf: null,
    readable: null,
    monolith: null,
    clientSide: false,
    aiTagged: false,
    metaDescription: null,
    indexVersion: null,
    lastPreserved: null,
    tags: [],
    collection: {
      name: "Unorganized",
      ownerId: 1,
    },
    ...overrides,
  };
}

describe("getFormatStatus", () => {
  it("returns available when format has a preserved path", () => {
    const link = makeLink({
      monolith: "archives/1/1.html",
      image: "archives/1/1.png",
      pdf: "archives/1/1.pdf",
      readable: "archives/1/1.json",
      lastPreserved: new Date("2026-01-01T00:00:00Z"),
    });

    for (const format of ALL_FORMATS) {
      expect(getFormatStatus(link, format)).toBe("available");
    }
  });

  it("returns pending when value and lastPreserved are both empty", () => {
    const link = makeLink({
      monolith: null,
      image: null,
      pdf: null,
      readable: null,
      lastPreserved: null,
    });

    for (const format of ALL_FORMATS) {
      expect(getFormatStatus(link, format)).toBe("pending");
    }
  });

  it("returns unavailable when value is 'unavailable' regardless of lastPreserved", () => {
    const withoutLastPreserved = makeLink({
      monolith: "unavailable",
      image: "unavailable",
      pdf: "unavailable",
      readable: "unavailable",
      lastPreserved: null,
    });

    const withLastPreserved = makeLink({
      monolith: "unavailable",
      image: "unavailable",
      pdf: "unavailable",
      readable: "unavailable",
      lastPreserved: "2026-01-01T00:00:00Z",
    });

    for (const format of ALL_FORMATS) {
      expect(getFormatStatus(withoutLastPreserved, format)).toBe("unavailable");
      expect(getFormatStatus(withLastPreserved, format)).toBe("unavailable");
    }
  });

  it("treats optimistic links (id < 0) with empty values as pending", () => {
    const optimisticLink = makeLink({
      id: -1,
      monolith: null,
      image: null,
      pdf: null,
      readable: null,
      lastPreserved: null,
    });

    for (const format of ALL_FORMATS) {
      expect(getFormatStatus(optimisticLink, format)).toBe("pending");
    }

    const optimisticWithTimestamp = makeLink({
      id: -42,
      monolith: null,
      image: "unavailable",
      lastPreserved: "2026-01-01T00:00:00Z",
    });

    expect(getFormatStatus(optimisticWithTimestamp, "monolith")).toBe(
      "pending"
    );
    expect(getFormatStatus(optimisticWithTimestamp, "image")).toBe(
      "unavailable"
    );
  });

  it("handles partially preserved links accurately", () => {
    const partialLink = makeLink({
      monolith: "archives/1/1.html",
      image: "unavailable",
      pdf: null,
      readable: null,
      lastPreserved: null,
    });

    expect(getFormatStatus(partialLink, "monolith")).toBe("available");
    expect(getFormatStatus(partialLink, "image")).toBe("unavailable");
    expect(getFormatStatus(partialLink, "pdf")).toBe("pending");
    expect(getFormatStatus(partialLink, "readable")).toBe("pending");
  });

  it("returns unavailable when lastPreserved is set but format value is null", () => {
    const linkWithStringDate = makeLink({
      monolith: "archives/1/1.html",
      image: null,
      pdf: null,
      readable: null,
      lastPreserved: "2026-01-01T00:00:00Z",
    });

    expect(getFormatStatus(linkWithStringDate, "monolith")).toBe("available");
    expect(getFormatStatus(linkWithStringDate, "image")).toBe("unavailable");
    expect(getFormatStatus(linkWithStringDate, "pdf")).toBe("unavailable");
    expect(getFormatStatus(linkWithStringDate, "readable")).toBe("unavailable");

    const linkWithDateObject = makeLink({
      monolith: null,
      lastPreserved: new Date("2026-01-01T00:00:00Z"),
    });

    expect(getFormatStatus(linkWithDateObject, "monolith")).toBe("unavailable");
  });
});
