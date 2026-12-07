import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TeamTemplate } from "@/components/templates/TeamTemplate";
import { getLocale } from "../../src/i18n/getLocale";
import { getT } from "../../src/i18n/getT";
import { AccountForm } from "../../src/components/organisms/AccountForm";
import { getCurrentUser, requireApprovedUser } from "../../src/lib/auth";
import styles from "./AccountPage.module.scss";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = getT(await getLocale());
  return { title: t("account.title") };
};

const AccountPage = async () => {
  const locale = await getLocale();
  const t = getT(locale);
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    redirect("/");
  }
  const user = await requireApprovedUser();

  return (
    <TeamTemplate>
      <section className={styles.page} aria-labelledby="account-heading">
        <Link href="/">{t("account.back")}</Link>
        <h1 id="account-heading">{t("account.title")}</h1>
        <p>{t("account.description")}</p>
        <AccountForm displayName={user.displayName} />
      </section>
    </TeamTemplate>
  );
};

export default AccountPage;
