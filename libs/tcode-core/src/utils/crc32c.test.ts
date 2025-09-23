import { describe, it, expect } from 'vitest';
import { crc32c, crc32cHex, crc32cBuffer } from './crc32c';

describe('CRC32C Cross-Platform Implementation', () => {
  it('should calculate correct CRC32C for known test vectors', () => {
    // Test vector from RFC 3720
    const testVector = '123456789';
    const expectedChecksum = 0xe3069283;
    
    expect(crc32c(testVector)).toBe(expectedChecksum);
  });

  it('should return correct hex string', () => {
    const input = '123456789';
    const expectedHex = 'e3069283';
    
    expect(crc32cHex(input)).toBe(expectedHex);
  });

  it('should handle Buffer input', () => {
    const input = Buffer.from('123456789');
    const expectedChecksum = 0xe3069283;
    
    expect(crc32c(input)).toBe(expectedChecksum);
  });

  it('should handle ArrayBuffer input', () => {
    const encoder = new TextEncoder();
    const input = encoder.encode('123456789').buffer;
    const expectedChecksum = 0xe3069283;
    
    expect(crc32c(input)).toBe(expectedChecksum);
  });

  it('should handle Uint8Array input', () => {
    const encoder = new TextEncoder();
    const input = encoder.encode('123456789');
    const expectedChecksum = 0xe3069283;
    
    expect(crc32c(input)).toBe(expectedChecksum);
  });

  it('should return correct Buffer output', () => {
    const input = '123456789';
    const buffer = crc32cBuffer(input);
    
    expect(buffer.length).toBe(4);
    expect(buffer.readUInt32BE(0)).toBe(0xe3069283);
  });

  it('should handle empty input', () => {
    expect(crc32c('')).toBe(0);
    expect(crc32cHex('')).toBe('00000000');
  });

  it('should be consistent across multiple calls', () => {
    const input = 'test data for consistency';
    const result1 = crc32c(input);
    const result2 = crc32c(input);
    
    expect(result1).toBe(result2);
  });
});
