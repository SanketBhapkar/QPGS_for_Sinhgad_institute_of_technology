/**
 * 🔒 Security Utilities for QPGS Application
 *
 * This module provides security functions to prevent common vulnerabilities
 * like ReDoS attacks, XSS, and input validation bypass.
 */

/**
 * Sanitizes search input to prevent ReDoS (Regular Expression Denial of Service) attacks
 *
 * @param {string} input - Raw user search input
 * @param {number} maxLength - Maximum allowed length (default: 100)
 * @returns {string} - Sanitized search string safe for use in includes() operations
 *
 * Security measures applied:
 * - Escapes all regex special characters: . * + ? ^ $ {} ( ) | [ ] \
 * - Limits input length to prevent memory exhaustion
 * - Trims whitespace
 * - Converts to lowercase for consistent searching
 */
export const sanitizeSearchInput = (input, maxLength = 100) => {
  if (!input || typeof input !== 'string') return '';

  return input
    .toLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // Escape regex special characters
    .slice(0, maxLength) // Limit length to prevent excessive processing
    .trim();
};

/**
 * Validates and sanitizes file names to prevent path traversal attacks
 *
 * @param {string} fileName - User-provided file name
 * @returns {boolean} - True if file name is safe
 */
export const isValidFileName = (fileName) => {
  if (!fileName || typeof fileName !== 'string') return false;

  // Check for path traversal attempts
  if (fileName.includes('..')) return false;
  if (fileName.includes('/') || fileName.includes('\\')) return false;

  // Check for reserved characters
  const reservedChars = /[<>:"|?*\x00-\x1f]/;
  if (reservedChars.test(fileName)) return false;

  // Check length
  if (fileName.length > 255) return false;

  return true;
};

/**
 * Basic HTML/XSS sanitization for user content
 *
 * @param {string} input - User input that may contain HTML
 * @returns {string} - Sanitized string with HTML entities escaped
 */
export const escapeHtml = (input) => {
  if (!input || typeof input !== 'string') return '';

  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

/**
 * Validates uploaded file type and size
 *
 * @param {File} file - File object from file input
 * @param {Array<string>} allowedTypes - Array of allowed MIME types
 * @param {number} maxSize - Maximum file size in bytes (default: 5MB)
 * @returns {Object} - {isValid: boolean, error: string}
 */
export const validateUploadedFile = (file, allowedTypes, maxSize = 5 * 1024 * 1024) => {
  if (!file) {
    return { isValid: false, error: 'No file provided' };
  }

  // Check file size
  if (file.size > maxSize) {
    const maxSizeMB = Math.round(maxSize / (1024 * 1024));
    return { isValid: false, error: `File too large. Maximum size: ${maxSizeMB}MB` };
  }

  // Check file name
  if (!isValidFileName(file.name)) {
    return { isValid: false, error: 'Invalid file name' };
  }

  // Check MIME type (with fallback to extension)
  const isValidMimeType = allowedTypes.includes(file.type);
  const extension = file.name.toLowerCase().split('.').pop();
  const isValidExtension = ['xlsx', 'xls', 'csv'].includes(extension);

  if (!isValidMimeType && !isValidExtension) {
    return { isValid: false, error: 'Invalid file type' };
  }

  return { isValid: true, error: null };
};

/**
 * Audit logging for security events
 *
 * @param {string} event - Security event type
 * @param {Object} details - Additional event details
 * @param {string} userId - User ID who triggered the event
 */
export const logSecurityEvent = (event, details = {}, userId = null) => {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    event,
    userId,
    details,
    userAgent: navigator.userAgent,
    url: window.location.href
  };

  // In production, send to security monitoring service
  console.warn('🔒 SECURITY EVENT:', logEntry);

  // You can extend this to send to external logging service:
  // - Sentry for error tracking
  // - CloudWatch for AWS deployments
  // - Custom security monitoring endpoint
};