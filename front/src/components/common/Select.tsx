import { forwardRef, type SelectHTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

type Props = SelectHTMLAttributes<HTMLSelectElement>;

// 選ぶ欄（Input と同じ見た目）。大きさ・幅は className で変える（例: h-8・w-full）
const Select = forwardRef<HTMLSelectElement, Props>(function Select({ className, ...props }, ref) {
  return (
    <select
      ref={ref}
      {...props}
      className={twMerge(
        "h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground transition-colors outline-none focus:border-ring focus:ring-2 focus:ring-ring/30 disabled:opacity-50",
        className,
      )}
    />
  );
});

export default Select;
