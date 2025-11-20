"use strict";
/**
 * @module @forge/bmad-interfaces
 * @fileoverview B-Mad System Interface Definitions
 * @description Central export point for all B-Mad interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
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
exports.INTERFACES_VERSION = exports.TaskStatus = exports.MetricType = exports.BMadEventType = void 0;
exports.isUsingInterfaces = isUsingInterfaces;
// Core types
__exportStar(require("./types"), exports);
// Event bus interfaces
__exportStar(require("./event-bus.interface"), exports);
// Performance monitoring interfaces
__exportStar(require("./performance.interface"), exports);
// Clarifier interfaces
__exportStar(require("./clarifier.interface"), exports);
// Confidence interfaces
__exportStar(require("./confidence.interface"), exports);
// Validator interfaces
__exportStar(require("./validator.interface"), exports);
var types_1 = require("./types");
Object.defineProperty(exports, "BMadEventType", { enumerable: true, get: function () { return types_1.BMadEventType; } });
Object.defineProperty(exports, "MetricType", { enumerable: true, get: function () { return types_1.MetricType; } });
Object.defineProperty(exports, "TaskStatus", { enumerable: true, get: function () { return types_1.TaskStatus; } });
/**
 * Version identifier for interface compatibility
 */
exports.INTERFACES_VERSION = '1.0.0';
/**
 * Check if using interfaces package
 */
function isUsingInterfaces() {
    return true;
}
//# sourceMappingURL=index.js.map