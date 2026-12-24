import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { formatRegistrationNumber, generateMessageCode } from '../utils/regNumber.js';
import { userRepository } from '../repositories/userRepository.js';
import { applicationRepository } from '../repositories/applicationRepository.js';
import { documentRepository } from '../repositories/documentRepository.js';
import { settingsRepository } from '../repositories/settingsRepository.js';
import { whatsappLogRepository } from '../repositories/whatsappLogRepository.js';
import { auditLogRepository } from '../repositories/auditLogRepository.js';
import { whatsappService } from './whatsappService.js';
import { Validator, EMAIL_RE, PHONE_RE, normalizePhone, checkPassword } from '../utils/validators.js';

const INVALID_LOGIN_MESSAGE = 'Email/nomor pendaftaran atau kata sandi salah.';
// Dummy hash so failed lookups take the same time as a wrong password (prevents timing-based enumeration).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

function signToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN, algorithm: 'HS256' });
}

function validateRegistration({ name, email, phone, password }) {
  const v = new Validator();
  const cleanName = v.string('name', name, { required: true, min: 3, max: 100, label: 'Nama lengkap', noHtml: true });
  const cleanEmail = v.string('email', email, { required: true, max: 150, label: 'Email' });
  if (cleanEmail && !EMAIL_RE.test(cleanEmail)) v.add('email', 'Format email tidak valid.');
  const rawPhone = v.string('phone', phone, { required: true, max: 20, label: 'Nomor WhatsApp' });
  const cleanPhone = rawPhone ? normalizePhone(rawPhone) : rawPhone;
  if (cleanPhone && !PHONE_RE.test(cleanPhone)) v.add('phone', 'Nomor WhatsApp harus nomor Indonesia yang valid (contoh: 081234567890).');
  checkPassword(v, password);
  v.throwIfAny('Registrasi gagal.');
  return { name: cleanName, email: cleanEmail.toLowerCase(), phone: cleanPhone, password };
}

export const authService = {
  async register(body = {}) {
    const { name, email, phone, password } = validateRegistration(body);

    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw new AppError('Email sudah terdaftar. Silakan masuk menggunakan akun Anda.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await withTransaction(async (conn) => {
      const settings = await settingsRepository.get(conn);
      const academicYear = settings?.academic_year || '2026/2027';

      const userId = await userRepository.createUser(
        { email: email.trim(), passwordHash, fullName: name.trim(), phone: phone.trim(), role: 'applicant' },
        conn
      );

      const nextSeq = await applicationRepository.getNextSequenceNumber(conn);
      const registrationNumber = formatRegistrationNumber(nextSeq);

      const applicationId = await applicationRepository.createApplication(
        {
          userId,
          registrationNumber,
          academicYear,
          name: name.trim(),
          phone: phone.trim(),
        },
        conn
      );

      await documentRepository.createDefaultSlots(applicationId, conn);

      await auditLogRepository.create(
        {
          actorUserId: userId,
          actorLabel: 'Sistem',
          actionDescription: `Registrasi akun baru: ${name.trim()} (${registrationNumber})`,
          entityType: 'application',
          entityCode: registrationNumber,
        },
        conn
      );

      const messageCode = generateMessageCode();
      const welcomeContent = `Selamat datang di SPMB SMA Muhammadiyah Bogor! Akun pendaftaran Anda telah berhasil dibuat dengan No. Pendaftaran: ${registrationNumber}. Silakan lengkapi biodata dan berkas Anda.`;

      await whatsappLogRepository.create(
        {
          messageCode,
          applicationId,
          recipientPhone: phone.trim(),
          recipientName: name.trim(),
          msgType: 'Konfirmasi Registrasi Akun',
          msgContent: welcomeContent,
          deliveryStatus: 'queued',
        },
        conn
      );

      return {
        user: {
          id: userId,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          role: 'applicant',
          registrationNumber,
          status: 'draft',
        },
        waPayload: {
          messageCode,
          recipientPhone: phone.trim(),
          msgContent: welcomeContent,
        },
      };
    });

    await whatsappService.dispatchQueuedMessage(created.waPayload);

    const token = signToken({
      id: created.user.id,
      email: created.user.email,
      role: created.user.role,
      registrationNumber: created.user.registrationNumber,
    });

    return { token, user: created.user };
  },

  async login({ role = 'applicant', identifier, password } = {}) {
    if (typeof identifier !== 'string' || typeof password !== 'string' || !identifier.trim() || !password) {
      throw new AppError('Email/nomor pendaftaran dan kata sandi wajib diisi.', 400, 'VALIDATION_ERROR');
    }
    if (!['admin', 'applicant'].includes(role)) {
      throw new AppError('Peran login tidak valid.', 400, 'VALIDATION_ERROR');
    }
    if (identifier.length > 150 || password.length > 72) {
      throw new AppError(INVALID_LOGIN_MESSAGE, 401, 'INVALID_CREDENTIALS');
    }

    const cleanIdentifier = identifier.trim();

    if (role === 'admin') {
      const admin = await userRepository.findByEmail(cleanIdentifier);
      const validAdmin = admin && admin.user_role === 'admin' && admin.is_active !== 0;
      const isMatch = await bcrypt.compare(password, validAdmin ? admin.password_hash : DUMMY_HASH);
      if (!validAdmin || !isMatch) {
        throw new AppError(INVALID_LOGIN_MESSAGE, 401, 'INVALID_CREDENTIALS');
      }

      const user = {
        id: admin.id,
        name: admin.full_name,
        email: admin.email,
        phone: admin.phone,
        role: 'admin',
      };
      const token = signToken({ id: user.id, email: user.email, role: user.role });
      return { token, user };
    }

    const applicantRow = await applicationRepository.findByIdentifier(cleanIdentifier);
    const validApplicant = applicantRow && applicantRow.user_role === 'applicant';
    const isMatch = await bcrypt.compare(password, validApplicant ? applicantRow.password_hash : DUMMY_HASH);
    if (!validApplicant || !isMatch) {
      throw new AppError(INVALID_LOGIN_MESSAGE, 401, 'INVALID_CREDENTIALS');
    }

    const user = {
      id: applicantRow.uid,
      name: applicantRow.applicant_name || applicantRow.full_name,
      email: applicantRow.email,
      phone: applicantRow.phone || applicantRow.user_phone,
      role: 'applicant',
      registrationNumber: applicantRow.registration_number,
      status: applicantRow.application_status,
    };

    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      registrationNumber: user.registrationNumber,
    });

    return { token, user };
  },

  async getMe(userId) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError('Pengguna tidak ditemukan.', 404, 'USER_NOT_FOUND');
    }

    if (user.user_role === 'applicant') {
      const app = await applicationRepository.findByUserId(user.id);
      return {
        id: user.id,
        name: app?.applicant_name || user.full_name,
        email: user.email,
        phone: app?.phone || user.phone,
        role: user.user_role,
        registrationNumber: app?.registration_number || null,
        status: app?.application_status || 'draft',
      };
    }

    return {
      id: user.id,
      name: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.user_role,
    };
  },
};
