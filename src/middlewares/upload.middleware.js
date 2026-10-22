import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

// ─────────────────────────────────────────────────────────────────────────────
// RESIDENCY DOCUMENT UPLOAD  (existing — single file, strict types)
// ─────────────────────────────────────────────────────────────────────────────

const RESIDENCY_UPLOAD_DIR = path.resolve('uploads', 'residency');
if (!fs.existsSync(RESIDENCY_UPLOAD_DIR)) {
  fs.mkdirSync(RESIDENCY_UPLOAD_DIR, { recursive: true });
}

const RESIDENCY_ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
const RESIDENCY_ALLOWED_EXT = ['.pdf', '.jpg', '.jpeg', '.png'];

const residencyStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, RESIDENCY_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `doc_${crypto.randomUUID()}_${Date.now()}${ext}`);
  }
});

const residencyFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!RESIDENCY_ALLOWED_MIME.includes(file.mimetype) || !RESIDENCY_ALLOWED_EXT.includes(ext)) {
    return cb(
      ApiError.badRequest(
        `Invalid file type '${ext}'. Only PDF, JPG, and PNG documents are allowed.`
      ),
      false
    );
  }
  cb(null, true);
};

export const uploadResidencyDoc = multer({
  storage: residencyStorage,
  fileFilter: residencyFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB
}).single('document');

// ─────────────────────────────────────────────────────────────────────────────
// PROPOSAL ATTACHMENT UPLOAD  (new — up to 5 files, broader types)
// ─────────────────────────────────────────────────────────────────────────────

const PROPOSAL_UPLOAD_DIR = path.resolve('uploads', 'proposals');
if (!fs.existsSync(PROPOSAL_UPLOAD_DIR)) {
  fs.mkdirSync(PROPOSAL_UPLOAD_DIR, { recursive: true });
}

/**
 * Accepted MIME types for proposal attachments.
 * Covers images, PDFs, and common office documents.
 */
const PROPOSAL_ALLOWED_MIME = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
  'image/gif',
  'image/webp',
  'video/mp4',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
];

const PROPOSAL_ALLOWED_EXT = [
  '.pdf', '.jpg', '.jpeg', '.png', '.gif', '.webp',
  '.mp4', '.doc', '.docx', '.xls', '.xlsx'
];

const proposalStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, PROPOSAL_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `att_${crypto.randomUUID()}_${Date.now()}${ext}`);
  }
});

const proposalFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!PROPOSAL_ALLOWED_MIME.includes(file.mimetype) || !PROPOSAL_ALLOWED_EXT.includes(ext)) {
    return cb(
      ApiError.badRequest(
        `File type '${file.mimetype}' (${ext}) is not allowed for proposal attachments.`
      ),
      false
    );
  }
  cb(null, true);
};

/**
 * Multer middleware for proposal attachments.
 * Accepts up to 5 files under the field name 'files'.
 * Each file is capped at 10 MB.
 */
export const uploadProposalAttachments = multer({
  storage: proposalStorage,
  fileFilter: proposalFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB per file
    files: 5                    // max 5 files per request
  }
}).array('files', 5);

// ─────────────────────────────────────────────────────────────────────────────
// EXPENSE RECEIPT UPLOAD (single receipt image/pdf)
// ─────────────────────────────────────────────────────────────────────────────

const EXPENSE_UPLOAD_DIR = path.resolve('uploads', 'expenses');
if (!fs.existsSync(EXPENSE_UPLOAD_DIR)) {
  fs.mkdirSync(EXPENSE_UPLOAD_DIR, { recursive: true });
}

const expenseStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, EXPENSE_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `rcpt_${crypto.randomUUID()}_${Date.now()}${ext}`);
  }
});

const expenseFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedMime = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
  const allowedExt = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];

  if (!allowedMime.includes(file.mimetype) || !allowedExt.includes(ext)) {
    return cb(
      ApiError.badRequest(
        `File type '${file.mimetype}' (${ext}) is not allowed for receipts. Only PDF, JPG, PNG, and WEBP are permitted.`
      ),
      false
    );
  }
  cb(null, true);
};

export const uploadExpenseReceipt = multer({
  storage: expenseStorage,
  fileFilter: expenseFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB
  }
}).single('receipt');

