import { Suspense } from "react";
import { DeveloperTools } from "../../src/components/organisms/DeveloperTools";
import { getLocale } from "../../src/i18n/getLocale";
import { LoadingStatus } from "../../src/components/templates/TeamTemplate/LoadingStatus";
import {
  getDeveloperAuditOptions,
  getDeveloperAuditPage,
  getDeveloperOverview,
} from "../../src/lib/developer";
import { TeamTemplate } from "../../src/components/templates/TeamTemplate";

type SearchParams = Record<string, string | string[] | undefined>;

const firstValue = (value: string | string[] | undefined): string | undefined =>
  typeof value === "string" ? value : value === undefined ? undefined : "\0";

const DeveloperPageContent = async ({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) => {
  const [locale, params] = await Promise.all([getLocale(), searchParams]);
  const filters = {
    action: firstValue(params.action),
    actor: firstValue(params.actor),
    from: firstValue(params.from),
    to: firstValue(params.to),
    cursor: firstValue(params.cursor),
  };
  const [overview, audit] = await Promise.all([
    getDeveloperOverview(locale),
    getDeveloperAuditPage(filters, locale),
  ]);

  return (
    <TeamTemplate>
      <DeveloperTools
        overview={overview}
        audit={audit}
        auditOptions={getDeveloperAuditOptions(locale)}
      />
    </TeamTemplate>
  );
};

const DeveloperPage = ({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) => (
  <Suspense
    fallback={
      <TeamTemplate>
        <LoadingStatus />
      </TeamTemplate>
    }
  >
    <DeveloperPageContent searchParams={searchParams} />
  </Suspense>
);

export default DeveloperPage;
