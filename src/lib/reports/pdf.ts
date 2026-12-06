export function makeReportPdf(lines: string[]) {
  const wrapped = lines.flatMap((line) => {
    const clean = line.replace(/[\x00-\x1f\x7f]/g, " ").normalize("NFKD").replace(/[^\x20-\x7E]/g, "?");
    const result: string[] = [];
    for (let index = 0; index < clean.length; index += 88) result.push(clean.slice(index, index + 88));
    return result.length ? result : [""];
  });
  const pages: string[][] = [];
  for (let index = 0; index < wrapped.length; index += 47) pages.push(wrapped.slice(index, index + 47));
  if (!pages.length) pages.push(["PhishGuard analysis report"]);
  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  const fontId = 3;
  objects[fontId] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  const pageIds = pages.map((_, index) => 4 + index * 2);
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  pages.forEach((page, index) => {
    const pageId = pageIds[index];
    const streamId = pageId + 1;
    let stream = "BT\n/F1 10 Tf\n44 760 Td\n14 TL\n";
    for (const line of page) stream += `(${line.replace(/[\\()]/g, "\\$&")}) Tj\nT*\n`;
    stream += "ET";
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${streamId} 0 R >>`;
    objects[streamId] = `<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`;
  });
  let pdf = "%PDF-1.4\n%PhishGuard\n";
  const offsets = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = Buffer.byteLength(pdf, "ascii");
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "ascii");
}

