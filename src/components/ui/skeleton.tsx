import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("jm-skel rounded-md text-foreground", className)} {...props} />;
}

export { Skeleton };
