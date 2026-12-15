import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?:
    | "primary"
    | "default"
    | "outline"
    | "ghost"
    | "secondary"
    | "destructive";
  size?: "sm" | "md" | "lg" | "icon";
  fullWidth?: boolean;
};

export function Button({
  loading,
  variant = "primary",
  size = "md",
  fullWidth,
  className = "",
  children,
  disabled,
  ...props
}: Props) {
  const base =
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 disabled:cursor-not-allowed motion-reduce:transition-none";

  const sizeClasses = {
    sm: "min-h-9 px-2.5 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-5 py-3 text-base",
    icon: "size-11 p-2",
  };

  const variants = {
    primary: "bg-primary text-primary-foreground hover:opacity-90",
    default: "bg-primary text-primary-foreground hover:opacity-90",
    outline: "border border-border bg-card text-foreground hover:bg-accent",
    ghost: "text-muted-foreground hover:text-foreground hover:bg-accent",
    secondary: "bg-muted text-foreground hover:bg-muted/80",
    destructive:
      "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  };

  const width = fullWidth ? "w-full" : "";

  return (
    <button
      type="button"
      className={`${base} ${sizeClasses[size]} ${variants[variant]} ${width} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? "Cargando…" : children}
    </button>
  );
}
