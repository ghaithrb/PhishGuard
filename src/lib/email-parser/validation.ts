import { MAX_EML_BYTES } from "./eml.ts";

export function validateEmlFileMetadata(file: { name: string; type: string; size: number }) {
  if (!file.name.toLowerCase().endsWith(".eml")) return "Only .eml files are accepted.";
  if (file.size <= 0 || file.size > MAX_EML_BYTES) return "EML file must be between 1 byte and 2 MB.";
  if (file.type && !["message/rfc822", "application/octet-stream", "text/plain", "application/eml"].includes(file.type.toLowerCase())) return "The selected file does not have an accepted EML content type.";
  return null;
}
