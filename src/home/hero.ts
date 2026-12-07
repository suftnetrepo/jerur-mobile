/** What Home's hero area shows. Pure, so the rule can be tested. */
import type { AttendanceReminder } from "../api/attendance";

/** The service-time card's own condition for appearing. */
export function hasCheckInCard(reminder: AttendanceReminder | undefined): boolean {
  return Boolean(reminder?.showReminder && reminder.serviceId && reminder.title);
}

/**
 * The welcome banner is the fallback: it waits for the content to load (so it
 * never flashes up and vanishes) and gives way to a notification or
 * announcement, or a service-time card.
 */
export function homeHero({
  isLoading,
  hasNotification,
  hasServiceCard,
}: {
  isLoading: boolean;
  hasNotification: boolean;
  hasServiceCard: boolean;
}) {
  return {
    skeleton: isLoading,
    serviceCard: !isLoading && hasServiceCard,
    notification: !isLoading && hasNotification,
    banner: !isLoading && !hasNotification && !hasServiceCard,
  };
}
