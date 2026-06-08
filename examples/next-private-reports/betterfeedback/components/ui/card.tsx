import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export type CardProps = React.ComponentProps<"div"> & {
  asChild?: boolean;
};

type SlottedChildProps = React.HTMLAttributes<HTMLElement> & {
  "data-slot"?: string;
};

export const Card = ({ className, asChild = false, children, ...props }: CardProps) => {
  const cardClassName = cn(styles.card, className);

  if (asChild && React.isValidElement<SlottedChildProps>(children)) {
    return React.cloneElement(children, {
      ...props,
      "data-slot": "card",
      className: cn(cardClassName, children.props.className)
    });
  }

  return (
    <div data-slot="card" className={cardClassName} {...props}>
      {children}
    </div>
  );
};

export const CardHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-header" className={cn(styles.cardHeader, className)} {...props} />
);

export const CardTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-title" className={cn(styles.cardTitle, className)} {...props} />
);

export const CardDescription = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-description" className={cn(styles.cardDescription, className)} {...props} />
);

export const CardAction = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-action" className={cn(styles.cardAction, className)} {...props} />
);

export const CardContent = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-content" className={cn(styles.cardContent, className)} {...props} />
);

export const CardFooter = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-footer" className={cn(styles.cardFooter, className)} {...props} />
);
