"use strict";
/**
 * @module @forge/tcode-interfaces
 * @fileoverview T-Code system interface definitions for dependency inversion
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 *
 * This package contains pure interface definitions with zero runtime dependencies.
 * It enables dependency inversion to break circular dependencies in the T-Code system.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
// Export all interfaces from separate files
__exportStar(require("./core.interface"), exports);
__exportStar(require("./storage.interface"), exports);
__exportStar(require("./retrieval.interface"), exports);
__exportStar(require("./indexing.interface"), exports);
__exportStar(require("./provider.interface"), exports);
__exportStar(require("./types"), exports);
__exportStar(require("./config.interface"), exports);
__exportStar(require("./events.interface"), exports);
//# sourceMappingURL=index.js.map