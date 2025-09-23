/**
 * @fileoverview Distributed tracing implementation with OpenTelemetry
 * @module @forge/observability/tracing
 */

import { 
  trace, 
  context, 
  SpanStatusCode, 
  SpanKind,
  Tracer,
  Span,
  SpanOptions,
  Context
} from '@opentelemetry/api';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { 
  SimpleSpanProcessor,
  ConsoleSpanExporter,
  BatchSpanProcessor
} from '@opentelemetry/sdk-trace-base';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { registerInstrumentations } from '@opentelemetry/instrumentation';

export interface TracingConfig {
  serviceName: string;
  serviceVersion?: string;
  environment?: string;
  samplingRatio?: number;
  exporters?: {
    console?: boolean;
    jaeger?: {
      endpoint: string;
      username?: string;
      password?: string;
    };
    otlp?: {
      endpoint: string;
      headers?: Record<string, string>;
    };
  };
}

export class DistributedTracing {
  private provider: NodeTracerProvider;
  private tracer: Tracer;
  private activeSpans: Map<string, Span> = new Map();

  constructor(private config: TracingConfig) {
    this.provider = this.createProvider();
    this.tracer = trace.getTracer(config.serviceName, config.serviceVersion);
    this.setupExporters();
  }

  /**
   * Create tracer provider with resource attributes
   */
  private createProvider(): NodeTracerProvider {
    const resource = Resource.default().merge(
      new Resource({
        [SemanticResourceAttributes.SERVICE_NAME]: this.config.serviceName,
        [SemanticResourceAttributes.SERVICE_VERSION]: this.config.serviceVersion || '1.0.0',
        [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: this.config.environment || 'development',
      })
    );

    const provider = new NodeTracerProvider({
      resource,
      sampler: {
        shouldSample: () => ({
          decision: Math.random() < (this.config.samplingRatio || 1) ? 1 : 0,
          attributes: {}
        }),
        toString: () => 'ProbabilitySampler'
      }
    });

    provider.register();
    return provider;
  }

  /**
   * Setup span exporters
   */
  private setupExporters(): void {
    const exporters = this.config.exporters || {};

    // Console exporter for development
    if (exporters.console) {
      this.provider.addSpanProcessor(
        new SimpleSpanProcessor(new ConsoleSpanExporter())
      );
    }

    // Jaeger exporter
    if (exporters.jaeger) {
      const jaegerExporter = new JaegerExporter({
        endpoint: exporters.jaeger.endpoint,
        username: exporters.jaeger.username,
        password: exporters.jaeger.password,
      });
      this.provider.addSpanProcessor(
        new BatchSpanProcessor(jaegerExporter)
      );
    }

    // OTLP exporter
    if (exporters.otlp) {
      const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
      const otlpExporter = new OTLPTraceExporter({
        url: exporters.otlp.endpoint,
        headers: exporters.otlp.headers,
      });
      this.provider.addSpanProcessor(
        new BatchSpanProcessor(otlpExporter)
      );
    }
  }

  /**
   * Start a new span
   */
  startSpan(name: string, options?: SpanOptions): Span {
    const span = this.tracer.startSpan(name, options);
    this.activeSpans.set(name, span);
    return span;
  }

  /**
   * Start span and execute function within its context
   */
  async withSpan<T>(
    name: string,
    fn: (span: Span) => Promise<T>,
    options?: SpanOptions
  ): Promise<T> {
    const span = this.startSpan(name, options);
    
    try {
      const result = await context.with(
        trace.setSpan(context.active(), span),
        async () => fn(span)
      );
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: (error as Error).message
      });
      span.recordException(error as Error);
      throw error;
    } finally {
      span.end();
      this.activeSpans.delete(name);
    }
  }

  /**
   * Get current active span
   */
  getActiveSpan(): Span | undefined {
    return trace.getSpan(context.active());
  }

  /**
   * Add event to current span
   */
  addEvent(name: string, attributes?: Record<string, any>): void {
    const span = this.getActiveSpan();
    if (span) {
      span.addEvent(name, attributes);
    }
  }

  /**
   * Set attributes on current span
   */
  setAttributes(attributes: Record<string, any>): void {
    const span = this.getActiveSpan();
    if (span) {
      span.setAttributes(attributes);
    }
  }

  /**
   * Get trace context for propagation
   */
  getTraceContext(): { traceId: string; spanId: string; traceFlags: number } | null {
    const span = this.getActiveSpan();
    if (span) {
      const spanContext = span.spanContext();
      return {
        traceId: spanContext.traceId,
        spanId: spanContext.spanId,
        traceFlags: spanContext.traceFlags
      };
    }
    return null;
  }

  /**
   * Inject trace context into headers
   */
  injectContext(headers: Record<string, string>): void {
    const { W3CTraceContextPropagator } = require('@opentelemetry/core');
    const propagator = new W3CTraceContextPropagator();
    propagator.inject(context.active(), headers, {
      set: (headers, key, value) => {
        headers[key] = value;
      }
    });
  }

  /**
   * Extract trace context from headers
   */
  extractContext(headers: Record<string, string>): Context {
    const { W3CTraceContextPropagator } = require('@opentelemetry/core');
    const propagator = new W3CTraceContextPropagator();
    return propagator.extract(context.active(), headers, {
      get: (headers, key) => headers[key]
    });
  }

  /**
   * Flush all pending spans
   */
  async flush(): Promise<void> {
    return this.provider.forceFlush();
  }

  /**
   * Shutdown tracing
   */
  async shutdown(): Promise<void> {
    for (const [name, span] of this.activeSpans) {
      span.end();
    }
    this.activeSpans.clear();
    return this.provider.shutdown();
  }
}

