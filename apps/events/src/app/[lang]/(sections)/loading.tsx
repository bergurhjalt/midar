import { Skeleton, Container } from "@/components/ui";

export default function Loading() {
  return (
    <Container className="pt-6">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-4 h-12 w-full max-w-xl" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </Container>
  );
}
