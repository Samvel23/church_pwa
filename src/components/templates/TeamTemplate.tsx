import type { ReactNode } from "react";
import styles from "./TeamTemplate.module.scss";

interface TeamTemplateProps {
  children: ReactNode;
}

export const TeamTemplate = ({ children }: TeamTemplateProps) => (
  <main className={styles.page}>{children}</main>
);
