import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "default" | "secondary" | "destructive" | "outline" | "ghost" | "link";

export type BadgeProps = React.ComponentProps<"span"> & {
  variant?: BadgeVariant;
  asChild?: boolean;
};

type SlottedChildProps = React.HTMLAttributes<HTMLElement> & {
  "data-slot"?: string;
  "data-variant"?: string;
};

export const Badge = ({ className, variant = "default", asChild = false, children, ...props }: BadgeProps) => {
  const badgeClassName = cn("bf-badge", `bf-badge--variant-${variant}`, className);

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
