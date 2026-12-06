import { z } from "zod";

const shortText = (limit: number) => z.string().trim().max(limit).optional().default("");

export const emailTextSchema = z.object({
  sender: shortText(320), recipient: shortText(320), replyTo: shortText(320),
  subject: shortText(998), body: z.string().trim().min(1, "Enter message text to analyze.").max(200_000),
  headers: z.record(z.string(), z.string().max(4000)).optional().default({}),
  shareUrlsWithProviders: z.boolean().optional().default(false),
  allowMlProcessing: z.boolean().optional().default(false),
}).strict();

export const urlSchema = z.object({ url: z.string().trim().min(1).max(2048), shareWithProviders: z.boolean().optional().default(false) }).strict();

