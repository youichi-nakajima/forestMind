const crypto = require('node:crypto');

/**
 * Compute a SHA-256 hex hash of UTF-8 file content for external-modification detection.
 */
function computeContentHash(content) {
  return crypto.createHash('sha256').update(String(content ?? ''), 'utf8').digest('hex');
}

/**
 * Compare current disk content against the expected hash recorded at load/last save.
 */
function detectExternalConflict(diskContent, expectedHash) {
  const diskHash = computeContentHash(diskContent);
  if (typeof expectedHash !== 'string' || !expectedHash.trim()) {
    return { hasConflict: false, diskHash };
  }
  return {
    hasConflict: diskHash !== expectedHash.trim(),
    diskHash,
  };
}

module.exports = {
  computeContentHash,
  detectExternalConflict,
};
