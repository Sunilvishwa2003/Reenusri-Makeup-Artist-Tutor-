import Link from "next/link";
import type { ComponentProps } from "react";

const variants = {
  primary: "border-transparent bg-inverse text-white hover:bg-action-hover",
  secondary: "border-transparent bg-secondary text-text hover:bg-secondary/75",
  outline: "border-control text-inverse hover:bg-secondary/35",
  ghost: "border-transparent text-action hover:bg-secondary/35",
  link: "border-transparent text-action underline underline-offset-4 hover:text-action-hover",
  inverse: "border-transparent bg-background text-inverse hover:bg-secondary",
  "inverse-outline": "border-secondary/75 text-background hover:bg-background/10",
};

const sizes = {
  sm: "min-h-11 px-3 text-sm",
  md: "min-h-12 px-5 text-sm",
  lg: "min-h-14 px-6 text-base",
  icon: "size-11 shrink-0",
};

interface ButtonAppearance {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  className?: string;
}

function buttonClasses({ variant = "primary", size = "md", className = "" }: ButtonAppearance) {
  return `inline-flex items-center justify-center gap-2 rounded-full border text-center font-semibold motion-safe:transition-[transform,background-color,border-color,color,box-shadow] motion-safe:duration-300 motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 disabled:pointer-events-none disabled:opacity-55 ${sizes[size]} ${variants[variant]} ${className}`;
}

interface ButtonProps extends ComponentProps<"button">, ButtonAppearance {
  size?: ButtonAppearance["size"];
}

export function Button({ variant, size, className, type = "button", ...props }: Readonly<ButtonProps>) {
  return <button className={buttonClasses({ variant, size, className })} type={type} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & ButtonAppearance;

export function ButtonLink({ variant, size, className, ...props }: Readonly<ButtonLinkProps>) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}
