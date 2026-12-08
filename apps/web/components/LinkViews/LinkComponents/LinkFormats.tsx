import {
  FormatStatus,
  getFormatStatus,
  PreservedFormat,
} from "@linkwarden/lib/formatStats";
import {
  ArchivedFormat,
  LinkIncludingShortenedCollectionAndTags,
} from "@linkwarden/types/global";
import { useTranslation } from "next-i18next";
import Link from "next/link";
import { useRouter } from "next/router";

export default function LinkFormats({
  link,
}: {
  link: LinkIncludingShortenedCollectionAndTags;
}) {
  const { t } = useTranslation();

  const router = useRouter();

  const isPublic = router.pathname.startsWith("/public");
  const prefix = isPublic ? "/public" : "";

  const formats: {
    key: PreservedFormat;
    label: string;
    icon: string;
    href: string;
    status: FormatStatus;
  }[] = [
    {
      key: "monolith",
      label: t("webpage"),
      icon: "bi-filetype-html",
      href: `${prefix}/preserved/${link?.id}?format=${ArchivedFormat.monolith}`,
      status: getFormatStatus(link, "monolith"),
    },
    {
      key: "image",
      label: t("screenshot"),
      icon: "bi-file-earmark-image",
      href: `${prefix}/preserved/${link?.id}?format=${
        link?.image?.endsWith("png") ? ArchivedFormat.png : ArchivedFormat.jpeg
      }`,
      status: getFormatStatus(link, "image"),
    },
    {
      key: "pdf",
      label: t("pdf"),
      icon: "bi-file-earmark-pdf",
      href: `${prefix}/preserved/${link?.id}?format=${ArchivedFormat.pdf}`,
      status: getFormatStatus(link, "pdf"),
    },
    {
      key: "readable",
      label: t("readable"),
      icon: "bi-file-earmark-text",
      href: `${prefix}/preserved/${link?.id}?format=${ArchivedFormat.readability}`,
      status: getFormatStatus(link, "readable"),
    },
  ];

  const hasPending = formats.some((format) => format.status === "pending");

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral">
      {formats.map((format) => {
        if (format.status === "available") {
          return (
            <Link
              key={format.key}
              href={format.href}
              target="_blank"
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="inline-flex items-center gap-1 hover:opacity-70 hover:underline duration-100"
              title={format.label}
            >
              <i className={`${format.icon} leading-none`} aria-hidden="true" />
              <span>{format.label}</span>
            </Link>
          );
        }

        if (format.status === "unavailable") {
          return (
            <span
              key={format.key}
              className="inline-flex items-center opacity-50"
            >
              {format.label}: {t("not_available")}
            </span>
          );
        }

        return null;
      })}

      {hasPending && (
        <span className="inline-flex items-center gap-1" role="status">
          <span
            className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
            aria-hidden="true"
          />
          <span>{t("generating_copies")}</span>
        </span>
      )}
    </div>
  );
}
