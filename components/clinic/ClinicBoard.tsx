import { Stethoscope } from 'lucide-react';

/** The painted name board: Hindi first and large, English below. */
export function ClinicBoard({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <h1 className="flex min-w-0 items-center gap-3">
        <Stethoscope className="h-8 w-8 shrink-0" strokeWidth={2.25} aria-hidden="true" />
        <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-3">
          <span lang="hi" className="text-2xl font-extrabold leading-tight sm:text-3xl">
            डॉक्टर सहायक
          </span>
          <span className="text-sm font-semibold leading-tight sm:text-lg">
            Doctor&apos;s Assistant
          </span>
        </span>
      </h1>
    );
  }

  return (
    <div className="w-full max-w-2xl rounded-md bg-primary p-1.5 text-primary-foreground">
      <h1 className="flex items-center justify-center gap-4 rounded border-2 border-primary-foreground px-4 py-3 sm:gap-6 sm:py-3">
        <Stethoscope
          className="h-12 w-12 shrink-0 sm:h-16 sm:w-16"
          strokeWidth={2}
          aria-hidden="true"
        />
        <span className="flex flex-col text-left">
          <span lang="hi" className="text-4xl font-extrabold leading-tight sm:text-5xl sm:leading-tight">
            डॉक्टर सहायक
          </span>
          <span className="text-lg font-semibold leading-tight sm:text-xl">
            Doctor&apos;s Assistant
          </span>
        </span>
      </h1>
    </div>
  );
}
