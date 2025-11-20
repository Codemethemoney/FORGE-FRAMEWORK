"use strict";
/**
 * @fileoverview Logger utility for the mapper module
 * @module @forge/bmad-mapper/utils
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLogger = createLogger;
const winston_1 = __importDefault(require("winston"));
const path_1 = __importDefault(require("path"));
const logDir = path_1.default.join(process.cwd(), 'logs');
/**
 * Create a logger instance
 */
function createLogger(name) {
    return winston_1.default.createLogger({
        level: process.env['LOG_LEVEL'] || 'info',
        format: winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.errors({ stack: true }), winston_1.default.format.splat(), winston_1.default.format.json()),
        defaultMeta: { service: `bmad-mapper:${name}` },
        transports: [
            // Console transport
            new winston_1.default.transports.Console({
                format: winston_1.default.format.combine(winston_1.default.format.colorize(), winston_1.default.format.simple()),
                silent: process.env['NODE_ENV'] === 'test'
            }),
            // File transport for errors
            new winston_1.default.transports.File({
                filename: path_1.default.join(logDir, 'mapper-error.log'),
                level: 'error',
                maxsize: 5242880, // 5MB
                maxFiles: 5
            }),
            // File transport for all logs
            new winston_1.default.transports.File({
                filename: path_1.default.join(logDir, 'mapper-combined.log'),
                maxsize: 5242880, // 5MB
                maxFiles: 5
            })
        ]
    });
}
//# sourceMappingURL=logger.js.map