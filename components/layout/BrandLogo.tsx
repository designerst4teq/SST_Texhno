import React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  variant = "light",
  compact = false,
  className,
}: {
  variant?: "light" | "dark";
  compact?: boolean;
  className?: string;
}) {
  const isLightText = variant === "light";
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm",
          isLightText
            ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white ring-1 ring-white/20"
            : "bg-navy-900 text-white ring-1 ring-brand-600/30"
        )}
      >
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-7 w-7"
          aria-hidden="true"
        >
          <path
            d="M18 3L5 8.5V17.5C5 25.1 10.5 31.8 18 33.5C25.5 31.8 31 25.1 31 17.5V8.5L18 3Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
            fill="rgba(255,255,255,0.08)"
          />
          <text
            x="18"
            y="22.5"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="800"
            fill="currentColor"
            fontFamily="system-ui, sans-serif"
            letterSpacing="0.5"
          >
            SST
          </text>
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              "truncate text-sm font-bold tracking-tight",
              isLightText ? "text-white" : "text-navy-900"
            )}
          >
            SST Techno-Creatives
          </div>
          <div
            className={cn(
              "truncate text-[10px] font-semibold tracking-wider uppercase",
              isLightText ? "text-blue-300" : "text-brand-600"
            )}
          >
            SAFE • SECURE • TRUSTWORTHY
          </div>
        </div>
      )}
    </div>
  );
}
