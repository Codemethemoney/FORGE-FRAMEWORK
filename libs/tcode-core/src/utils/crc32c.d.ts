type Input = Buffer | ArrayBuffer | ArrayBufferView | string;
export declare function crc32c(input: Input): number;
export declare function crc32cHex(input: Input): string;
export declare function crc32cBuffer(input: Input): Buffer;
declare const _default: {
    crc32c: typeof crc32c;
    crc32cHex: typeof crc32cHex;
    crc32cBuffer: typeof crc32cBuffer;
};
export default _default;
//# sourceMappingURL=crc32c.d.ts.map