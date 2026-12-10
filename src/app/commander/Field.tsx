import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"input">, "id" | "prefix"> & {
  id: string;
  label: string;
  error?: string;
  prefix?: string;
};

/** Champ à simple ligne : elle passe à l’orange et s'épaissit au focus. */
export function Field({ id, label, error, prefix, ...input }: Props) {
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-bold">
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span aria-hidden="true" className="absolute top-1/2 left-0 -translate-y-1/2 text-[17px] font-extrabold">
            {prefix}
          </span>
        )}
        <input
          {...input}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-erreur`}
          className={`peer min-h-11 w-full border-b-[1.5px] bg-transparent py-2 text-[17px] font-medium outline-none placeholder:text-muted ${prefix ? "pl-14" : ""} ${error ? "border-flame" : "border-line"}`}
        />
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-0 h-[3px] origin-left bg-flame transition-transform duration-300 peer-focus:scale-x-100 ${error ? "scale-x-100" : "scale-x-0"}`}
        />
      </div>
      <p id={`${id}-erreur`} aria-live="polite" className="min-h-6 pt-1 text-[13px] font-bold">
        {error ? `⚠ ${error}` : ""}
      </p>
    </div>
  );
}
