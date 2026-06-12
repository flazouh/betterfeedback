import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, ...props }, ref) => (
    <input ref={ref} data-slot="input" className={cn(styles.input, className)} {...props} />
  )
);

Input.displayName = "Input";
