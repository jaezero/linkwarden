import { ComponentType, useEffect, useState } from "react";
import CreatableSelect from "react-select/creatable";
import { components, InputActionMeta, MenuListProps } from "react-select";
import { styles } from "./styles";
import { ArchivalTagOption, Option } from "@linkwarden/types/inputSelect";
import { useTags } from "@linkwarden/router/tags";
import { useTranslation } from "next-i18next";
import { TagSort } from "@linkwarden/types/global";

const DefaultMenuList = components.MenuList as ComponentType<MenuListProps>;

const MenuList = (props: MenuListProps) => (
  <DefaultMenuList {...props}>
    {props.children}
    {props.selectProps.isLoading && (
      <div aria-hidden>
        {["w-1/3", "w-1/2", "w-1/4"].map((width) => (
          // Same height as an option row.
          <div key={width} className="px-3 py-2.5">
            <div className={`skeleton h-4 ${width}`}></div>
          </div>
        ))}
      </div>
    )}
  </DefaultMenuList>
);

type Props = {
  onChange: (e: any) => void;
  options?: Option[] | ArchivalTagOption[];
  isArchivalSelection?: boolean;
  defaultValue?: {
    value?: number;
    label: string;
  }[];
  autoFocus?: boolean;
  onBlur?: any;
};

export default function TagSelection({
  onChange,
  options,
  isArchivalSelection,
  defaultValue,
  autoFocus,
  onBlur,
}: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const {
    data: tags = [],
    isLoading,
    isPending,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useTags(undefined, {
    sort: TagSort.NameAZ,
    search: searchQuery,
    enabled: !isArchivalSelection,
  });
  const { t } = useTranslation();

  const [tagOptions, setTagOptions] = useState<Option[]>([]);

  useEffect(() => {
    if (isArchivalSelection || isLoading || isPending) return;

    const formattedTags: Option[] = tags.map((e: any) => ({
      value: e.id,
      label: e.name,
    }));

    if (!searchQuery.trim()) {
      setTagOptions(formattedTags);
      return;
    }

    setTagOptions((prev) => {
      const seen = new Set<string | number | undefined>();
      const merged: Option[] = [];

      for (const opt of formattedTags) {
        if (!seen.has(opt.value)) {
          seen.add(opt.value);
          merged.push(opt);
        }
      }

      for (const opt of prev) {
        if (!seen.has(opt.value)) {
          seen.add(opt.value);
          merged.push(opt);
        }
      }

      return merged;
    });
  }, [tags, isLoading, isPending, searchQuery, isArchivalSelection]);

  return (
    <CreatableSelect
      isClearable={false}
      className="react-select-container text-sm"
      classNamePrefix="react-select"
      onChange={onChange}
      options={isArchivalSelection ? options : tagOptions}
      styles={styles}
      value={isArchivalSelection ? [] : undefined}
      defaultValue={isArchivalSelection ? undefined : defaultValue}
      placeholder={t("tag_selection_placeholder")}
      isMulti
      autoFocus={autoFocus}
      onBlur={onBlur}
      isLoading={!isArchivalSelection && (isLoading || isFetchingNextPage)}
      allowCreateWhileLoading
      isValidNewOption={(
        inputValue: string,
        selectValue: readonly any[],
        selectOptions: readonly any[]
      ) => {
        const trimmed = inputValue.trim().toLowerCase();
        if (!trimmed) return false;

        const matchesLabel = (opt: any) =>
          typeof opt?.label === "string" &&
          opt.label.trim().toLowerCase() === trimmed;

        return (
          !selectValue.some(matchesLabel) && !selectOptions.some(matchesLabel)
        );
      }}
      components={{
        MenuList,
        LoadingIndicator: () => null,
        LoadingMessage: () => null,
      }}
      onInputChange={(value: string, { action }: InputActionMeta) => {
        if (action === "input-change") setSearchQuery(value);
        else if (
          action === "input-blur" ||
          action === "menu-close" ||
          action === "set-value"
        )
          setSearchQuery("");
      }}
      onMenuScrollToBottom={() => {
        if (!hasNextPage || isFetchingNextPage) return;
        fetchNextPage();
      }}
    />
  );
}
