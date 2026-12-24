import type { Festival } from "@midar/db";
import { saveFestivalAction } from "@/server/admin/retention-actions";
import { Button } from "../ui";
import { Field, TextArea, TextInput } from "./forms";

export function FestivalForm({ festival }: { festival?: Festival }) {
  return (
    <form action={saveFestivalAction} className="grid gap-5 sm:grid-cols-2">
      {festival ? <input type="hidden" name="id" value={festival.id} /> : null}
      <Field label="Heiti">
        <TextInput name="name" required maxLength={160} defaultValue={festival?.name} />
      </Field>
      {festival ? (
        <Field label="Slóð">
          <TextInput value={`/hatidir/${festival.slug}`} readOnly disabled />
        </Field>
      ) : (
        <Field label="Slóð (valfrjálst)" hint="Búin til úr heitinu ef autt.">
          <TextInput name="slug" pattern="[a-z0-9-]{2,80}" />
        </Field>
      )}
      <Field label="Fyrsti dagur">
        <TextInput name="startsOn" type="date" required defaultValue={festival?.startsOn} />
      </Field>
      <Field label="Síðasti dagur">
        <TextInput name="endsOn" type="date" required defaultValue={festival?.endsOn} />
      </Field>
      <Field label="Forsíðumynd (https)" className="sm:col-span-2">
        <TextInput name="heroImageUrl" type="url" defaultValue={festival?.heroImageUrl ?? ""} />
      </Field>
      <Field label="Vefur hátíðarinnar" className="sm:col-span-2">
        <TextInput name="url" type="url" defaultValue={festival?.url ?? ""} />
      </Field>
      <Field label="Lýsing" className="sm:col-span-2">
        <TextArea name="description" maxLength={4000} defaultValue={festival?.description ?? ""} />
      </Field>
      <Field label="Lýsing á ensku" className="sm:col-span-2">
        <TextArea name="descriptionEn" maxLength={4000} defaultValue={festival?.descriptionI18n?.en ?? ""} />
      </Field>
      <Field label="Lýsing á þýsku" className="sm:col-span-2">
        <TextArea name="descriptionDe" maxLength={4000} defaultValue={festival?.descriptionI18n?.de ?? ""} />
      </Field>
      <Field label="Lýsing á frönsku" className="sm:col-span-2">
        <TextArea name="descriptionFr" maxLength={4000} defaultValue={festival?.descriptionI18n?.fr ?? ""} />
      </Field>
      <Field label="Lýsing á spænsku" className="sm:col-span-2">
        <TextArea name="descriptionEs" maxLength={4000} defaultValue={festival?.descriptionI18n?.es ?? ""} />
      </Field>
      <Field label="Lýsing á ítölsku" className="sm:col-span-2">
        <TextArea name="descriptionIt" maxLength={4000} defaultValue={festival?.descriptionI18n?.it ?? ""} />
      </Field>
      <Field label="Lýsing á pólsku" className="sm:col-span-2">
        <TextArea name="descriptionPl" maxLength={4000} defaultValue={festival?.descriptionI18n?.pl ?? ""} />
      </Field>
      <Field label="Lýsing á kínversku" className="sm:col-span-2">
        <TextArea name="descriptionZh" maxLength={4000} defaultValue={festival?.descriptionI18n?.zh ?? ""} />
      </Field>
      <Field label="Lýsing á japönsku" className="sm:col-span-2">
        <TextArea name="descriptionJa" maxLength={4000} defaultValue={festival?.descriptionI18n?.ja ?? ""} />
      </Field>
      <Field
        label="Mynstur fyrir sjálfvirka tengingu"
        hint="Reglulegt segð (hástafaóháð) sem er borin saman við titil og lýsingu viðburða frá deginum fyrir til dagsins eftir hátíð. Autt = engin sjálfvirk tenging."
        className="sm:col-span-2"
      >
        <TextInput name="matchPattern" maxLength={300} defaultValue={festival?.matchPattern ?? ""} />
      </Field>
      <div className="sm:col-span-2">
        <Button>{festival ? "Vista" : "Búa til hátíð"}</Button>
      </div>
    </form>
  );
}
