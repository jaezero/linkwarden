import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import useLocalSettingsStore from "@/store/localSettings";
import { ViewMode } from "@linkwarden/types/global";
import { useTranslation } from "next-i18next";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useEffect } from "react";

type Props = {
  viewMode: ViewMode;
  setViewMode: React.Dispatch<React.SetStateAction<ViewMode>>;
  dashboard?: boolean;
};

export default function ViewDropdown({
  viewMode,
  setViewMode,
  dashboard,
}: Props) {
  const { settings, updateSettings } = useLocalSettingsStore((s) => s);
  const { t } = useTranslation();

  useEffect(() => {
    updateSettings({ viewMode });
  }, [viewMode, updateSettings]);

  const onChangeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    updateSettings({ viewMode: mode });
  };

  const toggleShow = (key: keyof typeof settings.show) => {
    updateSettings({
      show: { ...settings.show, [key]: !settings.show[key] },
    });
  };

  const onColumnsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateSettings({ columns: Number(e.target.value) });
  };

  const visibleShows = (
    Object.keys(settings.show) as (keyof typeof settings.show)[]
  ).filter((key) => {
    if (!dashboard && settings.viewMode === ViewMode.List)
      return key !== "tags" && key !== "image" && key !== "description";
    if (dashboard || settings.viewMode === ViewMode.Card)
      return key !== "tags" && key !== "description";
    return true;
  });

  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t("view")}>
                {dashboard || viewMode === ViewMode.Card ? (
                  <i className="bi-grid text-neutral" aria-hidden="true"></i>
                ) : viewMode === ViewMode.Masonry ? (
                  <i
                    className="bi-columns-gap text-neutral"
                    aria-hidden="true"
                  ></i>
                ) : (
                  <i
                    className="bi-view-stacked text-neutral"
                    aria-hidden="true"
                  ></i>
                )}
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t("view")}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DropdownMenuContent sideOffset={4} align="end">
        {!dashboard && (
          <>
            <div className="px-1">
              <p className="text-xs font-bold text-neutral mb-1">{t("view")}</p>
              <div className="flex gap-1 border-border">
                {[
                  {
                    mode: ViewMode.Card,
                    icon: "bi-grid",
                    label: t("view_card"),
                  },
                  {
                    mode: ViewMode.Masonry,
                    icon: "bi-columns-gap",
                    label: t("view_masonry"),
                  },
                  {
                    mode: ViewMode.List,
                    icon: "bi-view-stacked",
                    label: t("view_list"),
                  },
                ].map(({ mode, icon, label }) => (
                  <Button
                    key={mode}
                    variant="ghost"
                    size="sm"
                    aria-pressed={viewMode === mode}
                    onClick={() => onChangeViewMode(mode)}
                    className={
                      `flex-1 flex-col gap-1 h-auto py-1.5 px-2 text-xs whitespace-normal leading-tight ` +
                      (viewMode === mode
                        ? "bg-primary/20 hover:bg-primary/20"
                        : "hover:bg-neutral/20")
                    }
                  >
                    <i
                      className={`${icon} text-sm text-neutral`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </Button>
                ))}
              </div>
            </div>

            <DropdownMenuSeparator />
          </>
        )}

        <p className="text-xs font-bold text-neutral px-1 mb-1">{t("show")}</p>
        {visibleShows.map((key) => (
          <DropdownMenuCheckboxItem
            key={key}
            checked={settings.show[key]}
            onSelect={(e) => {
              e.preventDefault();
              toggleShow(key);
            }}
          >
            {t(key)}
          </DropdownMenuCheckboxItem>
        ))}

        {!dashboard && settings.viewMode !== ViewMode.List && (
          <>
            <DropdownMenuSeparator />

            <div className="px-1">
              <p className="text-xs font-bold text-neutral mb-1">
                {t("columns")}:{" "}
                {settings.columns === 0 ? t("default") : settings.columns}
              </p>
              <input
                type="range"
                min={0}
                max={8}
                step={1}
                value={settings.columns}
                onChange={onColumnsChange}
                className="range range-xs range-primary w-full"
              />
              <div className="flex justify-between text-xs text-neutral select-none px-1">
                {Array.from({ length: 9 }).map((_, i) => (
                  <span key={i}>|</span>
                ))}
              </div>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
