import Joi from 'joi';

const tokenId = Joi.string().hex().length(24).required();
const webauthnResponse = Joi.object().unknown(true).min(1).required();
const consent = Joi.boolean().valid(true).required();
export const cycleIdentitySchema = Joi.object({ cycleId: tokenId, consent });
export const registerOptionsSchema = Joi.object({ consent });
export const registerVerifySchema = Joi.object({ id: Joi.string().required() }).unknown(true).required();
export const webauthnVerifySchema = Joi.object({ response: webauthnResponse.optional() }).unknown(true);
export const aadhaarInitiateSchema = Joi.object({ cycleId: tokenId, identifier: Joi.string().pattern(/^(?:\d{12}|\d{16})$/).required(), consent });
export const aadhaarVerifySchema = Joi.object({ transactionId: tokenId, otp: Joi.string().pattern(/^\d{6}$/).required() });
export const otpSendSchema = Joi.object({ cycleId: tokenId, consent });
export const otpVerifySchema = Joi.object({ transactionId: tokenId, otp: Joi.string().pattern(/^\d{6}$/).required() });
export const faceSchema = Joi.object({
  cycleId: tokenId.optional(),
  image: Joi.string().pattern(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/).max(7_100_000).required(),
  livenessPromptsCompleted: Joi.number().integer().min(2).max(5).required(),
  consent
});
export { aadhaarInitiateSchema as aadhaarBodySchema };
