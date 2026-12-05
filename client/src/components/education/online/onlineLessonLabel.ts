import type { ScheduleItem } from "../types";

/** "Matematik · 12-A · Pazartesi 09:00" — pencerede ve düğme adında. */
export function onlineLessonLabel(item: ScheduleItem): string {
  return [item.title, item.group, `${item.day} ${item.time}`]
    .filter(Boolean)
    .join(" · ");
}
