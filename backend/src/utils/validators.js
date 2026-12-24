import { AppError } from './AppError.js';

export const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
export const PHONE_RE = /^(?:\+62|62|0)8[1-9][0-9]{6,11}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HTML_TAG_RE = /[<>]/;

export function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function normalizePhone(value) {
  return String(value).replace(/[\s-]/g, '');
}

/** Removes HTML tags from free text (announcements, notes). */
export function stripTags(value) {
  return String(value).replace(/<[^>]*>/g, '').replace(/[<>]/g, '');
}

/**
 * Collects field errors and throws a single 400 VALIDATION_ERROR.
 */
export class Validator {
  constructor() {
    this.errors = [];
  }

  add(field, message) {
    this.errors.push({ field, message });
  }

  /** Must be a string (or absent when optional). Returns trimmed value. */
  string(field, value, { required = false, min = 0, max = 255, label = field, noHtml = false } = {}) {
    if (value === undefined || value === null || value === '') {
      if (required) this.add(field, `${label} wajib diisi.`);
      return value === undefined ? undefined : '';
    }
    if (typeof value !== 'string') {
      this.add(field, `${label} harus berupa teks.`);
      return undefined;
    }
    const v = value.trim();
    if (required && !v) this.add(field, `${label} wajib diisi.`);
    else if (v.length < min) this.add(field, `${label} minimal ${min} karakter.`);
    else if (v.length > max) this.add(field, `${label} maksimal ${max} karakter.`);
    else if (noHtml && HTML_TAG_RE.test(v)) this.add(field, `${label} tidak boleh mengandung karakter < atau >.`);
    return v;
  }

  throwIfAny(message = 'Data yang dikirim tidak valid.') {
    if (this.errors.length > 0) {
      throw new AppError(`${message} ${this.errors[0].message}`, 400, 'VALIDATION_ERROR', this.errors);
    }
  }
}

export function checkPassword(validator, password, field = 'password') {
  if (typeof password !== 'string' || password.length === 0) {
    validator.add(field, 'Kata sandi wajib diisi.');
    return;
  }
  if (password.length < 8) validator.add(field, 'Kata sandi minimal 8 karakter.');
  else if (password.length > 72) validator.add(field, 'Kata sandi maksimal 72 karakter.');
  else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    validator.add(field, 'Kata sandi harus mengandung huruf dan angka.');
  }
}
