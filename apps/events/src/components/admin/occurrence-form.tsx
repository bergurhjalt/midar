import type { EventOccurrence } from "@midar/db";
import Link from "next/link";
import { DateTimeField } from "@/components/time-select";
import { Button, buttonClass } from "@/components/ui";
import { saveOccurrenceAction } from "@/server/admin/actions";
import { Checkbox, Field, SelectInput, TextInput, toLocalInput } from "./forms";

export function OccurrenceForm({
  eventId,
  occurrence,
  venues,
}: {
  eventId: string;
  occurrence?: EventOccurrence;
  venues: { id: string; name: string }[];
}) {
  const status = occurrence?.status === "sold_out" ? "scheduled" : (occurrence?.status ?? "scheduled");
  return (
    <form action={saveOccurrenceAction} className="grid gap-4 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-3">
      <input type="hidden" name="eventId" value={eventId} />
      {occurrence ? <input type="hidden" name="id" value={occurrence.id} /> : null}
      <h3 className="font-display text-lg font-bold sm:col-span-3">{occurrence ? "Breyta dagsetningu" : "Ný dagsetning"}</h3>
      <Field label="Upphaf" hint="Íslenskur tími.">
        <DateTimeField name="startsAt" required defaultValue={toLocalInput(occurrence?.startsAt)} dateLabel="Dagsetning" hourLabel="Klukkustund" minuteLabel="Mínúta" />
      </Field>
      <Field label="Lok">
        <DateTimeField name="endsAt" defaultValue={toLocalInput(occurrence?.endsAt)} dateLabel="Lokadagur" hourLabel="Klukkustund" minuteLabel="Mínúta" />
      </Field>
      <Field label="Miðasala opnar" hint="Tómt = þegar í sölu.">
        <DateTimeField name="onSaleAt" defaultValue={toLocalInput(occurrence?.onSaleAt)} dateLabel="Söludagur" hourLabel="Klukkustund" minuteLabel="Mínúta" />
      </Field>
      <Field label="Annar staður" hint="Tómt = staður viðburðarins.">
        <SelectInput name="venueId" defaultValue={occurrence?.venueId ?? ""}>
          <option value="">Sami staður</option>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label="Verð frá (kr.)">
        <TextInput name="priceMin" type="number" min={0} step={1} defaultValue={occurrence?.priceMin ?? ""} />
      </Field>
      <Field label="Verð til (kr.)">
        <TextInput name="priceMax" type="number" min={0} step={1} defaultValue={occurrence?.priceMax ?? ""} />
      </Field>
      <Field label="Miðasala (URL)" className="sm:col-span-2">
        <TextInput name="ticketUrl" type="url" defaultValue={occurrence?.ticketUrl ?? ""} />
      </Field>
      <Field label="Staða">
        <SelectInput name="status" defaultValue={status}>
          <option value="scheduled">Á dagskrá</option>
          <option value="postponed">Frestað</option>
          <option value="cancelled">Aflýst</option>
        </SelectInput>
      </Field>
      <Checkbox name="soldOut" label="Uppselt" defaultChecked={occurrence?.soldOut ?? false} />
      <div className="flex items-center gap-3 sm:col-span-3">
        <Button type="submit" size="sm">
          {occurrence ? "Vista dagsetningu" : "Bæta við"}
        </Button>
        {occurrence ? (
          <Link href={`/admin/vidburdir/${eventId}`} className={buttonClass("ghost", "sm")}>
            Hætta við
          </Link>
        ) : null}
      </div>
    </form>
  );
}
