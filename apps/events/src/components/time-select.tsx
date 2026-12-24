"use client";

import { useState } from "react";
import { cn } from "./ui";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

/** Hour and minute selects. A native time input follows the browser locale and can show AM or PM. */
export function TimeSelect({
  hour,
  minute,
  onHour,
  onMinute,
  hourLabel,
  minuteLabel,
  required = false,
  invalid,
  selectClass,
}: {
  hour: string;
  minute: string;
  onHour: (value: string) => void;
  onMinute: (value: string) => void;
  hourLabel: string;
  minuteLabel: string;
  required?: boolean;
  invalid?: true;
  selectClass: string;
}) {
  return (
    <span className="flex gap-2">
      <select aria-label={hourLabel} className={selectClass} value={hour} onChange={(event) => onHour(event.target.value)} required={required} aria-invalid={invalid}>
        <option value="">--</option>
        {HOURS.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <select aria-label={minuteLabel} className={selectClass} value={minute} onChange={(event) => onMinute(event.target.value)} required={required} aria-invalid={invalid}>
        <option value="">--</option>
        {MINUTES.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    </span>
  );
}

/** Date plus the shared 24-hour clock. The form receives YYYY-MM-DDTHH:MM, the same shape datetime-local used. */
export function DateTimeField({
  name,
  defaultValue = "",
  required = false,
  hourLabel,
  minuteLabel,
  dateLabel,
}: {
  name: string;
  defaultValue?: string;
  required?: boolean;
  hourLabel: string;
  minuteLabel: string;
  dateLabel: string;
}) {
  const [day, setDay] = useState(defaultValue.slice(0, 10));
  const [hour, setHour] = useState(defaultValue.slice(11, 13));
  const [minute, setMinute] = useState(defaultValue.slice(14, 16));
  const value = day && hour && minute ? `${day}T${hour}:${minute}` : "";
  return (
    <span className="flex flex-col gap-2">
      <input type="hidden" name={name} value={value} />
      <input
        aria-label={dateLabel}
        className="min-h-12 rounded-sm border border-line-strong bg-paper-2 px-3"
        type="text"
        inputMode="numeric"
        placeholder="2026-12-24"
        pattern="\d{4}-\d{2}-\d{2}"
        value={day}
        required={required}
        onChange={(event) => setDay(event.target.value)}
      />
      <TimeSelect hour={hour} minute={minute} onHour={setHour} onMinute={setMinute} hourLabel={hourLabel} minuteLabel={minuteLabel} required={required} selectClass="min-h-12 rounded-sm border border-line-strong bg-paper-2 px-3" />
    </span>
  );
}

/** Labelled 24-hour field. The form receives one HH:MM value. */
export function TimeField({
  name,
  label,
  hourLabel,
  minuteLabel,
  required = false,
  invalid,
  fieldClass,
}: {
  name: string;
  label: string;
  hourLabel: string;
  minuteLabel: string;
  required?: boolean;
  invalid?: true;
  fieldClass: string;
}) {
  const [hour, setHour] = useState("");
  const [minute, setMinute] = useState("");
  const value = hour && minute ? `${hour}:${minute}` : "";
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-semibold">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <TimeSelect
        hour={hour}
        minute={minute}
        onHour={setHour}
        onMinute={setMinute}
        hourLabel={hourLabel}
        minuteLabel={minuteLabel}
        required={required}
        invalid={invalid}
        selectClass={cn(fieldClass, "px-2")}
      />
    </fieldset>
  );
}
