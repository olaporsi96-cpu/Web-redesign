import 'server-only';

function pdfEscape(value) {
  return String(value ?? '').normalize('NFKD').replace(/[^\x20-\x7E]/g, '?').replace(/[\\()]/g, '\\$&');
}

export function createAdmissionsApplicationPdf(title, fields) {
  const lines = [
    'ADEBOLA COLLEGE',
    'STANDARDIZED EXAMINATION REGISTRATION APPLICATION',
    title, '',
    ...fields.flatMap(([label, value]) => {
      const text = `${label}: ${value || 'Not provided'}`;
      return text.match(/.{1,88}(?:\s|$)/g) || [text];
    }),
    '',
    'Applicant-submitted registration information summary.',
    'This PDF is not an examination-body registration confirmation.',
    'https://adebolacollege.org',
  ];
  const pages = [];
  for (let i = 0; i < lines.length; i += 42) pages.push(lines.slice(i, i + 42));
  const objects = [];
  const add = body => { objects.push(body); return objects.length; };
  const catalogId = add('');
  const pagesId = add('');
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds = [];
  for (const pageLines of pages) {
    const stream = ['BT', '/F1 10 Tf', '45 790 Td'];
    pageLines.forEach((line, index) => {
      if (index) stream.push('0 -17 Td');
      stream.push(`(${pdfEscape(line)}) Tj`);
    });
    stream.push('ET');
    const content = stream.join('\n');
    const contentId = add(`<< /Length ${Buffer.byteLength(content, 'ascii')} >>\nstream\n${content}\nendstream`);
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`));
  }
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'ascii');
}
