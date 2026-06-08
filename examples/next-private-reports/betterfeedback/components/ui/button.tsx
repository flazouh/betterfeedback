import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export type ButtonVariant = "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
export type ButtonSize = "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
};

type SlottedChildProps = React.HTMLAttributes<HTMLElement> & {
  "data-slot"?: string;
  "data-variant"?: string;
  "data-size"?: string;
};

const sizeClassBySize: Record<ButtonSize, string | undefined> = {
  default: styles.size_default,
  xs: styles.size_xs,
  sm: styles.size_sm,
  lg: styles.size_lg,
  icon: styles.size_icon,
  "icon-xs": styles.size_icon_xs,
  "icon-sm": styles.size_icon_sm,
  "icon-lg": styles.size_icon_lg
};

const variantClassByVariant: Record<ButtonVariant, string | undefined> = {
  default: styles.variant_default,
  destructive: styles.variant_destructive,
  outline: styles.variant_outline,
  secondary: styles.variant_secondary,
  ghost: styles.variant_ghost,
  link: styles.variant_link
};

export const Button = ({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  children,
  ...props
}: ButtonProps) => {
  const buttonClassName = cn(styles.button, variantClassByVariant[variant], sizeClassBySize[size], className);

  if (asChild && React.isValidElement<SlottedChildProps>(children)) {
    return React.cloneElement(children, {
      ...props,
      "data-slot": "button",
      "data-variant": variant,
      "data-size": size,
      className: cn(buttonClassName, children.props.className)
    });
  }

  return (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonClassName}
      {...props}
    >
      {children}
    </button>
  );
};
