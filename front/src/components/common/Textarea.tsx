import { forwardRef, type TextareaHTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

type Props = TextareaHTMLAttributes<HTMLTextAreaElement>;

// 複数行の入力欄（Input と同じ見た目）。高さは rows か className で変える
const Textarea = forwardRef<HTMLTextAreaElement, Props>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      {...props}
      className={twMerge(
        "w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 disabled:opacity-50",
        className,
      )}
    />
  );
});

export default Textarea;
