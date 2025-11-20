const CRC32C_TABLE = (() => {
    const table = new Array(256);
    const POLYNOMIAL = 0x82F63B78;
    for (let i = 0; i < 256; i++) {
        let crc = i;
        for (let j = 0; j < 8; j++) {
            if (crc & 1) {
                crc = (crc >>> 1) ^ POLYNOMIAL;
            }
            else {
                crc = crc >>> 1;
            }
        }
        table[i] = crc >>> 0;
    }
    return table;
})();
function toBuffer(input) {
    if (typeof input === 'string') {
        return Buffer.from(input, 'utf8');
    }
    if (Buffer.isBuffer(input)) {
        return input;
    }
    if (input instanceof ArrayBuffer) {
        return Buffer.from(input);
    }
    const view = input;
    return Buffer.from(view.buffer, view.byteOffset ?? 0, view.byteLength ?? view.buffer.byteLength);
}
export function crc32c(input) {
    const buffer = toBuffer(input);
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buffer.length; i++) {
        const byte = buffer[i];
        const tableIndex = (crc ^ byte) & 0xFF;
        crc = (crc >>> 8) ^ CRC32C_TABLE[tableIndex];
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}
export function crc32cHex(input) {
    return crc32c(input).toString(16).padStart(8, '0');
}
export function crc32cBuffer(input) {
    const checksum = crc32c(input);
    const buffer = Buffer.allocUnsafe(4);
    buffer.writeUInt32BE(checksum, 0);
    return buffer;
}
export default {
    crc32c,
    crc32cHex,
    crc32cBuffer
};
if (process.env['NODE_ENV'] === 'test') {
    const testResult = crc32c('123456789');
    const expected = 0xe3069283;
    if (testResult !== expected) {
        throw new Error(`CRC32C implementation test failed: expected ${expected.toString(16)}, got ${testResult.toString(16)}`);
    }
}
