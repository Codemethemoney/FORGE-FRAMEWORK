/**
 * Cross-platform CRC32C implementation
 * Uses polycrc which is pure JavaScript and works on all platforms
 * This wrapper maintains API compatibility with the original crc32c package
 */
import * as polycrc from 'polycrc';

// Type definitions for various input formats
type Input = Buffer | ArrayBuffer | ArrayBufferView | string;

/**
 * Convert various input types to Buffer for CRC32C calculation
 */
function toBuffer(input: Input): Buffer {
  if (typeof input === 'string') {
    return Buffer.from(input);
  }
  if (Buffer.isBuffer(input)) {
    return input;
  }
  if (input instanceof ArrayBuffer) {
    return Buffer.from(input);
  }
  // Handle typed arrays (Uint8Array, etc.)
  const view = input as ArrayBufferView;
  return Buffer.from(
    view.buffer,
    (view as any).byteOffset ?? 0,
    (view as any).byteLength ?? view.buffer.byteLength
  );
}

/**
 * Calculate CRC32C checksum
 * @param input - Data to calculate checksum for
 * @returns CRC32C checksum as number
 */
export function crc32c(input: Input): number {
  return polycrc.crc32c(toBuffer(input));
}

/**
 * Calculate CRC32C checksum and return as hexadecimal string
 * @param input - Data to calculate checksum for
 * @returns CRC32C checksum as 8-character hex string
 */
export function crc32cHex(input: Input): string {
  return crc32c(input).toString(16).padStart(8, '0');
}

/**
 * Calculate CRC32C checksum and return as Buffer
 * @param input - Data to calculate checksum for
 * @returns CRC32C checksum as 4-byte Buffer (big-endian)
 */
export function crc32cBuffer(input: Input): Buffer {
  const checksum = crc32c(input);
  const buffer = Buffer.allocUnsafe(4);
  buffer.writeUInt32BE(checksum, 0);
  return buffer;
}

// Default export for drop-in replacement
export default {
  crc32c,
  crc32cHex,
  crc32cBuffer
};

// Test the implementation
if (process.env.NODE_ENV === 'test') {
  // Known test vector: CRC32C('123456789') should be 0xe3069283
  const testResult = crc32c('123456789');
  const expected = 0xe3069283;
  if (testResult !== expected) {
    throw new Error(
      `CRC32C implementation test failed: expected ${expected.toString(16)}, got ${testResult.toString(16)}`
    );
  }
}
