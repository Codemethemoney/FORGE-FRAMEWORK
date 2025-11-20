"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventLogger = exports.BMadEventBus = void 0;
exports.EventHandler = EventHandler;
const events_1 = require("events");
const bmad_types_1 = require("../types/bmad.types");
const uuid_1 = require("uuid");
class BMadEventBus extends events_1.EventEmitter {
    static instance;
    eventHistory = [];
    subscribers = new Map();
    performanceMonitor = null;
    maxHistorySize = 10000;
    eventMetrics = new Map();
    constructor() {
        super();
        this.setMaxListeners(1000);
    }
    setPerformanceMonitor(monitor) {
        this.performanceMonitor = monitor;
    }
    static getInstance() {
        if (!BMadEventBus.instance) {
            BMadEventBus.instance = new BMadEventBus();
        }
        return BMadEventBus.instance;
    }
    emitEvent(type, source, payload, taskId, metadata) {
        const startTime = performance.now();
        const event = {
            id: (0, uuid_1.v4)(),
            type,
            timestamp: Date.now(),
            source,
            taskId,
            payload,
            metadata
        };
        this.eventMetrics.set(type, (this.eventMetrics.get(type) || 0) + 1);
        this.addToHistory(event);
        this.emit(type, event);
        const subscribers = this.subscribers.get(type);
        if (subscribers) {
            subscribers.forEach(handler => {
                try {
                    handler(event);
                }
                catch (error) {
                    console.error(`Error in event handler for ${type}:`, error);
                }
            });
        }
        const duration = performance.now() - startTime;
        this.performanceMonitor?.recordMetric('event_propagation_ms', duration);
        if (duration > 2) {
            this.emitEvent(bmad_types_1.BMadEventType.PERFORMANCE_DEGRADED, 'EventBus', {
                metric: 'event_propagation',
                duration,
                threshold: 2,
                eventType: type
            });
        }
        return event.id;
    }
    subscribe(type, handler) {
        if (!this.subscribers.has(type)) {
            this.subscribers.set(type, new Set());
        }
        this.subscribers.get(type).add(handler);
        return () => {
            const subscribers = this.subscribers.get(type);
            if (subscribers) {
                subscribers.delete(handler);
                if (subscribers.size === 0) {
                    this.subscribers.delete(type);
                }
            }
        };
    }
    subscribeAll(handler) {
        const unsubscribers = [];
        Object.values(bmad_types_1.BMadEventType).forEach(type => {
            unsubscribers.push(this.subscribe(type, handler));
        });
        return () => {
            unsubscribers.forEach(unsub => unsub());
        };
    }
    getHistory(filter) {
        let history = [...this.eventHistory];
        if (filter) {
            if (filter.type) {
                history = history.filter(e => e.type === filter.type);
            }
            if (filter.taskId) {
                history = history.filter(e => e.taskId === filter.taskId);
            }
            if (filter.source) {
                history = history.filter(e => e.source === filter.source);
            }
            if (filter.since) {
                history = history.filter(e => e.timestamp >= filter.since);
            }
        }
        return history;
    }
    clearHistory() {
        this.eventHistory = [];
    }
    getEventMetrics() {
        const metrics = {};
        this.eventMetrics.forEach((count, type) => {
            metrics[type] = count;
        });
        return metrics;
    }
    resetMetrics() {
        this.eventMetrics.clear();
    }
    addToHistory(event) {
        this.eventHistory.push(event);
        if (this.eventHistory.length > this.maxHistorySize) {
            this.eventHistory = this.eventHistory.slice(-this.maxHistorySize);
        }
    }
    async waitForEvent(type, predicate, timeoutMs = 5000) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                cleanup();
                reject(new Error(`Timeout waiting for event ${type}`));
            }, timeoutMs);
            const cleanup = () => {
                clearTimeout(timer);
                this.removeListener(type, handler);
            };
            const handler = (event) => {
                if (!predicate || predicate(event)) {
                    cleanup();
                    resolve(event);
                }
            };
            this.on(type, handler);
        });
    }
    batchEmit(events) {
        const startTime = performance.now();
        const eventIds = [];
        for (const event of events) {
            const id = this.emitEvent(event.type, event.source, event.payload, event.taskId, event.metadata);
            eventIds.push(id);
        }
        const duration = performance.now() - startTime;
        this.performanceMonitor?.recordMetric('batch_event_propagation_ms', duration);
        return eventIds;
    }
}
exports.BMadEventBus = BMadEventBus;
function EventHandler(eventType) {
    return function (target, propertyKey, descriptor) {
        const originalMethod = descriptor.value;
        const eventBus = BMadEventBus.getInstance();
        let subscribed = false;
        descriptor.value = function (...args) {
            if (!subscribed) {
                eventBus.subscribe(eventType, originalMethod.bind(this));
                subscribed = true;
            }
            return originalMethod.apply(this, args);
        };
        return descriptor;
    };
}
class EventLogger {
    eventBus;
    logLevel;
    constructor(logLevel = 'normal') {
        this.eventBus = BMadEventBus.getInstance();
        this.logLevel = logLevel;
        this.setupLogging();
    }
    setupLogging() {
        this.eventBus.subscribeAll((event) => {
            switch (this.logLevel) {
                case 'verbose':
                    console.log(`[${new Date(event.timestamp).toISOString()}] ${event.type}`, {
                        id: event.id,
                        source: event.source,
                        taskId: event.taskId,
                        payload: event.payload,
                        metadata: event.metadata
                    });
                    break;
                case 'normal':
                    console.log(`[${new Date(event.timestamp).toISOString()}] ${event.type} from ${event.source}`);
                    break;
                case 'minimal':
                    if (event.type === bmad_types_1.BMadEventType.ERROR_OCCURRED ||
                        event.type === bmad_types_1.BMadEventType.WARNING_RAISED ||
                        event.type === bmad_types_1.BMadEventType.TASK_FAILED) {
                        console.log(`[${new Date(event.timestamp).toISOString()}] ${event.type}`, event.payload);
                    }
                    break;
            }
        });
    }
    setLogLevel(level) {
        this.logLevel = level;
    }
}
exports.EventLogger = EventLogger;
