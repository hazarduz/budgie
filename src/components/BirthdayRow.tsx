import { BirthdayFormModal } from "@/components/BirthdayFormModal";
import type { PlainBirthday } from "@/lib/serialize";

function countdownLabel(days: number): string {
  if (days === 0) return "Today!";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

export function BirthdayRow({ birthday }: { birthday: PlainBirthday }) {
  const isSoon = birthday.daysUntilBirthday > 0 && birthday.daysUntilBirthday <= 30;

  return (
    <BirthdayFormModal
      birthday={birthday}
      triggerClassName="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-teal-50/70 dark:hover:bg-white/5"
      trigger={
        <>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-xl" aria-hidden="true">
                🎂
              </span>
              <span className="truncate font-medium">{birthday.name}</span>
              {birthday.relationship && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-white/10 dark:text-slate-300">
                  {birthday.relationship}
                </span>
              )}
              {birthday.isToday && (
                <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                  Today!
                </span>
              )}
              {isSoon && (
                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
                  {countdownLabel(birthday.daysUntilBirthday)}
                </span>
              )}
            </span>
            <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500 dark:text-slate-400">
              <span>{birthday.formattedDateOfBirth}</span>
              {!birthday.isToday && !isSoon && (
                <span>{countdownLabel(birthday.daysUntilBirthday)}</span>
              )}
              {birthday.notes && <span className="truncate">{birthday.notes}</span>}
            </span>
          </span>
          <span className="shrink-0 font-semibold tabular-nums">
            {birthday.age} {birthday.age === 1 ? "year" : "years"}
          </span>
        </>
      }
    />
  );
}
