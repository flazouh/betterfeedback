import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export type BadgeVariant = "default" | "secondary" | "destructive" | "outline" | "ghost" | "link";

export type BadgeProps = React.ComponentProps<"span"> & {
  variant?: BadgeVariant;
  asChild?: boolean;
};

type SlottedChildProps = React.HTMLAttributes<HTMLElement> & {
  "data-slot"?: string;
  "data-variant"?: string;
};

const variantClassByVariant: Record<BadgeVariant, string | undefined> = {
  default: styles.badgeVariant_default,
  secondary: styles.badgeVariant_secondary,
  destructive: styles.badgeVariant_destructive,
  outline: styles.badgeVariant_outline,
  ghost: styles.badgeVariant_ghost,
  link: styles.badgeVariant_link
};

export const Badge = ({ className, variant = "default", asChild = false, children, ...props }: BadgeProps) => {
  const badgeClassName = cn(styles.badge, variantClassByVariant[variant], className);

  if (asChild && React.isValidElement<SlottedChildProps>(children)) {
    return React.cloneElement(children, {
      ...props,
      "data-slot": "badge",
      "data-variant": variant,
      className: cn(badgeClassName, children.props.className)
    });
  }

  return (
    <span data-slot="badge" data-variant={variant} className={badgeClassName} {...props}>
      {children}
    </span>
  );
};
