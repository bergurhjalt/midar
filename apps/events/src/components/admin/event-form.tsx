import type { Event } from "@midar/db";
import { Button } from "@/components/ui";
import { saveEventAction } from "@/server/admin/actions";
import { Checkbox, Field, SelectInput, TextArea, TextInput } from "./forms";

type Option = { id: string; name: string };

export function EventForm({
  event,
  categorySlugs = [],
  categories,
  venues,
  organizers,
}: {
  event?: Event;
  categorySlugs?: string[];
  categories: { slug: string; name: string }[];
  venues: Option[];
  organizers: Option[];
}) {
  const status = event?.status === "sold_out" ? "scheduled" : (event?.status ?? "scheduled");
  return (
    <form action={saveEventAction} className="grid gap-5 sm:grid-cols-2">
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      <Field label="Titill" className="sm:col-span-2">
        <TextInput name="title" required maxLength={200} defaultValue={event?.title} />
      </Field>
      <Field label="Enskur titill (valfrjálst, birtist á /en)" className="sm:col-span-2">
        <TextInput name="titleEn" maxLength={200} defaultValue={event?.titleEn ?? ""} />
      </Field>
      <Field label="Lýsing" className="sm:col-span-2">
        <TextArea name="description" maxLength={5000} defaultValue={event?.description ?? ""} />
      </Field>
      <Field label="Mynd (URL)" hint="Myndir frá images.unsplash.com eru bestaðar; annað birtist óbreytt.">
        <TextInput name="imageUrl" type="url" defaultValue={event?.imageUrl ?? ""} />
      </Field>
      <Field label="Miðasala / upplýsingar (URL)">
        <TextInput name="url" type="url" defaultValue={event?.url ?? ""} />
      </Field>
      <Field label="Staður">
        <SelectInput name="venueId" defaultValue={event?.venueId ?? ""}>
          <option value="">Enginn</option>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label="Skipuleggjandi">
        <SelectInput name="organizerId" defaultValue={event?.organizerId ?? ""}>
          <option value="">Enginn</option>
          {organizers.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label="Staða">
        <SelectInput name="status" defaultValue={status}>
          <option value="scheduled">Á dagskrá</option>
          <option value="postponed">Frestað</option>
          <option value="cancelled">Aflýst</option>
        </SelectInput>
      </Field>
      <Field label="Vinsældir" hint="Tala frá uppruna; vistanir bætast ofan á.">
        <TextInput name="popularity" type="number" min={0} step={1} defaultValue={event?.popularity ?? 0} />
      </Field>
      <Field label="Verð frá (kr.)">
        <TextInput name="priceMin" type="number" min={0} step={1} defaultValue={event?.priceMin ?? ""} />
      </Field>
      <Field label="Verð til (kr.)">
        <TextInput name="priceMax" type="number" min={0} step={1} defaultValue={event?.priceMax ?? ""} />
      </Field>
      <Checkbox name="isFree" label="Án miðasölu" defaultChecked={event?.isFree ?? false} />
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-semibold">Flokkar</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {categories.map((c) => (
            <Checkbox key={c.slug} name="categories" value={c.slug} label={c.name} defaultChecked={categorySlugs.includes(c.slug)} className="h-9" />
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <Button type="submit">{event ? "Vista breytingar" : "Stofna viðburð"}</Button>
      </div>
    </form>
  );
}
