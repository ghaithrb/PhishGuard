import { z } from "zod";

const shortText = (limit: number) => z.string().trim().max(limit).optional().default("");
const mailbox = (label: string) => z.string().trim().max(320).optional().default("").refine((value) => {
  if (!value) return true;
  const address = value.match(/<([^<>]+)>/)?.[1] || value;
  return z.email().safeParse(address).success;
}, `${label} must contain a valid email address.`);

export const emailTextSchema = z.object({
  sender: mailbox("Sender"), recipient: mailbox("Recipient"), replyTo: mailbox("Reply-To"),
  subject: shortText(998), body: z.string().trim().min(1, "Enter message text to analyze.").max(200_000),
  rawHeaders: z.string().max(20_000).optional().default(""),
  shareUrlsWithProviders: z.boolean().optional().default(false),
  allowMlProcessing: z.boolean().optional().default(false),
}).strict();

export const urlSchema = z.object({ url: z.string().trim().min(1).max(2048), shareWithProviders: z.boolean().optional().default(false) }).strict();

