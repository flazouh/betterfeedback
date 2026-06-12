import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} data-slot="textarea" className={cn(styles.textarea, className)} {...props} />
  )
);

Textarea.displayName = "Textarea";
