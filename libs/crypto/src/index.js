"use strict";
/**
 * FORGE Framework Cryptographic Utilities
 *
 * Provides Ed25519 signing, verification, and cryptographic primitives
 * for the FORGE Framework content-addressable system.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Ed25519Signer = exports.version = void 0;
exports.version = '1.0.0';
// Export Ed25519 signing and verification
var ed25519_js_1 = require("./ed25519.js");
Object.defineProperty(exports, "Ed25519Signer", { enumerable: true, get: function () { return ed25519_js_1.Ed25519Signer; } });
//# sourceMappingURL=index.js.map