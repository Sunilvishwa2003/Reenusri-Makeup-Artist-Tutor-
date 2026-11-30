import { Skeleton } from "@/components/ui/skeleton";

export default function LoadingAdmin() {
  return <div aria-busy="true" className="space-y-4" role="status"><p className="sr-only">Loading admin content</p><Skeleton className="h-12 w-52" /><Skeleton className="h-44 w-full" /></div>;
}
