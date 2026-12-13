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

function signToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

export const authService = {
  async register({ name, email, phone, password }) {
    if (!name || !email || !phone || !password) {
      throw new AppError('Nama, email, nomor WhatsApp, dan kata sandi wajib diisi.', 400, 'VALIDATION_ERROR');
    }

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
      const welcomeContent = `Selamat datang di PPDB SMA Muhammadiyah Bogor! Akun pendaftaran Anda telah berhasil dibuat dengan No. Pendaftaran: ${registrationNumber}. Silakan lengkapi biodata dan berkas Anda.`;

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

  async login({ role = 'applicant', identifier, password }) {
    if (!identifier || !password) {
      throw new AppError('Email/nomor pendaftaran dan kata sandi wajib diisi.', 400, 'VALIDATION_ERROR');
    }

    const cleanIdentifier = String(identifier).trim();

    if (role === 'admin') {
      const admin = await userRepository.findByEmail(cleanIdentifier);
      if (!admin || admin.user_role !== 'admin') {
        throw new AppError('Akun panitia tidak ditemukan atau tidak memiliki akses admin.', 401, 'INVALID_CREDENTIALS');
      }
      const isMatch = await bcrypt.compare(password, admin.password_hash);
      if (!isMatch) {
        throw new AppError('Kata sandi salah.', 401, 'INVALID_CREDENTIALS');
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
    if (!applicantRow || applicantRow.user_role !== 'applicant') {
      throw new AppError('Akun calon siswa tidak ditemukan.', 401, 'INVALID_CREDENTIALS');
    }

    const isMatch = await bcrypt.compare(password, applicantRow.password_hash);
    if (!isMatch) {
      throw new AppError('Kata sandi salah.', 401, 'INVALID_CREDENTIALS');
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
