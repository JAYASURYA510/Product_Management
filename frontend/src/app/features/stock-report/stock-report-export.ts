import { StockReportRecord, StockReportSummary } from './stock-report.models';

interface ZipFileEntry {
  name: string;
  data: Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function columnLetter(index: number): string {
  let n = index + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function textCell(colIndex: number, rowNumber: number, value: string, style = 0): string {
  const ref = `${columnLetter(colIndex)}${rowNumber}`;
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t>${escapeXml(value)}</t></is></c>`;
}

function numberCell(colIndex: number, rowNumber: number, value: number, style = 0): string {
  const ref = `${columnLetter(colIndex)}${rowNumber}`;
  const safeNumber = Number.isFinite(value) ? value : 0;
  return `<c r="${ref}" s="${style}"><v>${safeNumber}</v></c>`;
}

function currencyCell(colIndex: number, rowNumber: number, value: number): string {
  const safeNumber = Number.isFinite(value) ? value : 0;
  const style = Number.isInteger(safeNumber) ? 2 : 3;
  return numberCell(colIndex, rowNumber, safeNumber, style);
}

function buildWorksheetXml(
  rows: ReadonlyArray<StockReportRecord>,
  summary: StockReportSummary,
  generatedAt: string,
): string {
  const xmlRows: string[] = [];

  xmlRows.push(
    `<row r="1">${textCell(0, 1, 'Stock Report', 1)}${textCell(1, 1, `Generated: ${generatedAt}`, 0)}</row>`,
  );

  const headers = [
    'Transaction No',
    'Stock Type',
    'Transaction Date',
    'Product Name',
    'Brand',
    'Category',
    'Sub Category',
    'Distributor',
    'From Address',
    'To Address',
    'Qty',
    'Stock Before',
    'Stock After',
    'Unit',
    'Unit Type',
    'Price (INR)',
    'Total (INR)',
    'Balance Stock',
    'Stock Value (INR)',
    'Remarks',
  ];

  const headerCells = headers.map((header, idx) => textCell(idx, 3, header, 1)).join('');
  xmlRows.push(`<row r="3">${headerCells}</row>`);

  rows.forEach((item, index) => {
    const rowNum = index + 4;
    const dateText = item.transactionDate ? item.transactionDate.slice(0, 10) : '';
    const cells = [
      textCell(0, rowNum, item.transactionNo),
      textCell(1, rowNum, item.stockType),
      textCell(2, rowNum, dateText),
      textCell(3, rowNum, item.productName),
      textCell(4, rowNum, item.brandName ?? ''),
      textCell(5, rowNum, item.categoryName ?? ''),
      textCell(6, rowNum, item.subCategoryName ?? ''),
      textCell(7, rowNum, item.distributorName ?? ''),
      textCell(8, rowNum, item.fromAddress ?? ''),
      textCell(9, rowNum, item.toAddress ?? ''),
      numberCell(10, rowNum, item.qty),
      numberCell(11, rowNum, item.stockBefore),
      numberCell(12, rowNum, item.stockAfter),
      textCell(13, rowNum, item.unit ?? ''),
      textCell(14, rowNum, item.unitType ?? ''),
      currencyCell(15, rowNum, item.price),
      currencyCell(16, rowNum, item.total),
      numberCell(17, rowNum, item.balanceStock),
      currencyCell(18, rowNum, item.stockValue),
      textCell(19, rowNum, item.remarks ?? ''),
    ].join('');
    xmlRows.push(`<row r="${rowNum}">${cells}</row>`);
  });

  const totalRowNum = rows.length + 4;
  const totalQty = rows.reduce((sum, r) => sum + r.qty, 0);
  const totalTxValue = rows.reduce((sum, r) => sum + r.total, 0);
  const totalCells = [
    textCell(0, totalRowNum, 'TOTAL', 1),
    textCell(3, totalRowNum, `${summary.totalProducts} Products / ${summary.totalRecords} Records`, 1),
    numberCell(10, totalRowNum, totalQty, 1),
    currencyCell(16, totalRowNum, Math.round(totalTxValue * 100) / 100),
    numberCell(17, totalRowNum, summary.balanceStock, 1),
    currencyCell(18, totalRowNum, summary.totalStockValue),
  ].join('');
  xmlRows.push(`<row r="${totalRowNum}">${totalCells}</row>`);

  const colsXml = [
    18, 12, 16, 26, 14, 16, 18, 22, 26, 26, 10, 12, 12, 10, 12, 14, 16, 14, 18, 24,
  ]
    .map((width, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${width}" customWidth="1"/>`)
    .join('');

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${xmlRows.join('')}</sheetData>` +
    `</worksheet>`
  );
}

function createStoredZip(entries: ReadonlyArray<ZipFileEntry>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(4, 0, true);
  eocdView.setUint16(6, 0, true);
  eocdView.setUint16(8, entries.length, true);
  eocdView.setUint16(10, entries.length, true);
  eocdView.setUint32(12, centralSize, true);
  eocdView.setUint32(16, offset, true);
  eocdView.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;

  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);

  return output;
}

export function buildStockReportXlsxBytes(
  rows: ReadonlyArray<StockReportRecord>,
  summary: StockReportSummary,
  generatedAt: string,
): Uint8Array {
  const encoder = new TextEncoder();

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `</Types>`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="Stock Report" sheetId="1" r:id="rId1"/></sheets>` +
    `</workbook>`;

  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="2">` +
    `<numFmt numFmtId="164" formatCode="₹#,##0"/>` +
    `<numFmt numFmtId="165" formatCode="₹#,##0.##"/>` +
    `</numFmts>` +
    `<fonts count="2">` +
    `<font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="2">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFEBF1EA"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="4">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="1" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `</cellXfs>` +
    `</styleSheet>`;

  const sheetXml = buildWorksheetXml(rows, summary, generatedAt);

  return createStoredZip([
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: encoder.encode(relsXml) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRelsXml) },
    { name: 'xl/styles.xml', data: encoder.encode(stylesXml) },
    { name: 'xl/worksheets/sheet1.xml', data: encoder.encode(sheetXml) },
  ]);
}

export function buildStockReportXlsxBlob(
  rows: ReadonlyArray<StockReportRecord>,
  summary: StockReportSummary,
  generatedAt: string,
): Blob {
  const bytes = buildStockReportXlsxBytes(rows, summary, generatedAt);
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
