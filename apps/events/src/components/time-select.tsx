"use client";

import { useState } from "react";
import { cn } from "./ui";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

/**
 * 24-hour clock as two selects. A native time input follows the browser locale and shows AM/PM
 * in en-US, which this site does not use. The form still receives one HH:MM field.
 */
export function TimeSelect({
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
  const select = cn(fieldClass, "px-2");
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-semibold">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-2 gap-2">
        <select aria-label={hourLabel} required={required} value={hour} onChange={(e) => setHour(e.target.value)} aria-invalid={invalid} className={select}>
          <option value="">{hourLabel}</option>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <select aria-label={minuteLabel} required={required} value={minute} onChange={(e) => setMinute(e.target.value)} aria-invalid={invalid} className={select}>
          <option value="">{minuteLabel}</option>
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}
