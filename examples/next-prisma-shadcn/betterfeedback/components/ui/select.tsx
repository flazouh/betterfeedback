import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => (
    <select ref={ref} data-slot="select" className={cn(styles.select, className)} {...props} />
  )
);

Select.displayName = "Select";
