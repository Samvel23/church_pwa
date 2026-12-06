import type { HTMLAttributes } from "react";
import styles from "./Badge.module.scss";

type BadgeVariant = "neutral" | "success" | "warning" | "danger";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export const Badge = ({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) => (
  <span
    {...props}
    className={[styles.badge, styles[variant], className]
      .filter(Boolean)
      .join(" ")}
  />
);
