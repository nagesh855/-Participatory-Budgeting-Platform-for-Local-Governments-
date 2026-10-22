/**
 * Standard API Response Structure
 * Guarantees uniform response shape across the entire application:
 * { success: boolean, message: string, data: any, meta?: object }
 */
export class ApiResponse {
  /**
   * @param {number} statusCode - HTTP status code
   * @param {any} data - Response payload
   * @param {string} [message='Success'] - Human-readable status message
   * @param {object|null} [meta=null] - Optional metadata (e.g., pagination info)
   */
  constructor(statusCode, data = null, message = 'Success', meta = null) {
    this.statusCode = statusCode;
    this.success = statusCode < 400;

    // Gracefully handle (statusCode, messageString, dataObject, meta) if swapped
    if (typeof data === 'string' && typeof message === 'object' && message !== null) {
      this.message = data;
      this.data = message;
    } else {
      this.message = message;
      this.data = data;
    }

    if (meta !== null && meta !== undefined) {
      this.meta = meta;
    }
  }

  /**
   * Send JSON response via Express Response object
   * @param {import('express').Response} res
   */
  send(res) {
    const payload = {
      success: this.success,
      message: this.message,
      data: this.data,
      ...(this.meta ? { meta: this.meta } : {})
    };
    return res.status(this.statusCode).json(payload);
  }

  // Pre-configured static convenience methods
  static ok(res, data, message = 'Success', meta = null) {
    return new ApiResponse(200, data, message, meta).send(res);
  }

  static created(res, data, message = 'Resource created successfully') {
    return new ApiResponse(201, data, message).send(res);
  }

  static noContent(res, message = 'Resource deleted successfully') {
    return new ApiResponse(200, null, message).send(res);
  }
}
