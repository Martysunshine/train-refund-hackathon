"use client";

import type { ReactNode } from "react";

interface BaseProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
}

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function FieldMessages({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  return (
    <>
      {hint ? (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field-error" id={`${id}-error`}>
          <span className="visually-hidden">Fehler: </span>
          {error}
        </p>
      ) : null}
    </>
  );
}

interface SelectFieldProps<T extends string> extends BaseProps {
  value: T | "";
  placeholder: string;
  options: { value: T; label: string }[];
  onChange: (value: T | "") => void;
}

export function SelectField<T extends string>(props: SelectFieldProps<T>) {
  const { id, label, hint, error, value, placeholder, options, onChange } = props;
  return (
    <div className={`field${error ? " field--invalid" : ""}`}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <FieldMessages id={id} hint={hint} error={error} />
      <select
        id={id}
        className="field-control field-select"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(e) => onChange(e.target.value as T | "")}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface TextFieldProps extends BaseProps {
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date" | "email";
  inputMode?: "decimal" | "numeric" | "text";
  autoComplete?: string;
  max?: string;
  min?: string;
  suffix?: string;
  width?: "short" | "medium" | "full";
  placeholder?: string;
}

export function TextField(props: TextFieldProps) {
  const { id, label, hint, error, value, onChange, type = "text", inputMode, max, min, suffix, width = "full" } = props;
  return (
    <div className={`field field--${width}${error ? " field--invalid" : ""}`}>
      <label className="field-label" htmlFor={id}>
        {label}
        {props.optional ? <span className="field-optional"> (optional)</span> : null}
      </label>
      <FieldMessages id={id} hint={hint} error={error} />
      <div className="field-input-wrap">
        <input
          id={id}
          className="field-control"
          type={type}
          inputMode={inputMode}
          autoComplete={props.autoComplete ?? "off"}
          spellCheck={false}
          value={value}
          max={max}
          min={min}
          placeholder={props.placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix ? (
          <span className="field-suffix" aria-hidden="true">
            {suffix}
          </span>
        ) : null}
      </div>
    </div>
  );
}

interface RadioGroupProps<T extends string> extends BaseProps {
  name: string;
  value: T | "";
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  inline?: boolean;
  children?: ReactNode;
}

/**
 * Radio group in a fieldset. The fieldset gets the id so error-summary links can focus it;
 * focus is forwarded to the checked or first radio.
 */
export function RadioGroup<T extends string>(props: RadioGroupProps<T>) {
  const { id, name, label, hint, error, value, options, onChange, inline = true } = props;
  return (
    <fieldset
      id={id}
      tabIndex={-1}
      className={`field field-radios${inline ? " field-radios--inline" : ""}${error ? " field--invalid" : ""}`}
      aria-describedby={describedBy(id, hint, error)}
      aria-invalid={error ? true : undefined}
      onFocus={(e) => {
        if (e.target !== e.currentTarget) return;
        const target =
          e.currentTarget.querySelector<HTMLInputElement>("input:checked") ??
          e.currentTarget.querySelector<HTMLInputElement>("input");
        target?.focus();
      }}
    >
      <legend className="field-label">
        {label}
        {props.optional ? <span className="field-optional"> (optional)</span> : null}
      </legend>
      <FieldMessages id={id} hint={hint} error={error} />
      <div className="radio-options">
        {options.map((o) => {
          const optionId = `${id}-${o.value}`;
          return (
            <label key={o.value} className="radio-option" htmlFor={optionId}>
              <input
                id={optionId}
                type="radio"
                name={name}
                value={o.value}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
              />
              <span>{o.label}</span>
            </label>
          );
        })}
      </div>
      {props.children}
    </fieldset>
  );
}
