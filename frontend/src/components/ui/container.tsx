import type { ComponentProps } from "react";

const widths = {
  narrow: "max-w-4xl",
  standard: "max-w-7xl",
  wide: "max-w-(--breakpoint-2xl)",
};

interface ContainerProps extends ComponentProps<"div"> {
  width?: keyof typeof widths;
}

export function Container({
  className = "",
  width = "standard",
  ...props
}: Readonly<ContainerProps>) {
  return <div className={`mx-auto w-full px-4 sm:px-8 lg:px-10 xl:px-12 ${widths[width]} ${className}`} {...props} />;
}
