"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceMonitor = exports.BMadEventBus = void 0;
exports.initializeBMadSystem = initializeBMadSystem;
exports.getBMadSystem = getBMadSystem;
const tslib_1 = require("tslib");
const event_bus_1 = require("./events/event-bus");
const performance_monitor_1 = require("./performance/performance-monitor");
var event_bus_2 = require("./events/event-bus");
Object.defineProperty(exports, "BMadEventBus", { enumerable: true, get: function () { return event_bus_2.BMadEventBus; } });
var performance_monitor_2 = require("./performance/performance-monitor");
Object.defineProperty(exports, "PerformanceMonitor", { enumerable: true, get: function () { return performance_monitor_2.PerformanceMonitor; } });
tslib_1.__exportStar(require("./types/bmad.types"), exports);
function initializeBMadSystem() {
    const eventBus = event_bus_1.BMadEventBus.getInstance();
    const performanceMonitor = performance_monitor_1.PerformanceMonitor.getInstance();
    eventBus.setPerformanceMonitor(performanceMonitor);
    performanceMonitor.setEventBus(eventBus);
    return {
        eventBus,
        performanceMonitor
    };
}
function getBMadSystem() {
    return initializeBMadSystem();
}
exports.default = {
    initializeBMadSystem,
    getBMadSystem,
    BMadEventBus: event_bus_1.BMadEventBus,
    PerformanceMonitor: performance_monitor_1.PerformanceMonitor
};
