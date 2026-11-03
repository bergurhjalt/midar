"use client";

import type { ComponentPropsWithoutRef } from "react";
import { buttonClass } from "@/components/ui";

/** Submit button that asks before submitting its form. For deletes. */
export function ConfirmSubmit({ confirm: question, className, children, ...props }: ComponentPropsWithoutRef<"button"> & { confirm: string }) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(question)) e.preventDefault();
      }}
      className={className ?? buttonClass("ghost", "sm", "text-accent hover:bg-accent-soft")}
      {...props}
    >
      {children}
    </button>
  );
}
