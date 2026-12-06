import { MAX_EML_BYTES } from "./eml.ts";

export function validateEmlFileMetadata(file: { name: string; type: string; size: number }) {
  if (!file.name.toLowerCase().endsWith(".eml")) return { message: "Only .eml files are accepted.", status: 415, code: "INVALID_FILE_TYPE" };
  if (file.size <= 0) return { message: "EML file is empty.", status: 400, code: "EMPTY_FILE" };
  if (file.size > MAX_EML_BYTES) return { message: "EML file must be 2 MB or smaller.", status: 413, code: "FILE_TOO_LARGE" };
  if (file.type && !["message/rfc822", "application/octet-stream", "text/plain", "application/eml"].includes(file.type.toLowerCase())) return { message: "The selected file does not have an accepted EML content type.", status: 415, code: "INVALID_MIME_TYPE" };
  return null;
}
