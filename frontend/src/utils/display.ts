/**
 * Display helpers that never invent values: unknown data is rendered as an
 * explicit "Data unavailable" / "Ward not assigned" label.
 */

export const DATA_UNAVAILABLE = 'Data unavailable';
export const WARD_NOT_ASSIGNED = 'Ward not assigned';

/** "Ward #7: Virar (M Cl) - Ward No.7" or "Ward not assigned". */
export const wardLabel = (wardNumber?: number | null, wardName?: string | null): string => {
  if (wardNumber === null || wardNumber === undefined) return wardName || WARD_NOT_ASSIGNED;
  return wardName ? `Ward #${wardNumber}: ${wardName}` : `Ward #${wardNumber}`;
};

/** "Ward #7" or "Ward not assigned". */
export const wardShort = (wardNumber?: number | null): string =>
  wardNumber === null || wardNumber === undefined ? WARD_NOT_ASSIGNED : `Ward #${wardNumber}`;

export const orUnavailable = (value?: string | number | null): string =>
  value === null || value === undefined || value === '' ? DATA_UNAVAILABLE : String(value);

/** Escape text before it is interpolated into an HTML string (e.g. Leaflet popups). */
export const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
