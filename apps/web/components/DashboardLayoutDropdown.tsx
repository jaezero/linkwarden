import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "next-i18next";
import { Button } from "@/components/ui/button";
import TextInput from "./TextInput";
import { useCollections } from "@linkwarden/router/collections";
import { DashboardSectionType } from "@linkwarden/prisma/client";
import { useUser } from "@linkwarden/router/user";
import { useUpdateDashboardLayout } from "@linkwarden/router/dashboardData";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  DndContext,
  DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToParentElement } from "@dnd-kit/modifiers";
import { cn } from "@linkwarden/lib/utils";
import {
  applyDisplayOrder,
  DashboardLayoutSection,
  getDashboardSectionKey,
  reorderDashboardSections,
  sortSectionsForInitialDisplay,
  toDashboardLayoutPayload,
  toggleDashboardSection,
} from "@linkwarden/lib/dashboardLayout";
import toast from "react-hot-toast";

interface DashboardSectionOption extends DashboardLayoutSection {
  name: string;
}

export default function DashboardLayoutDropdown() {
  const { t } = useTranslation();
  const { data: user } = useUser();
  const { data: collections = [] } = useCollections();
  const updateDashboardLayout = useUpdateDashboardLayout();
  const [searchTerm, setSearchTerm] = useState("");
  const [displayOrderKeys, setDisplayOrderKeys] = useState<string[] | null>(
    null
  );
  const isDraggingRef = useRef(false);
  const dragResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (dragResetTimerRef.current !== null) {
        clearTimeout(dragResetTimerRef.current);
      }
    };
  }, []);

  const mouseSensor = useSensor(MouseSensor, {
    // Require the mouse to move by 10 pixels before activating
    activationConstraint: {
      distance: 10,
    },
  });
  const touchSensor = useSensor(TouchSensor, {
    // Press delay of 200ms, with tolerance of 5px of movement
    activationConstraint: {
      delay: 200,
      tolerance: 5,
    },
  });
  const sensors = useSensors(mouseSensor, touchSensor);

  const dashboardSections = useMemo(
    () => user?.dashboardSections ?? [],
    [user?.dashboardSections]
  );

  const defaultSections: DashboardSectionOption[] = useMemo(() => {
    const buildDefault = (
      type: DashboardSectionType,
      name: string
    ): DashboardSectionOption => {
      const existing = dashboardSections.find(
        (section) => section.type === type
      );
      return {
        type,
        name,
        enabled: Boolean(existing),
        order: existing?.order,
      };
    };

    return [
      buildDefault(DashboardSectionType.STATS, t("dashboard_stats")),
      buildDefault(DashboardSectionType.RECENT_LINKS, t("recent_links")),
      buildDefault(DashboardSectionType.PINNED_LINKS, t("pinned_links")),
    ];
  }, [dashboardSections, t]);

  const collectionSections: DashboardSectionOption[] = useMemo(
    () =>
      collections.map((collection) => {
        const existing = dashboardSections.find(
          (section) =>
            section.type === DashboardSectionType.COLLECTION &&
            section.collectionId === collection.id
        );
        return {
          type: DashboardSectionType.COLLECTION,
          name: collection.name,
          collectionId: collection.id,
          enabled: Boolean(existing),
          order: existing?.order,
        };
      }),
    [collections, dashboardSections]
  );

  const allSections = useMemo(
    () => [...defaultSections, ...collectionSections],
    [collectionSections, defaultSections]
  );

  const orderedSections = useMemo(
    () => applyDisplayOrder(allSections, displayOrderKeys),
    [allSections, displayOrderKeys]
  );

  const filteredSections = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) {
      return orderedSections;
    }

    return orderedSections.filter((section) =>
      section.name.toLowerCase().includes(query)
    );
  }, [orderedSections, searchTerm]);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      setDisplayOrderKeys(
        sortSectionsForInitialDisplay(allSections).map(getDashboardSectionKey)
      );
    } else {
      setDisplayOrderKeys(null);
    }
  };

  const handleDragStart = () => {
    if (dragResetTimerRef.current !== null) {
      clearTimeout(dragResetTimerRef.current);
      dragResetTimerRef.current = null;
    }
    isDraggingRef.current = true;
  };

  const scheduleDragReset = () => {
    if (dragResetTimerRef.current !== null) {
      clearTimeout(dragResetTimerRef.current);
    }
    dragResetTimerRef.current = setTimeout(() => {
      isDraggingRef.current = false;
      dragResetTimerRef.current = null;
    }, 0);
  };

  const handleCheckboxChange = (section: DashboardSectionOption) => {
    const updatedSections = toggleDashboardSection(orderedSections, section);
    const payload = toDashboardLayoutPayload(updatedSections);

    updateDashboardLayout.mutateAsync(payload, {
      onSettled: (_data, error) => {
        if (error) {
          toast.error(error.message);
        }
      },
    });
  };

  const handleReorder = (sourceId: string, destId: string) => {
    if (sourceId === destId) return;

    const visibleKeys = filteredSections.map(getDashboardSectionKey);
    const reorderedSections = reorderDashboardSections(
      orderedSections,
      sourceId,
      destId,
      visibleKeys
    );

    const currentOrderKeys = orderedSections.map(getDashboardSectionKey);
    const nextOrderKeys = reorderedSections.map(getDashboardSectionKey);
    const orderChanged = nextOrderKeys.some(
      (key, index) => key !== currentOrderKeys[index]
    );
    if (!orderChanged) return;

    const previousOrderKeys = displayOrderKeys;
    setDisplayOrderKeys(nextOrderKeys);

    const payload = toDashboardLayoutPayload(reorderedSections);

    updateDashboardLayout.mutateAsync(payload, {
      onSettled: (_data, error) => {
        if (error) {
          setDisplayOrderKeys((current) =>
            current === nextOrderKeys ? previousOrderKeys : current
          );
          toast.error(error.message);
        }
      },
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    scheduleDragReset();

    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }

    const sourceId = String(active.id);
    const destId = String(over.id);

    // Only allow reordering enabled sections
    const sourceSection = filteredSections.find(
      (s) => getDashboardSectionKey(s) === sourceId
    );
    const destSection = filteredSections.find(
      (s) => getDashboardSectionKey(s) === destId
    );
    if (sourceSection?.enabled && destSection?.enabled) {
      handleReorder(sourceId, destId);
    }
  };

  // Only include enabled sections in the sortable context
  const sortableItems = useMemo(
    () =>
      filteredSections
        .filter((section) => section.enabled)
        .map(getDashboardSectionKey),
    [filteredSections]
  );

  return (
    <DropdownMenu modal onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8">
          <i className="bi-pencil text-neutral" />
          {t("edit_layout")}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="min-w-72 pt-1 px-0 pb-0 select-none"
        align="end"
      >
        <div className="flex flex-col gap-1">
          <div className="flex flex-col gap-1 mx-2">
            <p className="text-xs font-bold text-neutral mb-1">
              {t("display_on_dashboard")}
            </p>

            <TextInput
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="py-0 bg-base-100"
              placeholder={t("search")}
            />
          </div>
          <DndContext
            modifiers={[restrictToParentElement]}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={scheduleDragReset}
            sensors={sensors}
          >
            <SortableContext
              items={sortableItems}
              strategy={verticalListSortingStrategy}
            >
              <ul className="max-h-60 overflow-y-auto px-2 pb-2">
                {filteredSections.map((section) => {
                  const color =
                    section.type === "COLLECTION"
                      ? collections.find((c) => c.id === section.collectionId)
                          ?.color
                      : undefined;

                  return (
                    <DraggableListItem
                      key={getDashboardSectionKey(section)}
                      section={{ ...section, color }}
                      onCheckboxChange={handleCheckboxChange}
                      shouldSuppressClick={() => isDraggingRef.current}
                    />
                  );
                })}

                {filteredSections.length === 0 && (
                  <li className="text-sm py-2 text-center text-neutral">
                    {t("no_results_found")}
                  </li>
                )}
              </ul>
            </SortableContext>
          </DndContext>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface DraggableListItemProps {
  section: DashboardSectionOption & { color?: string };
  onCheckboxChange: (section: DashboardSectionOption) => void;
  shouldSuppressClick: () => boolean;
}

function DraggableListItem({
  section,
  onCheckboxChange,
  shouldSuppressClick,
}: DraggableListItemProps) {
  const sectionId = getDashboardSectionKey(section);
  const inputId = `section-${sectionId}`;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: sectionId,
    disabled: !section.enabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      {...(section.enabled ? attributes : {})}
      {...(section.enabled && listeners ? listeners : {})}
      className={cn(
        "select-none px-1 flex items-center justify-between gap-2 rounded-sm hover:bg-neutral-content/40",
        isDragging ? "opacity-50 cursor-grabbing" : "cursor-pointer"
      )}
    >
      <label
        htmlFor={inputId}
        onClickCapture={(e) => {
          if (shouldSuppressClick()) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        className={cn(
          "flex flex-1 min-w-0 items-center gap-2 py-1 cursor-pointer",
          isDragging && "cursor-grabbing"
        )}
      >
        <input
          id={inputId}
          className="checkbox checkbox-primary cursor-pointer"
          type="checkbox"
          checked={section.enabled}
          onChange={() => {
            if (shouldSuppressClick()) return;
            onCheckboxChange(section);
          }}
        />
        <span
          className={cn(
            "text-sm",
            section.enabled ? "opacity-100" : "opacity-70"
          )}
        >
          <i
            className={`bi-${
              section.type === "STATS"
                ? "bar-chart-line"
                : section.type === "RECENT_LINKS"
                  ? "clock"
                  : section.type === "PINNED_LINKS"
                    ? "pin"
                    : "folder-fill"
            } ${section.type !== "COLLECTION" ? "text-primary" : ""} mr-1`}
            style={
              section.type === "COLLECTION" ? { color: section.color } : {}
            }
          />
          {section.name}
        </span>
      </label>

      <i
        className={cn(
          "bi-grip-vertical text-neutral shrink-0",
          section.enabled
            ? "opacity-100 cursor-grab active:cursor-grabbing"
            : "opacity-40"
        )}
      />
    </li>
  );
}
