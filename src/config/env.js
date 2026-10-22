import dotenv from 'dotenv';
import Joi from 'joi';

// Load .env file
dotenv.config();

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(5000),
  MONGODB_URI: Joi.string()
    .required()
    .description('MongoDB Connection URI'),
  JWT_SECRET: Joi.string()
    .min(16)
    .required()
    .description('JWT Secret Key for signing tokens'),
  JWT_EXPIRES_IN: Joi.string()
    .default('15m')
    .description('Access token expiration timeframe'),
  JWT_ACCESS_EXPIRES_IN: Joi.string()
    .default('15m')
    .description('Access token expiration timeframe (default 15m)'),
  JWT_REFRESH_SECRET: Joi.string()
    .min(16)
    .default(process.env.JWT_SECRET)
    .description('Refresh token secret key'),
  JWT_REFRESH_EXPIRES_IN: Joi.string()
    .default('7d')
    .description('Refresh token expiration timeframe (default 7d)'),
  EMAIL_FROM: Joi.string()
    .default('noreply@gov-pb.example.org')
    .description('Sender email address for notifications'),
  RESIDENCY_VALIDITY_MONTHS: Joi.number()
    .default(12)
    .description('Number of months residency verification remains active before expiring'),
  CLIENT_URL: Joi.string()
    .default('http://localhost:3000')
    .description('Client frontend URL for CORS whitelist'),
  GEMINI_API_KEY: Joi.string()
    .allow('')
    .optional()
    .description('Google Gemini API Key'),
  RATE_LIMIT_WINDOW_MS: Joi.number()
    .default(15 * 60 * 1000)
    .description('Global rate limit window in milliseconds (default 15m)'),
  RATE_LIMIT_MAX: Joi.number()
    .default(100)
    .description('Max requests per windowMs for standard users'),
  AUTH_RATE_LIMIT_MAX: Joi.number()
    .default(15)
    .description('Max requests per windowMs for auth routes'),
  BODY_LIMIT: Joi.string()
    .default('10mb')
    .description('JSON and urlencoded body payload limit'),
  WEBAUTHN_RP_ID: Joi.string().default('localhost'),
  WEBAUTHN_RP_NAME: Joi.string().default('Civic Voice'),
  WEBAUTHN_ORIGIN: Joi.string().uri().default('http://localhost:5173'),
  IDENTITY_TOKEN_SECRET: Joi.string().min(32).optional(),
  IDENTITY_ENCRYPTION_KEY: Joi.string().hex().length(64).optional(),
  IDENTITY_FACE_MATCH_THRESHOLD: Joi.number().min(0).max(1).default(0.82),
  IDENTITY_TEMPLATE_RETENTION_DAYS: Joi.number().integer().min(1).default(730),
  IDENTITY_AADHAAR_PROVIDER: Joi.string().valid('mock', 'external').default('mock'),
  IDENTITY_FACE_PROVIDER: Joi.string().valid('mock', 'external').default('mock'),
  IDENTITY_PROVIDER_MODULE: Joi.string().optional()
})
  .unknown() // allow other standard system env vars
  .required();

const { error, value: envVars } = envSchema.validate(process.env, {
  abortEarly: false,
  stripUnknown: false
});

if (error) {
  const missingOrInvalid = error.details.map((d) => ` - ${d.message}`).join('\n');
  console.error('\x1b[31m%s\x1b[0m', '❌ CRITICAL: Environment configuration validation failed:');
  console.error(missingOrInvalid);
  process.exit(1);
}

export const env = {
  NODE_ENV: envVars.NODE_ENV,
  PORT: envVars.PORT,
  MONGODB_URI: envVars.MONGODB_URI,
  JWT_SECRET: envVars.JWT_SECRET,
  JWT_EXPIRES_IN: envVars.JWT_ACCESS_EXPIRES_IN || envVars.JWT_EXPIRES_IN,
  JWT_ACCESS_EXPIRES_IN: envVars.JWT_ACCESS_EXPIRES_IN,
  JWT_REFRESH_SECRET: envVars.JWT_REFRESH_SECRET || envVars.JWT_SECRET,
  JWT_REFRESH_EXPIRES_IN: envVars.JWT_REFRESH_EXPIRES_IN,
  EMAIL_FROM: envVars.EMAIL_FROM,
  RESIDENCY_VALIDITY_MONTHS: envVars.RESIDENCY_VALIDITY_MONTHS,
  CLIENT_URL: envVars.CLIENT_URL,
  GEMINI_API_KEY: envVars.GEMINI_API_KEY,
  RATE_LIMIT_WINDOW_MS: envVars.RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_MAX: envVars.RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_MAX: envVars.AUTH_RATE_LIMIT_MAX,
  BODY_LIMIT: envVars.BODY_LIMIT,
  WEBAUTHN_RP_ID: envVars.WEBAUTHN_RP_ID,
  WEBAUTHN_RP_NAME: envVars.WEBAUTHN_RP_NAME,
  WEBAUTHN_ORIGIN: envVars.WEBAUTHN_ORIGIN,
  IDENTITY_TOKEN_SECRET: envVars.IDENTITY_TOKEN_SECRET || envVars.JWT_SECRET,
  IDENTITY_ENCRYPTION_KEY: envVars.IDENTITY_ENCRYPTION_KEY,
  IDENTITY_FACE_MATCH_THRESHOLD: envVars.IDENTITY_FACE_MATCH_THRESHOLD,
  IDENTITY_TEMPLATE_RETENTION_DAYS: envVars.IDENTITY_TEMPLATE_RETENTION_DAYS,
  IDENTITY_AADHAAR_PROVIDER: envVars.IDENTITY_AADHAAR_PROVIDER,
  IDENTITY_FACE_PROVIDER: envVars.IDENTITY_FACE_PROVIDER,
  IDENTITY_PROVIDER_MODULE: envVars.IDENTITY_PROVIDER_MODULE,
  isProduction: envVars.NODE_ENV === 'production',
  isDevelopment: envVars.NODE_ENV === 'development',
  isTest: envVars.NODE_ENV === 'test'
};
