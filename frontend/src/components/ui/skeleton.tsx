const shapes = {
  block: "min-h-20 w-full rounded-xl",
  text: "h-4 w-full rounded-full",
  circle: "size-12 shrink-0 rounded-full",
};

interface SkeletonProps {
  shape?: keyof typeof shapes;
  className?: string;
}

export function Skeleton({ shape = "block", className = "" }: Readonly<SkeletonProps>) {
  return <span aria-hidden="true" className={`block bg-secondary/60 motion-safe:animate-pulse ${shapes[shape]} ${className}`} />;
}
