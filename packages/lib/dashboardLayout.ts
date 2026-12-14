import { DashboardSectionType } from "@linkwarden/prisma/client";
import type { UpdateDashboardLayoutSchemaType } from "./schemaValidation";

export interface DashboardSectionIdentity {
  type: DashboardSectionType;
  collectionId?: number | null;
}

export interface DashboardLayoutSection {
  type: DashboardSectionType;
  collectionId?: number;
  enabled: boolean;
  order?: number;
}

export type DashboardLayoutPayloadItem =
  UpdateDashboardLayoutSchemaType[number];

export function getDashboardSectionKey(
  section: DashboardSectionIdentity
): string {
  if (section.type === DashboardSectionType.COLLECTION) {
    return `${section.type}-${section.collectionId ?? "default"}`;
  }
  return `${section.type}-default`;
}

export function isSameDashboardSection(
  a: DashboardSectionIdentity,
  b: DashboardSectionIdentity
): boolean {
  if (a.type !== b.type) {
    return false;
  }
  if (a.type === DashboardSectionType.COLLECTION) {
    return a.collectionId === b.collectionId;
  }
  return true;
}

export function sortSectionsForInitialDisplay<T extends DashboardLayoutSection>(
  sections: readonly T[]
): T[] {
  const enabledSections = sections
    .filter((section) => section.enabled)
    .sort((a, b) => {
      if (a.order !== undefined && b.order !== undefined) {
        return a.order - b.order;
      }
      if (a.order !== undefined) return -1;
      if (b.order !== undefined) return 1;
      return 0;
    });

  const disabledSections = sections.filter((section) => !section.enabled);

  return [...enabledSections, ...disabledSections];
}

export function applyDisplayOrder<T extends DashboardLayoutSection>(
  sections: readonly T[],
  displayOrderKeys: readonly string[] | null
): T[] {
  if (displayOrderKeys === null) {
    return sortSectionsForInitialDisplay(sections);
  }

  const sectionByKey = new Map<string, T>();
  for (const section of sections) {
    sectionByKey.set(getDashboardSectionKey(section), section);
  }

  const ordered: T[] = [];
  const seenKeys = new Set<string>();

  for (const key of displayOrderKeys) {
    if (seenKeys.has(key)) continue;
    const section = sectionByKey.get(key);
    if (section) {
      ordered.push(section);
      seenKeys.add(key);
    }
  }

  for (const section of sections) {
    const key = getDashboardSectionKey(section);
    if (!seenKeys.has(key)) {
      ordered.push(section);
      seenKeys.add(key);
    }
  }

  return ordered;
}

export function assignEnabledOrders<T extends DashboardLayoutSection>(
  sections: readonly T[]
): T[] {
  let nextOrder = 0;
  return sections.map((section) =>
    section.enabled
      ? { ...section, order: nextOrder++ }
      : { ...section, order: undefined }
  );
}

export function toggleDashboardSection<T extends DashboardLayoutSection>(
  orderedSections: readonly T[],
  target: DashboardSectionIdentity
): T[] {
  const toggled = orderedSections.map((section) =>
    isSameDashboardSection(section, target)
      ? { ...section, enabled: !section.enabled }
      : section
  );

  return assignEnabledOrders(toggled);
}

export function reorderDashboardSections<T extends DashboardLayoutSection>(
  orderedSections: readonly T[],
  sourceKey: string,
  destKey: string,
  visibleKeys?: ReadonlySet<string> | readonly string[]
): T[] {
  if (sourceKey === destKey) {
    return [...orderedSections];
  }

  const visibleSet: ReadonlySet<string> | null =
    visibleKeys === undefined ? null : new Set<string>(visibleKeys);

  const participatingIndices: number[] = [];
  const participatingSections: T[] = [];

  orderedSections.forEach((section, index) => {
    if (!section.enabled) return;
    const key = getDashboardSectionKey(section);
    if (visibleSet !== null && !visibleSet.has(key)) return;
    participatingIndices.push(index);
    participatingSections.push(section);
  });

  const sourceIndex = participatingSections.findIndex(
    (section) => getDashboardSectionKey(section) === sourceKey
  );
  const destIndex = participatingSections.findIndex(
    (section) => getDashboardSectionKey(section) === destKey
  );

  if (sourceIndex < 0 || destIndex < 0) {
    return [...orderedSections];
  }

  const reorderedParticipating = [...participatingSections];
  const [moved] = reorderedParticipating.splice(sourceIndex, 1);
  reorderedParticipating.splice(destIndex, 0, moved);

  const nextSections = [...orderedSections];
  participatingIndices.forEach((slotIndex, i) => {
    nextSections[slotIndex] = reorderedParticipating[i];
  });

  return assignEnabledOrders(nextSections);
}

export function toDashboardLayoutPayload(
  sections: readonly DashboardLayoutSection[]
): UpdateDashboardLayoutSchemaType {
  return assignEnabledOrders(sections).map((section) => {
    const item: DashboardLayoutPayloadItem = {
      type: section.type,
      enabled: section.enabled,
    };

    if (
      section.type === DashboardSectionType.COLLECTION &&
      section.collectionId !== undefined
    ) {
      item.collectionId = section.collectionId;
    }

    if (section.enabled && section.order !== undefined) {
      item.order = section.order;
    }

    return item;
  });
}
