import { ButtonLink, EmptyState } from "@/components/ui";

export default function AdminNotFound() {
  return (
    <EmptyState title="Fannst ekki">
      <div className="mt-4">
        <ButtonLink href="/admin" variant="secondary">
          Á yfirlit
        </ButtonLink>
      </div>
    </EmptyState>
  );
}
