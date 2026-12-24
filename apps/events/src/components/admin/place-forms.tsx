import type { Organizer, Venue } from "@midar/db";
import { Button } from "@/components/ui";
import { saveOrganizerAction, saveVenueAction } from "@/server/admin/actions";
import { Field, TextArea, TextInput } from "./forms";

export function VenueForm({ venue }: { venue?: Venue }) {
  return (
    <form action={saveVenueAction} className="grid gap-5 sm:grid-cols-2">
      {venue ? <input type="hidden" name="id" value={venue.id} /> : null}
      <Field label="Nafn" className="sm:col-span-2">
        <TextInput name="name" required maxLength={200} defaultValue={venue?.name} />
      </Field>
      <Field label="Heimilisfang">
        <TextInput name="address" defaultValue={venue?.address ?? ""} />
      </Field>
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <Field label="Póstnúmer">
          <TextInput name="postalCode" inputMode="numeric" defaultValue={venue?.postalCode ?? ""} />
        </Field>
        <Field label="Bær">
          <TextInput name="city" defaultValue={venue?.city ?? ""} />
        </Field>
      </div>
      <Field label="Breiddargráða (lat)">
        <TextInput name="lat" type="number" step="any" defaultValue={venue?.lat ?? ""} />
      </Field>
      <Field label="Lengdargráða (lng)">
        <TextInput name="lng" type="number" step="any" defaultValue={venue?.lng ?? ""} />
      </Field>
      <Field label="Vefsíða">
        <TextInput name="url" type="url" defaultValue={venue?.url ?? ""} />
      </Field>
      <Field label="Mynd (URL)">
        <TextInput name="imageUrl" type="url" defaultValue={venue?.imageUrl ?? ""} />
      </Field>
      <Field label="Lýsing" className="sm:col-span-2">
        <TextArea name="description" maxLength={2000} defaultValue={venue?.description ?? ""} />
      </Field>
      <Field label="Lýsing á ensku" className="sm:col-span-2">
        <TextArea name="descriptionEn" maxLength={2000} defaultValue={venue?.descriptionI18n?.en ?? ""} />
      </Field>
      <Field label="Lýsing á þýsku" className="sm:col-span-2">
        <TextArea name="descriptionDe" maxLength={2000} defaultValue={venue?.descriptionI18n?.de ?? ""} />
      </Field>
      <Field label="Lýsing á frönsku" className="sm:col-span-2">
        <TextArea name="descriptionFr" maxLength={2000} defaultValue={venue?.descriptionI18n?.fr ?? ""} />
      </Field>
      <Field label="Lýsing á spænsku" className="sm:col-span-2">
        <TextArea name="descriptionEs" maxLength={2000} defaultValue={venue?.descriptionI18n?.es ?? ""} />
      </Field>
      <Field label="Lýsing á ítölsku" className="sm:col-span-2">
        <TextArea name="descriptionIt" maxLength={2000} defaultValue={venue?.descriptionI18n?.it ?? ""} />
      </Field>
      <Field label="Lýsing á pólsku" className="sm:col-span-2">
        <TextArea name="descriptionPl" maxLength={2000} defaultValue={venue?.descriptionI18n?.pl ?? ""} />
      </Field>
      <Field label="Lýsing á kínversku" className="sm:col-span-2">
        <TextArea name="descriptionZh" maxLength={2000} defaultValue={venue?.descriptionI18n?.zh ?? ""} />
      </Field>
      <Field label="Lýsing á japönsku" className="sm:col-span-2">
        <TextArea name="descriptionJa" maxLength={2000} defaultValue={venue?.descriptionI18n?.ja ?? ""} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit">{venue ? "Vista breytingar" : "Stofna stað"}</Button>
      </div>
    </form>
  );
}

export function OrganizerForm({ organizer, compact = false }: { organizer?: Organizer; compact?: boolean }) {
  return (
    <form action={saveOrganizerAction} className={compact ? "grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end" : "grid gap-5 sm:grid-cols-2"}>
      {organizer ? <input type="hidden" name="id" value={organizer.id} /> : null}
      <Field label="Nafn">
        <TextInput name="name" required maxLength={200} defaultValue={organizer?.name} />
      </Field>
      <Field label="Vefsíða">
        <TextInput name="url" type="url" defaultValue={organizer?.url ?? ""} />
      </Field>
      <Field label="Netfang">
        <TextInput name="email" type="email" defaultValue={organizer?.email ?? ""} />
      </Field>
      <div className={compact ? "" : "sm:col-span-2"}>
        <Button type="submit" size={compact ? "md" : "md"}>
          {organizer ? "Vista breytingar" : "Stofna"}
        </Button>
      </div>
    </form>
  );
}
