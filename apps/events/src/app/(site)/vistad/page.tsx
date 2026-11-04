import type { Metadata } from "next";
import Link from "next/link";
import { EventGrid } from "@/components/event-card";
import { Container, EmptyState, PageTitle } from "@/components/ui";
import { plural } from "@/lib/format";
import { listSavedEvents } from "@/server/data/saved";
import { readDeviceId } from "@/server/device";

export const metadata: Metadata = { title: "Vistað", robots: { index: false } };

export default async function SavedPage() {
  const deviceId = await readDeviceId();
  const items = deviceId ? await listSavedEvents(deviceId) : [];
  const n = items.length;
  return (
    <Container>
      <PageTitle
        sub={
          n
            ? `${n} ${plural(n, "vistaður viðburður", "vistaðir viðburðir")} á þessu tæki.`
            : "Viðburðir sem þú vistar með hjartanu birtast hér, á þessu tæki, án innskráningar."
        }
      >
        Vistað
      </PageTitle>
      {n === 0 ? (
        <EmptyState title="Ekkert vistað enn">
          <Link href="/vidburdir" className="font-semibold text-accent hover:underline">
            Skoðaðu viðburði
          </Link>{" "}
          og ýttu á hjartað.
        </EmptyState>
      ) : (
        <>
          <h2 className="sr-only">Vistaðir viðburðir</h2>
          <EventGrid events={items} priorityCount={4} />
        </>
      )}
    </Container>
  );
}
