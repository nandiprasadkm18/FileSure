import fs from 'node:fs';
import path from 'node:path';
import type { CompanyRecord, CompanyStatus, EntityForm } from './types';

const CIN_REGEX = /^([LU])(\d{5})([A-Z]{2})(\d{4})([A-Z]{3})(\d{6})$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STATUSES = new Set<CompanyStatus>([
  'Active',
  'Amalgamated',
  'Strike Off',
  'Under Liquidation',
]);

const EXPECTED_HEADERS = [
  'company_number',
  'name',
  'old_name',
  'state',
  'incorporated',
  'status',
  'paid_up_capital_inr',
] as const;

export function parseCsvRows(csvContent: string): string[][] {
  const cleaned = csvContent.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

function deriveEntityForm(cin: string): EntityForm {
  const match = CIN_REGEX.exec(cin);
  if (!match) {
    throw new Error(`Invalid CIN format: "${cin}"`);
  }
  const typeCode = match[5];
  if (typeCode === 'PTC') return 'Private Limited';
  if (typeCode === 'PLC') return 'Limited';
  throw new Error(`Unsupported entity type code "${typeCode}" in CIN "${cin}"`);
}

export function validateAndParseCompanies(csvContent: string): CompanyRecord[] {
  const rawRows = parseCsvRows(csvContent);
  if (rawRows.length < 2) {
    throw new Error('Dataset CSV is empty or missing data rows.');
  }

  const headers = rawRows[0];
  if (
    headers.length !== EXPECTED_HEADERS.length ||
    EXPECTED_HEADERS.some((col, idx) => headers[idx] !== col)
  ) {
    throw new Error(
      `Unexpected CSV headers: expected [${EXPECTED_HEADERS.join(', ')}], got [${headers.join(', ')}]`,
    );
  }

  const seenCins = new Set<string>();
  const records: CompanyRecord[] = [];

  for (let i = 1; i < rawRows.length; i++) {
    const cols = rawRows[i];
    if (cols.length !== EXPECTED_HEADERS.length) {
      throw new Error(`Row ${i + 1} has ${cols.length} columns; expected ${EXPECTED_HEADERS.length}.`);
    }

    const [company_number, name, old_name, state, incorporated, status, paidUpStr] = cols;

    if (!company_number || !CIN_REGEX.test(company_number)) {
      throw new Error(`Row ${i + 1} has invalid company_number: "${company_number}".`);
    }
    if (seenCins.has(company_number)) {
      throw new Error(`Duplicate company_number found: "${company_number}".`);
    }
    seenCins.add(company_number);

    if (!name.trim()) {
      throw new Error(`Row ${i + 1} has empty name.`);
    }
    if (!state.trim()) {
      throw new Error(`Row ${i + 1} has empty state.`);
    }
    if (!DATE_REGEX.test(incorporated)) {
      throw new Error(`Row ${i + 1} has invalid incorporated date: "${incorporated}".`);
    }
    if (!VALID_STATUSES.has(status as CompanyStatus)) {
      throw new Error(`Row ${i + 1} has invalid status: "${status}".`);
    }

    const paid_up_capital_inr = Number(paidUpStr);
    if (!Number.isInteger(paid_up_capital_inr) || paid_up_capital_inr <= 0) {
      throw new Error(`Row ${i + 1} has invalid paid_up_capital_inr: "${paidUpStr}".`);
    }

    records.push({
      company_number,
      name,
      old_name,
      state,
      incorporated,
      status: status as CompanyStatus,
      paid_up_capital_inr,
      entity_form: deriveEntityForm(company_number),
    });
  }

  return records;
}

export function loadCompaniesFromCsv(
  csvPath: string = path.join(process.cwd(), 'data', 'companies.csv'),
): CompanyRecord[] {
  const raw = fs.readFileSync(csvPath, 'utf-8');
  return validateAndParseCompanies(raw);
}
