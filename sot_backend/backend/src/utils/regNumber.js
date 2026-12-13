/**
 * Extracts the starting 4-digit year from an academic year string (e.g., "2026/2027" -> "2026").
 */
export function extractYearFromAcademicYear(academicYear) {
  const match = String(academicYear || '').match(/\d{4}/);
  return match ? match[0] : String(new Date().getFullYear());
}

/**
 * Formats a registration number as REG-YYYY-XXXX.
 */
export function formatRegistrationNumber(year, sequence) {
  return `REG-${year}-${String(sequence).padStart(4, '0')}`;
}

/**
 * Formats a WhatsApp message code as MSG-XXXX.
 */
export function formatMessageCode(sequence) {
  return `MSG-${String(sequence).padStart(4, '0')}`;
}
