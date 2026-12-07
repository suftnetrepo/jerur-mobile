import { Linking } from "react-native";
import { churchRecipient } from "./links";

type EmailField = { label: string; value?: string | null };

export async function openChurchEmailDraft({
  recipients,
  subject,
  heading,
  fields,
}: {
  /** The church's addresses, preferred first. */
  recipients: (string | null | undefined)[];
  subject: string;
  heading: string;
  fields: EmailField[];
}) {
  const to = churchRecipient(recipients);
  if (!to) throw new Error("This church hasn't set a working email address yet. Please contact them another way.");
  const details = fields
    .filter((field) => field.value?.trim())
    .flatMap((field) => [field.label.toUpperCase(), field.value!.trim(), ""]);
  const body = [
    "Hello Church Team,",
    "",
    heading,
    "",
    "────────────────────────",
    "",
    ...details,
    "────────────────────────",
    "",
    "Prepared in the Winners Chapel mobile app.",
  ].join("\n");
  const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  // No canOpenURL check first: Android 11+ and iOS answer "no" for mail apps
  // the build hasn't declared. openURL itself rejects when there is none.
  try {
    await Linking.openURL(url);
  } catch {
    throw new Error("No email app is available on this device.");
  }
}
