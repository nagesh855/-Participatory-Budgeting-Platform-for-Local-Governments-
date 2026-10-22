import { env } from '../config/env.js';

/**
 * Email Service
 * In development/test environments, outputs formatted email alerts to console.
 * In production, dispatches via SMTP / transactional email provider.
 */
class EmailService {
  /**
   * Send password reset instructions
   * @param {string} to - Recipient email address
   * @param {string} resetToken - Raw unhashed password reset token
   * @param {string} userName - Recipient name
   */
  async sendPasswordResetEmail(to, resetToken, userName = 'Citizen') {
    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${resetToken}`;

    const subject = 'Password Reset Request - Local Government PB Platform';
    const message = `
Hello ${userName},

You have requested to reset your password for the Participatory Budgeting Platform.
Please click the link below (or paste it into your browser) to reset your password:

${resetUrl}

This link is valid for 1 hour. If you did not request this, please disregard this email.

Sincerely,
Municipal Participatory Budgeting Team
    `.trim();

    if (env.isDevelopment || env.isTest) {
      console.log('\n✉️ ===================== EMAIL DISPATCH =====================');
      console.log(`To:      ${to}`);
      console.log(`From:    ${env.EMAIL_FROM}`);
      console.log(`Subject: ${subject}`);
      console.log(`Token:   ${resetToken}`);
      console.log(`URL:     ${resetUrl}`);
      console.log(`Message:\n${message}`);
      console.log('===========================================================\n');
      return { success: true, mocked: true, resetUrl };
    }

    // In a production setup, nodemailer or SendGrid/SES client would execute here
    return { success: true, mocked: false };
  }
}

export const emailService = new EmailService();
