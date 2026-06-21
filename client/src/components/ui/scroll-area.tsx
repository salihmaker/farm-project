import { type HTMLAttributes, forwardRef } from "react";

export const ScrollArea = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = "", children, ...props }, ref) => (
    <div ref={ref} className={`overflow-y-auto ${className}`} {...props}>
      {children}
    </div>
  )
);
ScrollArea.displayName = "ScrollArea";
