import { describe, expect, it } from "vitest";
import { DashboardSectionType } from "@linkwarden/prisma/client";
import {
  applyDisplayOrder,
  DashboardLayoutSection,
  getDashboardSectionKey,
  reorderDashboardSections,
  sortSectionsForInitialDisplay,
  toDashboardLayoutPayload,
  toggleDashboardSection,
} from "./dashboardLayout";

function makeSection(
  type: DashboardSectionType,
  enabled: boolean,
  order?: number,
  collectionId?: number
): DashboardLayoutSection {
  return {
    type,
    enabled,
    order,
    collectionId,
  };
}

describe("dashboardLayout", () => {
  it("restores Stats > Recent > Pinned (orders 0, 1, 2) after disabling and re-enabling Recent", () => {
    const initial: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.STATS, true, 0),
      makeSection(DashboardSectionType.RECENT_LINKS, true, 1),
      makeSection(DashboardSectionType.PINNED_LINKS, true, 2),
    ];

    const afterDisable = toggleDashboardSection(initial, {
      type: DashboardSectionType.RECENT_LINKS,
    });

    expect(afterDisable.map(getDashboardSectionKey)).toEqual([
      "STATS-default",
      "RECENT_LINKS-default",
      "PINNED_LINKS-default",
    ]);
    expect(
      afterDisable
        .filter((s) => s.enabled)
        .map((s) => ({ type: s.type, order: s.order }))
    ).toEqual([
      { type: DashboardSectionType.STATS, order: 0 },
      { type: DashboardSectionType.PINNED_LINKS, order: 1 },
    ]);
    expect(afterDisable[1].enabled).toBe(false);
    expect(afterDisable[1].order).toBeUndefined();

    const afterReenable = toggleDashboardSection(afterDisable, {
      type: DashboardSectionType.RECENT_LINKS,
    });

    expect(afterReenable.map(getDashboardSectionKey)).toEqual([
      "STATS-default",
      "RECENT_LINKS-default",
      "PINNED_LINKS-default",
    ]);
    expect(
      afterReenable
        .filter((s) => s.enabled)
        .map((s) => ({ type: s.type, order: s.order }))
    ).toEqual([
      { type: DashboardSectionType.STATS, order: 0 },
      { type: DashboardSectionType.RECENT_LINKS, order: 1 },
      { type: DashboardSectionType.PINNED_LINKS, order: 2 },
    ]);
  });

  it("inserts a re-enabled section between enabled sections at its display position", () => {
    const sections: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.STATS, true, 0),
      makeSection(DashboardSectionType.COLLECTION, false, undefined, 10),
      makeSection(DashboardSectionType.PINNED_LINKS, true, 1),
    ];

    const updated = toggleDashboardSection(sections, {
      type: DashboardSectionType.COLLECTION,
      collectionId: 10,
    });

    expect(
      updated.map((s) => ({
        key: getDashboardSectionKey(s),
        enabled: s.enabled,
        order: s.order,
      }))
    ).toEqual([
      { key: "STATS-default", enabled: true, order: 0 },
      { key: "COLLECTION-10", enabled: true, order: 1 },
      { key: "PINNED_LINKS-default", enabled: true, order: 2 },
    ]);
  });

  it("renumbers remaining enabled sections contiguously from 0 when disabling one", () => {
    const sections: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.STATS, true, 0),
      makeSection(DashboardSectionType.RECENT_LINKS, true, 1),
      makeSection(DashboardSectionType.PINNED_LINKS, true, 2),
      makeSection(DashboardSectionType.COLLECTION, true, 3, 7),
    ];

    const updated = toggleDashboardSection(sections, {
      type: DashboardSectionType.STATS,
    });

    expect(updated[0].enabled).toBe(false);
    expect(updated[0].order).toBeUndefined();
    expect(
      updated
        .filter((s) => s.enabled)
        .map((s) => ({
          key: getDashboardSectionKey(s),
          order: s.order,
        }))
    ).toEqual([
      { key: "RECENT_LINKS-default", order: 0 },
      { key: "PINNED_LINKS-default", order: 1 },
      { key: "COLLECTION-7", order: 2 },
    ]);
  });

  it("preserves hidden enabled sections and their relative order when reordering under a search filter", () => {
    const sections: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.COLLECTION, true, 0, 1),
      makeSection(DashboardSectionType.STATS, true, 1),
      makeSection(DashboardSectionType.COLLECTION, true, 2, 2),
      makeSection(DashboardSectionType.RECENT_LINKS, true, 3),
      makeSection(DashboardSectionType.COLLECTION, true, 4, 3),
      makeSection(DashboardSectionType.PINNED_LINKS, false),
    ];

    // Simulate a search filter showing only the three collection sections
    const visibleKeys = ["COLLECTION-1", "COLLECTION-2", "COLLECTION-3"];

    const reordered = reorderDashboardSections(
      sections,
      "COLLECTION-3",
      "COLLECTION-1",
      visibleKeys
    );

    expect(
      reordered.map((s) => ({
        key: getDashboardSectionKey(s),
        enabled: s.enabled,
        order: s.order,
      }))
    ).toEqual([
      { key: "COLLECTION-3", enabled: true, order: 0 },
      { key: "STATS-default", enabled: true, order: 1 },
      { key: "COLLECTION-1", enabled: true, order: 2 },
      { key: "RECENT_LINKS-default", enabled: true, order: 3 },
      { key: "COLLECTION-2", enabled: true, order: 4 },
      { key: "PINNED_LINKS-default", enabled: false, order: undefined },
    ]);

    // Hidden enabled sections (STATS, RECENT_LINKS) remain present in original relative order
    const hiddenEnabled = reordered
      .filter((s) => s.enabled && !visibleKeys.includes(getDashboardSectionKey(s)))
      .map(getDashboardSectionKey);
    expect(hiddenEnabled).toEqual(["STATS-default", "RECENT_LINKS-default"]);
  });

  it("distinguishes collection sections by type and collectionId", () => {
    const sections: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.STATS, true, 0),
      makeSection(DashboardSectionType.COLLECTION, true, 1, 101),
      makeSection(DashboardSectionType.COLLECTION, true, 2, 202),
      makeSection(DashboardSectionType.COLLECTION, false, undefined, 303),
    ];

    expect(getDashboardSectionKey(sections[1])).toBe("COLLECTION-101");
    expect(getDashboardSectionKey(sections[2])).toBe("COLLECTION-202");
    expect(getDashboardSectionKey(sections[3])).toBe("COLLECTION-303");

    const toggled = toggleDashboardSection(sections, {
      type: DashboardSectionType.COLLECTION,
      collectionId: 202,
    });

    expect(toggled[1].enabled).toBe(true);
    expect(toggled[1].order).toBe(1);
    expect(toggled[2].enabled).toBe(false);
    expect(toggled[2].order).toBeUndefined();
    expect(toggled[3].enabled).toBe(false);

    const reordered = reorderDashboardSections(
      sections,
      "COLLECTION-202",
      "COLLECTION-101"
    );

    expect(
      reordered
        .filter((s) => s.enabled)
        .map((s) => ({
          type: s.type,
          collectionId: s.collectionId,
          order: s.order,
        }))
    ).toEqual([
      { type: DashboardSectionType.STATS, collectionId: undefined, order: 0 },
      { type: DashboardSectionType.COLLECTION, collectionId: 202, order: 1 },
      { type: DashboardSectionType.COLLECTION, collectionId: 101, order: 2 },
    ]);
  });

  it("keeps frozen display order while open and appends newly added collections at the end", () => {
    const initial: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.PINNED_LINKS, true, 1),
      makeSection(DashboardSectionType.RECENT_LINKS, false),
      makeSection(DashboardSectionType.STATS, true, 0),
      makeSection(DashboardSectionType.COLLECTION, false, undefined, 1),
    ];

    const initialDisplay = sortSectionsForInitialDisplay(initial);
    const frozenKeys = initialDisplay.map(getDashboardSectionKey);

    expect(frozenKeys).toEqual([
      "STATS-default",
      "PINNED_LINKS-default",
      "RECENT_LINKS-default",
      "COLLECTION-1",
    ]);

    // After toggling STATS off and receiving a newly created collection (id 2)
    const updatedFromServer: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.STATS, false),
      makeSection(DashboardSectionType.RECENT_LINKS, false),
      makeSection(DashboardSectionType.PINNED_LINKS, true, 0),
      makeSection(DashboardSectionType.COLLECTION, false, undefined, 1),
      makeSection(DashboardSectionType.COLLECTION, false, undefined, 2),
    ];

    const displayed = applyDisplayOrder(updatedFromServer, frozenKeys);

    expect(displayed.map(getDashboardSectionKey)).toEqual([
      "STATS-default",
      "PINNED_LINKS-default",
      "RECENT_LINKS-default",
      "COLLECTION-1",
      "COLLECTION-2",
    ]);
    expect(displayed[0].enabled).toBe(false);
    expect(displayed[1].enabled).toBe(true);
  });

  it("ignores reorder attempts involving disabled or unknown sections", () => {
    const sections: DashboardLayoutSection[] = [
      makeSection(DashboardSectionType.STATS, true, 0),
      makeSection(DashboardSectionType.RECENT_LINKS, false),
      makeSection(DashboardSectionType.PINNED_LINKS, true, 1),
    ];

    expect(
      reorderDashboardSections(
        sections,
        "RECENT_LINKS-default",
        "STATS-default"
      )
    ).toEqual(sections);

    expect(
      reorderDashboardSections(
        sections,
        "STATS-default",
        "RECENT_LINKS-default"
      )
    ).toEqual(sections);

    expect(
      reorderDashboardSections(sections, "STATS-default", "STATS-default")
    ).toEqual(sections);
  });

  it("builds a clean payload matching UpdateDashboardLayoutSchema", () => {
    const sections = [
      {
        type: DashboardSectionType.STATS,
        name: "Stats",
        enabled: true,
        order: 5,
      },
      {
        type: DashboardSectionType.RECENT_LINKS,
        name: "Recent Links",
        enabled: false,
        order: 1,
      },
      {
        type: DashboardSectionType.COLLECTION,
        name: "Reading",
        collectionId: 42,
        enabled: true,
        order: 9,
      },
    ];

    expect(toDashboardLayoutPayload(sections)).toEqual([
      {
        type: DashboardSectionType.STATS,
        enabled: true,
        order: 0,
      },
      {
        type: DashboardSectionType.RECENT_LINKS,
        enabled: false,
      },
      {
        type: DashboardSectionType.COLLECTION,
        collectionId: 42,
        enabled: true,
        order: 1,
      },
    ]);
  });
});