/**
 * FORGE-specific span decorators
 */
export function createForgeSpan(
  tracer: Tracer,
  component: string,
  operation: string,
  attributes?: Record<string, any>
): Span {
  return tracer.startSpan(`${component}.${operation}`, {
    kind: SpanKind.INTERNAL,
    attributes: {
      'forge.component': component,
      'forge.operation': operation,
      ...attributes
    }
  });
}

/**
 * T-Code operation tracing
 */
export function traceTCodeOperation(
  tracer: Tracer,
  operation: 'hash' | 'retrieval' | 'indexing',
  fn: () => Promise<any>
): Promise<any> {
  const span = createForgeSpan(tracer, 'tcode', operation);
  const startTime = Date.now();

  return context.with(trace.setSpan(context.active(), span), async () => {
    try {
      const result = await fn();
      const duration = Date.now() - startTime;
      
      span.setAttributes({
        'tcode.duration': duration,
        'tcode.success': true
      });

      // Check SLA
      if (duration > 8) {
        span.addEvent('sla_violation', {
          threshold: 8,
          actual: duration
        });
      }

      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: (error as Error).message
      });
      span.recordException(error as Error);
      throw error;
    } finally {
      span.end();
    }
  });
}

/**
 * Agent task tracing
 */
export function traceAgentTask(
  tracer: Tracer,
  agentType: string,
  taskType: string,
  fn: () => Promise<any>
): Promise<any> {
  const span = createForgeSpan(tracer, 'agent', taskType, {
    'agent.type': agentType,
    'agent.task': taskType
  });

  return context.with(trace.setSpan(context.active(), span), async () => {
    try {
      const result = await fn();
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: (error as Error).message
      });
      span.recordException(error as Error);
      throw error;
    } finally {
      span.end();
    }
  });
}

/**
 * Contract validation tracing
 */
export function traceContractValidation(
  tracer: Tracer,
  contractType: string,
  fn: () => Promise<boolean>
): Promise<boolean> {
  const span = createForgeSpan(tracer, 'usa', 'validation', {
    'usa.contract_type': contractType
  });

  return context.with(trace.setSpan(context.active(), span), async () => {
    try {
      const isValid = await fn();
      span.setAttributes({
        'usa.validation_result': isValid
      });
      span.setStatus({ code: SpanStatusCode.OK });
      return isValid;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: (error as Error).message
      });
      span.recordException(error as Error);
      throw error;
    } finally {
      span.end();
    }
  });
}
