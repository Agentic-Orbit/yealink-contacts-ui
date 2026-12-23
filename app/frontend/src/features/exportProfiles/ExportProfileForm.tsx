import { zodResolver } from "@hookform/resolvers/zod";
import { useId, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import type { AppSettings, ExportProfile, ExportProfilePayload } from "../../types/api";
import {
  buildExportProfilePayload,
  getProfileFormDefaults,
  profileSchema,
  type ProfileFormInput,
  type ProfileFormValues,
} from "./formState";

type FieldOptions = {
  help?: ReactNode;
  placeholder?: string;
  type?: "number" | "textarea";
  fullWidth?: boolean;
};

export function ExportProfileForm({
  profile,
  defaults,
  sourceIds,
  onSubmit,
  onCancel,
  isSaving = false,
}: {
  profile?: ExportProfile;
  defaults?: AppSettings;
  sourceIds: string[];
  onSubmit: (payload: ExportProfilePayload) => void;
  onCancel?: () => void;
  isSaving?: boolean;
}) {
  const formId = useId();
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: getProfileFormDefaults(profile, defaults),
  });
  const {
    formState: { errors },
  } = form;

  function field(name: keyof ProfileFormInput, label: string, options: FieldOptions = {}) {
    const id = `${formId}-${name}`;
    const error = errors[name]?.message;
    const control = {
      ...form.register(name),
      placeholder: options.placeholder,
      "aria-labelledby": `${id}-label`,
      "aria-describedby": error ? `${id}-error` : options.help ? `${id}-help` : undefined,
      "aria-invalid": Boolean(error),
      className: error ? "input-invalid" : undefined,
    };

    return (
      <label className={options.fullWidth ? "full-span" : undefined}>
        <span id={`${id}-label`}>{label}</span>
        {options.type === "textarea" ? (
          <textarea {...control} rows={2} />
        ) : (
          <input {...control} type={options.type ?? "text"} />
        )}
        {error ? <span className="field-error" id={`${id}-error`}>{error}</span> : null}
        {options.help ? <span className="field-help" id={`${id}-help`}>{options.help}</span> : null}
      </label>
    );
  }

  return (
    <form
      className="section-card export-profile-form"
      noValidate
      onSubmit={form.handleSubmit((values) => onSubmit(buildExportProfilePayload(values, sourceIds)))}
    >
      <fieldset disabled={isSaving}>
        <legend className="form-heading">Profile details</legend>
        <div className="form-grid">
          {field("name", "Name", { placeholder: "Default" })}
          {field("slug", "Slug", {
            placeholder: "default",
            help: profile
              ? "Changing the slug changes the URL used by your phones."
              : <>For example, <code>sales</code> gives you <code>/api/yealink/phonebook/sales.xml</code>.</>,
          })}
          {field("description", "Description (optional)", { type: "textarea", fullWidth: true })}
          {field("sort_order", "Sort order", { type: "number", help: "Lower numbers appear first." })}
          <label className="checkbox-row">
            <input type="checkbox" {...form.register("is_active")} />
            <span>Profile active</span>
          </label>
        </div>
      </fieldset>
      <fieldset disabled={isSaving}>
        <legend className="form-heading">Contact filters</legend>
        <div className="form-grid">
          {field("include_groups", "Group filter", {
            placeholder: "team, private",
            help: "Separate groups with commas. Leave blank for all groups.",
          })}
          {field("search_query", "Search filter", {
            placeholder: 'sales OR "customer support" NOT internal',
            help: "Search names, organizations and notes. Use commas or OR for alternatives, AND to require terms and NOT to exclude them.",
          })}
        </div>
      </fieldset>
      <fieldset disabled={isSaving}>
        <legend className="form-heading">Phone numbers</legend>
        <div className="form-grid">
          {field("allowed_types", "Allowed phone types", {
            placeholder: "mobile, work, main",
            help: "Separate types with commas. Leave blank for all types.",
          })}
          {field("excluded_types", "Excluded phone types", {
            placeholder: "fax",
            help: "Exclusions take priority over allowed types.",
          })}
          {field("priority_order", "Priority order", {
            placeholder: "mobile, work, main, home",
            help: "List preferred types first, separated by commas.",
          })}
          {field("max_numbers_per_contact", "Max numbers per contact", {
            type: "number",
            help: "Choose 1 to 3 numbers.",
          })}
        </div>
      </fieldset>
      <fieldset disabled={isSaving}>
        <legend className="form-heading">Display names</legend>
        <div className="form-grid">
          {field("expression", "Name expression", {
            fullWidth: true,
            placeholder: "{organization} ?? {full_name} ?? primary_phone",
            help: <>Use fields like <code>{"{full_name}"}</code> and add a fallback with <code>??</code>.</>,
          })}
          {field("prefix", "Prefix", { placeholder: "VIP - " })}
          {field("suffix", "Suffix", { placeholder: " (HQ)" })}
        </div>
      </fieldset>
      <div className="form-actions">
        {onCancel ? (
          <button type="button" className="ghost-button" disabled={isSaving} onClick={onCancel}>Cancel</button>
        ) : null}
        <button type="submit" className="primary-button" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
