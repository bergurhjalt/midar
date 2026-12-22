import { Skeleton, Container } from "@/components/ui";

export default function Loading() {
  return (
    <Container className="pt-6">
      <Skeleton className="h-12 w-32" />
      <div className="mt-6 flex flex-col gap-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </Container>
  );
}
