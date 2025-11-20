"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VERSION = exports.strategyFactory = exports.DecompositionStrategyFactory = exports.DomainSpecificDecomposition = exports.RiskBasedDecomposition = exports.ComplexityBasedDecomposition = exports.DataDrivenDecomposition = exports.TemporalDecomposition = exports.FunctionalDecomposition = exports.DecompositionEngine = void 0;
exports.createDecompositionEngine = createDecompositionEngine;
const tslib_1 = require("tslib");
var decomposition_engine_1 = require("./engine/decomposition-engine");
Object.defineProperty(exports, "DecompositionEngine", { enumerable: true, get: function () { return decomposition_engine_1.DecompositionEngine; } });
tslib_1.__exportStar(require("./types/decomposition.types"), exports);
var strategies_1 = require("./strategies");
Object.defineProperty(exports, "FunctionalDecomposition", { enumerable: true, get: function () { return strategies_1.FunctionalDecomposition; } });
Object.defineProperty(exports, "TemporalDecomposition", { enumerable: true, get: function () { return strategies_1.TemporalDecomposition; } });
Object.defineProperty(exports, "DataDrivenDecomposition", { enumerable: true, get: function () { return strategies_1.DataDrivenDecomposition; } });
Object.defineProperty(exports, "ComplexityBasedDecomposition", { enumerable: true, get: function () { return strategies_1.ComplexityBasedDecomposition; } });
Object.defineProperty(exports, "RiskBasedDecomposition", { enumerable: true, get: function () { return strategies_1.RiskBasedDecomposition; } });
Object.defineProperty(exports, "DomainSpecificDecomposition", { enumerable: true, get: function () { return strategies_1.DomainSpecificDecomposition; } });
Object.defineProperty(exports, "DecompositionStrategyFactory", { enumerable: true, get: function () { return strategies_1.DecompositionStrategyFactory; } });
Object.defineProperty(exports, "strategyFactory", { enumerable: true, get: function () { return strategies_1.strategyFactory; } });
tslib_1.__exportStar(require("./utils/decomposition-utils"), exports);
exports.VERSION = '1.0.0';
function createDecompositionEngine(config) {
    return new DecompositionEngine(config);
}
exports.default = DecompositionEngine;
