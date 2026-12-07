"use client";

import { useT } from "../../../i18n/LocaleProvider";

export const LoadingStatus = () => {
  const t = useT();
  return <p role="status">{t("common.loading")}</p>;
};
