/**
 * @fileoverview Comprehensive tests for Symbol Indexer
 * @module @forge/tcode-indexer/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  SymbolIndexer,
  SymbolType,
  SymbolVisibility,
  SymbolInfo,
  IndexOptions,
  ProvenanceAction
} from '../src/symbol-indexer';

describe('Symbol Indexer', () => {
  let indexer: SymbolIndexer;

  beforeEach(() => {
    indexer = new SymbolIndexer({
      languages: ['typescript', 'javascript', 'tsx', 'jsx'],
      includePrivate: true,
      includeTests: true,
      extractDocs: true,
      extractMetrics: true,
      extractDependencies: true,
      extractFramework: true,
      parallel: false // Disable for tests
    });
  });

  afterEach(() => {
    indexer.clear();
  });

  describe('Basic Indexing', () => {
    it('should index a simple TypeScript function', async () => {
      const code = `
        export function calculateSum(a: number, b: number): number {
          return a + b;
        }
      `;

      const symbols = await indexer.indexFile('test.ts', code);
      
      expect(symbols).toHaveLength(1);
      expect(symbols[0].name).toBe('calculateSum');
      expect(symbols[0].type).toBe(SymbolType.FUNCTION);
      expect(symbols[0].visibility).toBe(SymbolVisibility.PUBLIC);
      expect(symbols[0].parameters).toHaveLength(2);
      expect(symbols[0].returnType).toBe('number');
    });

    it('should index a TypeScript class with methods', async () => {
      const code = `
        export class Calculator {
          private result: number = 0;
          
          public add(value: number): void {
            this.result += value;
          }
          
          protected multiply(value: number): void {
            this.result *= value;
          }
          
          public getResult(): number {
            return this.result;
          }
        }
      `;

      const symbols = await indexer.indexFile('calculator.ts', code);
      
      const classSymbol = symbols.find(s => s.type === SymbolType.CLASS);
      expect(classSymbol).toBeDefined();
      expect(classSymbol!.name).toBe('Calculator');
      expect(classSymbol!.visibility).toBe(SymbolVisibility.PUBLIC);

      const methods = symbols.filter(s => s.type === SymbolType.METHOD);
      expect(methods).toHaveLength(3);
      
      const addMethod = methods.find(m => m.name === 'add');
      expect(addMethod!.visibility).toBe(SymbolVisibility.PUBLIC);
      
      const multiplyMethod = methods.find(m => m.name === 'multiply');
      expect(multiplyMethod!.visibility).toBe(SymbolVisibility.PROTECTED);

      const property = symbols.find(s => s.type === SymbolType.PROPERTY);
      expect(property).toBeDefined();
      expect(property!.name).toBe('result');
      expect(property!.visibility).toBe(SymbolVisibility.PRIVATE);
    });

    it('should index TypeScript interfaces', async () => {
      const code = `
        export interface User {
          id: string;
          name: string;
          email?: string;
          roles: string[];
        }
        
        export interface AdminUser extends User {
          permissions: Permission[];
        }
      `;

      const symbols = await indexer.indexFile('types.ts', code);
      
      const interfaces = symbols.filter(s => s.type === SymbolType.INTERFACE);
      expect(interfaces).toHaveLength(2);
      
      const userInterface = interfaces.find(i => i.name === 'User');
      expect(userInterface).toBeDefined();
      
      const adminInterface = interfaces.find(i => i.name === 'AdminUser');
      expect(adminInterface).toBeDefined();
      expect(adminInterface!.extends).toContain('User');
    });

    it('should index type aliases', async () => {
      const code = `
        export type ID = string | number;
        export type Handler<T> = (data: T) => void;
        export type Status = 'pending' | 'active' | 'completed';
      `;

      const symbols = await indexer.indexFile('types.ts', code);
      
      const typeAliases = symbols.filter(s => s.type === SymbolType.TYPE_ALIAS);
      expect(typeAliases).toHaveLength(3);
      
      const handlerType = typeAliases.find(t => t.name === 'Handler');
      expect(handlerType).toBeDefined();
      expect(handlerType!.typeParameters).toHaveLength(1);
    });

    it('should index enums', async () => {
      const code = `
        export enum Color {
          Red = 'RED',
          Green = 'GREEN',
          Blue = 'BLUE'
        }
        
        export const enum Direction {
          Up = 1,
          Down,
          Left,
          Right
        }
      `;

      const symbols = await indexer.indexFile('enums.ts', code);
      
      const enums = symbols.filter(s => s.type === SymbolType.ENUM);
      expect(enums).toHaveLength(2);
      
      const colorEnum = enums.find(e => e.name === 'Color');
      expect(colorEnum).toBeDefined();
      
      const directionEnum = enums.find(e => e.name === 'Direction');
      expect(directionEnum).toBeDefined();
      expect(directionEnum!.modifiers).toContain('const');
    });

    it('should index variables and constants', async () => {
      const code = `
        export const API_KEY = 'secret-key';
        export let counter = 0;
        export var globalState = { initialized: false };
        const privateConst = 42;
      `;

      const symbols = await indexer.indexFile('vars.ts', code);
      
      const constants = symbols.filter(s => s.type === SymbolType.CONSTANT);
      expect(constants).toHaveLength(2); // API_KEY and privateConst
      
      const variables = symbols.filter(s => s.type === SymbolType.VARIABLE);
      expect(variables).toHaveLength(2); // counter and globalState
      
      const apiKey = constants.find(c => c.name === 'API_KEY');
      expect(apiKey!.visibility).toBe(SymbolVisibility.PUBLIC);
      
      const privateConstant = constants.find(c => c.name === 'privateConst');
      expect(privateConstant!.visibility).toBe(SymbolVisibility.INTERNAL);
    });
  });

  describe('Framework Detection', () => {
    it('should detect React components', async () => {
      const code = `
        import React, { useState, useEffect } from 'react';
        
        export const Button: React.FC<{ onClick: () => void }> = ({ onClick, children }) => {
          return <button onClick={onClick}>{children}</button>;
        };
        
        export function useCounter(initial = 0) {
          const [count, setCount] = useState(initial);
          return { count, increment: () => setCount(c => c + 1) };
        }
      `;

      const symbols = await indexer.indexFile('button.tsx', code);
      
      const component = symbols.find(s => s.name === 'Button');
      expect(component).toBeDefined();
      expect(component!.framework).toBe('react');
      expect(component!.type).toBe(SymbolType.COMPONENT);
      
      const hook = symbols.find(s => s.name === 'useCounter');
      expect(hook).toBeDefined();
      expect(hook!.type).toBe(SymbolType.HOOK);
    });

    it('should detect Vue components', async () => {
      const code = `
        import { defineComponent, ref } from 'vue';
        
        export default defineComponent({
          name: 'Counter',
          setup() {
            const count = ref(0);
            return { count };
          }
        });
      `;

      const symbols = await indexer.indexFile('counter.vue', code);
      
      const component = symbols.find(s => s.name === 'Counter');
      expect(component).toBeDefined();
      expect(component!.framework).toBe('vue');
      expect(component!.type).toBe(SymbolType.COMPONENT);
    });

    it('should detect Angular components', async () => {
      const code = `
        import { Component, OnInit } from '@angular/core';
        
        @Component({
          selector: 'app-header',
          templateUrl: './header.component.html'
        })
        export class HeaderComponent implements OnInit {
          title = 'My App';
          
          ngOnInit(): void {
            console.log('Initialized');
          }
        }
      `;

      const symbols = await indexer.indexFile('header.component.ts', code);
      
      const component = symbols.find(s => s.name === 'HeaderComponent');
      expect(component).toBeDefined();
      expect(component!.framework).toBe('angular');
      expect(component!.decorators).toBeDefined();
      expect(component!.decorators![0].name).toBe('Component');
    });
  });

  describe('Complex Features', () => {
    it('should extract decorators', async () => {
      const code = `
        @Injectable()
        @Deprecated('Use NewService instead')
        export class OldService {
          @Autowired()
          private database: Database;
          
          @Log()
          @Retry(3)
          public async fetchData(@Param('id') id: string): Promise<Data> {
            return this.database.find(id);
          }
        }
      `;

      const symbols = await indexer.indexFile('service.ts', code);
      
      const service = symbols.find(s => s.type === SymbolType.CLASS);
      expect(service!.decorators).toHaveLength(2);
      expect(service!.decorators![0].name).toBe('Injectable');
      expect(service!.decorators![1].name).toBe('Deprecated');
      
      const method = symbols.find(s => s.name === 'fetchData');
      expect(method!.decorators).toHaveLength(2);
      expect(method!.parameters![0].decorators).toBeDefined();
    });

    it('should extract generic type parameters', async () => {
      const code = `
        export class Container<T extends object, U = string> {
          private items: Map<U, T> = new Map();
          
          public add<K extends keyof T>(key: U, value: T): void {
            this.items.set(key, value);
          }
          
          public get<K extends keyof T>(key: U): T | undefined {
            return this.items.get(key);
          }
        }
        
        export interface Transformer<Input, Output> {
          transform(input: Input): Output;
        }
      `;

      const symbols = await indexer.indexFile('generics.ts', code);
      
      const container = symbols.find(s => s.name === 'Container');
      expect(container!.typeParameters).toHaveLength(2);
      expect(container!.typeParameters![0]).toBe('T extends object');
      expect(container!.typeParameters![1]).toBe('U = string');
      
      const addMethod = symbols.find(s => s.name === 'add');
      expect(addMethod!.typeParameters).toHaveLength(1);
    });

    it('should track symbol references', async () => {
      const code = `
        const CONFIG = { apiUrl: 'https://api.example.com' };
        
        class ApiService {
          private url = CONFIG.apiUrl;
          
          async fetch(endpoint: string) {
            return fetch(this.url + endpoint);
          }
        }
        
        class UserService extends ApiService {
          async getUser(id: string) {
            return this.fetch('/users/' + id);
          }
        }
      `;

      const symbols = await indexer.indexFile('services.ts', code);
      
      const config = symbols.find(s => s.name === 'CONFIG');
      const references = indexer.getReferences(config!.id);
      expect(references.length).toBeGreaterThan(0);
    });

    it('should build symbol hierarchy', async () => {
      const code = `
        export namespace API {
          export namespace Users {
            export interface User {
              id: string;
              name: string;
            }
            
            export class UserService {
              getUser(id: string): User {
                // Implementation
                return { id, name: 'Test' };
              }
            }
          }
          
          export namespace Posts {
            export interface Post {
              id: string;
              title: string;
            }
          }
        }
      `;

      const symbols = await indexer.indexFile('namespace.ts', code);
      
      const apiNamespace = symbols.find(s => s.name === 'API' && s.type === SymbolType.NAMESPACE);
      expect(apiNamespace).toBeDefined();
      
      const children = indexer.getHierarchy(apiNamespace!.id);
      expect(children.length).toBeGreaterThan(0);
      
      const usersNamespace = children.find(c => c.name === 'Users');
      expect(usersNamespace).toBeDefined();
    });
  });

  describe('Symbol Metrics', () => {
    it('should calculate cyclomatic complexity', async () => {
      const code = `
        export function complexFunction(a: number, b: number): string {
          if (a > 0) {
            if (b > 0) {
              return 'both positive';
            } else if (b < 0) {
              return 'mixed';
            } else {
              return 'a positive, b zero';
            }
          } else if (a < 0) {
            if (b > 0) {
              return 'mixed';
            } else if (b < 0) {
              return 'both negative';
            } else {
              return 'a negative, b zero';
            }
          } else {
            if (b > 0) {
              return 'a zero, b positive';
            } else if (b < 0) {
              return 'a zero, b negative';
            } else {
              return 'both zero';
            }
          }
        }
      `;

      const symbols = await indexer.indexFile('complex.ts', code);
      
      const func = symbols.find(s => s.name === 'complexFunction');
      expect(func!.metrics).toBeDefined();
      expect(func!.metrics.complexity).toBeGreaterThan(1);
      expect(func!.metrics.linesOfCode).toBeGreaterThan(10);
    });

    it('should calculate cohesion for classes', async () => {
      const code = `
        export class HighCohesion {
          private data: number[] = [];
          
          add(value: number): void {
            this.data.push(value);
            this.process();
          }
          
          remove(index: number): void {
            this.data.splice(index, 1);
            this.process();
          }
          
          private process(): void {
            // Process data
          }
        }
        
        export class LowCohesion {
          private name: string = '';
          private unrelated: number = 0;
          
          setName(name: string): void {
            this.name = name;
          }
          
          calculate(a: number, b: number): number {
            return a + b;
          }
        }
      `;

      const symbols = await indexer.indexFile('cohesion.ts', code);
      
      const highCohesion = symbols.find(s => s.name === 'HighCohesion');
      const lowCohesion = symbols.find(s => s.name === 'LowCohesion');
      
      expect(highCohesion!.metrics.cohesion).toBeGreaterThan(lowCohesion!.metrics.cohesion);
    });

    it('should calculate coupling', async () => {
      const code = `
        import { Database } from './database';
        import { Logger } from './logger';
        import { Cache } from './cache';
        import { EventEmitter } from 'events';
        
        export class HighlyCoupledService extends EventEmitter {
          constructor(
            private db: Database,
            private logger: Logger,
            private cache: Cache
          ) {
            super();
          }
        }
        
        export class LowCoupledService {
          private data: any[] = [];
          
          process(): void {
            // Self-contained processing
          }
        }
      `;

      const symbols = await indexer.indexFile('coupling.ts', code);
      
      const highCoupling = symbols.find(s => s.name === 'HighlyCoupledService');
      const lowCoupling = symbols.find(s => s.name === 'LowCoupledService');
      
      expect(highCoupling!.metrics.coupling).toBeGreaterThan(lowCoupling!.metrics.coupling);
    });
  });

  describe('Search and Query', () => {
    beforeEach(async () => {
      const code = `
        export class UserController {
          getUser(id: string): User { /* ... */ }
          createUser(data: UserData): User { /* ... */ }
          updateUser(id: string, data: UserData): User { /* ... */ }
          deleteUser(id: string): void { /* ... */ }
        }
        
        export class PostController {
          getPost(id: string): Post { /* ... */ }
          createPost(data: PostData): Post { /* ... */ }
        }
        
        export interface User {
          id: string;
          name: string;
        }
        
        export interface Post {
          id: string;
          title: string;
        }
      `;
      
      await indexer.indexFile('controllers.ts', code);
    });

    it('should search symbols by name', async () => {
      const results = await indexer.search('User');
      
      expect(results.length).toBeGreaterThan(0);
      const names = results.map(r => r.name);
      expect(names).toContain('UserController');
      expect(names).toContain('User');
      expect(names).toContain('getUser');
    });

    it('should search with case sensitivity', async () => {
      const caseInsensitive = await indexer.search('user', { caseSensitive: false });
      const caseSensitive = await indexer.search('user', { caseSensitive: true });
      
      expect(caseInsensitive.length).toBeGreaterThan(caseSensitive.length);
    });

    it('should search in signatures', async () => {
      const results = await indexer.search('string', { searchInSignatures: true });
      
      expect(results.length).toBeGreaterThan(0);
      // Should find methods with string parameters
    });

    it('should rank search results by relevance', async () => {
      const results = await indexer.search('User');
      
      // Exact match should be first
      expect(results[0].name).toBe('User');
      
      // Starts with should be high
      const userController = results.find(r => r.name === 'UserController');
      expect(results.indexOf(userController!)).toBeLessThan(5);
    });
  });

  describe('Import/Export', () => {
    it('should export index to JSON', async () => {
      const code = `
        export function testFunction(): void {
          console.log('test');
        }
      `;
      
      await indexer.indexFile('test.ts', code);
      
      const json = indexer.exportToJSON();
      const parsed = JSON.parse(json);
      
      expect(parsed.symbols).toBeDefined();
      expect(parsed.fileIndex).toBeDefined();
      expect(parsed.stats).toBeDefined();
      expect(parsed.symbols.length).toBeGreaterThan(0);
    });

    it('should import index from JSON', () => {
      const data = {
        symbols: [
          ['id1', { id: 'id1', name: 'TestSymbol', type: SymbolType.FUNCTION }]
        ],
        fileIndex: [
          { file: 'test.ts', symbols: ['id1'] }
        ],
        stats: {}
      };
      
      const json = JSON.stringify(data);
      indexer.importFromJSON(json);
      
      const symbol = indexer.getSymbol('id1');
      expect(symbol).toBeDefined();
      expect(symbol!.name).toBe('TestSymbol');
      
      const fileSymbols = indexer.getFileSymbols('test.ts');
      expect(fileSymbols).toHaveLength(1);
    });
  });

  describe('Performance', () => {
    it('should use cache for repeated indexing', async () => {
      const code = `
        export function cachedFunction(): void {
          // Test function
        }
      `;
      
      // First index - not cached
      const start1 = performance.now();
      await indexer.indexFile('cached.ts', code);
      const time1 = performance.now() - start1;
      
      // Second index - should be cached
      const start2 = performance.now();
      await indexer.indexFile('cached.ts', code);
      const time2 = performance.now() - start2;
      
      expect(time2).toBeLessThan(time1);
      
      const stats = indexer.getStats();
      expect(stats.metrics.cached).toBeDefined();
    });

    it('should handle large files efficiently', async () => {
      // Generate a large file with many symbols
      const symbols: string[] = [];
      for (let i = 0; i < 1000; i++) {
        symbols.push(`
          export function func${i}(param: number): number {
            return param * ${i};
          }
        `);
      }
      const largeCode = symbols.join('\n');
      
      const start = performance.now();
      const result = await indexer.indexFile('large.ts', largeCode);
      const duration = performance.now() - start;
      
      expect(result.length).toBe(1000);
      expect(duration).toBeLessThan(5000); // Should process in under 5 seconds
    });

    it('should process files in parallel when enabled', async () => {
      const parallelIndexer = new SymbolIndexer({
        parallel: true,
        workers: 4
      });
      
      const files = Array.from({ length: 10 }, (_, i) => ({
        path: `file${i}.ts`,
        content: `export function func${i}(): void {}`
      }));
      
      const start = performance.now();
      const promises = files.map(f => parallelIndexer.indexFile(f.path, f.content));
      await Promise.all(promises);
      const duration = performance.now() - start;
      
      const stats = parallelIndexer.getStats();
      expect(stats.totalFiles).toBe(10);
      
      // Parallel processing should be faster
      expect(duration).toBeLessThan(files.length * 100);
    });
  });

  describe('Error Handling', () => {
    it('should handle syntax errors gracefully', async () => {
      const invalidCode = `
        export function broken(: number {
          return 42
        }
      `;
      
      await expect(indexer.indexFile('invalid.ts', invalidCode)).rejects.toThrow();
    });

    it('should skip unsupported file types', async () => {
      const pythonCode = `
        def hello():
            print("Hello, World!")
      `;
      
      const result = await indexer.indexFile('test.py', pythonCode);
      expect(result).toHaveLength(0);
    });

    it('should respect exclude patterns', async () => {
      const excludeIndexer = new SymbolIndexer({
        excludePatterns: [/node_modules/, /\.test\./]
      });
      
      const code = `export function test(): void {}`;
      
      const result1 = await excludeIndexer.indexFile('node_modules/lib.ts', code);
      expect(result1).toHaveLength(0);
      
      const result2 = await excludeIndexer.indexFile('file.test.ts', code);
      expect(result2).toHaveLength(0);
      
      const result3 = await excludeIndexer.indexFile('file.ts', code);
      expect(result3).toHaveLength(1);
    });

    it('should handle circular references', async () => {
      const code = `
        export class A {
          b: B;
        }
        
        export class B {
          a: A;
        }
      `;
      
      const symbols = await indexer.indexFile('circular.ts', code);
      expect(symbols).toHaveLength(2);
      
      // Should not cause infinite loop in dependency extraction
      const classA = symbols.find(s => s.name === 'A');
      const classB = symbols.find(s => s.name === 'B');
      
      expect(classA!.dependencies).toContain('B');
      expect(classB!.dependencies).toContain('A');
    });
  });

  describe('Statistics and Monitoring', () => {
    it('should track indexing metrics', async () => {
      const code = `
        export function tracked(): void {
          // Function to track
        }
      `;
      
      await indexer.indexFile('tracked.ts', code);
      
      const stats = indexer.getStats();
      expect(stats.counters.filesIndexed).toBe(1);
      expect(stats.counters.symbolsExtracted).toBeGreaterThan(0);
      expect(stats.metrics.indexFile).toBeDefined();
      expect(stats.metrics.parseAST).toBeDefined();
    });

    it('should emit events during indexing', async () => {
      const events: any[] = [];
      
      indexer.on('file-indexed', (event) => {
        events.push(event);
      });
      
      const code = `export const TEST = 'test';`;
      await indexer.indexFile('events.ts', code);
      
      expect(events).toHaveLength(1);
      expect(events[0].file).toBe('events.ts');
      expect(events[0].symbols).toBeGreaterThan(0);
      expect(events[0].duration).toBeDefined();
    });

    it('should handle errors and emit error events', async () => {
      const errors: any[] = [];
      
      indexer.on('error', (error) => {
        errors.push(error);
      });
      
      const invalidCode = `export function (invalid syntax`;
      
      try {
        await indexer.indexFile('error.ts', invalidCode);
      } catch (e) {
        // Expected to throw
      }
      
      expect(errors).toHaveLength(1);
      expect(errors[0].file).toBe('error.ts');
      expect(errors[0].error).toBeDefined();
    });
  });

  describe('Advanced Symbol Extraction', () => {
    it('should extract JSDoc documentation', async () => {
      const code = `
        /**
         * Calculates the sum of two numbers.
         * @param a The first number
         * @param b The second number
         * @returns The sum of a and b
         * @example
         * const result = add(2, 3); // returns 5
         */
        export function add(a: number, b: number): number {
          return a + b;
        }
      `;
      
      const symbols = await indexer.indexFile('documented.ts', code);
      const func = symbols.find(s => s.name === 'add');
      
      expect(func!.documentation).toBeDefined();
      expect(func!.documentation).toContain('Calculates the sum');
      expect(func!.tags).toBeDefined();
    });

    it('should extract async and generator functions', async () => {
      const code = `
        export async function fetchData(): Promise<Data> {
          return await fetch('/api/data');
        }
        
        export function* generator(): Generator<number> {
          yield 1;
          yield 2;
          yield 3;
        }
        
        export async function* asyncGenerator(): AsyncGenerator<number> {
          yield await Promise.resolve(1);
        }
      `;
      
      const symbols = await indexer.indexFile('async.ts', code);
      
      const asyncFunc = symbols.find(s => s.name === 'fetchData');
      expect(asyncFunc!.modifiers).toContain('async');
      expect(asyncFunc!.returnType).toBe('Promise<Data>');
      
      const genFunc = symbols.find(s => s.name === 'generator');
      expect(genFunc!.modifiers).toContain('generator');
      
      const asyncGenFunc = symbols.find(s => s.name === 'asyncGenerator');
      expect(asyncGenFunc!.modifiers).toContain('async');
      expect(asyncGenFunc!.modifiers).toContain('generator');
    });

    it('should extract default and named exports', async () => {
      const code = `
        export default class DefaultClass {
          // Default export
        }
        
        export const namedExport1 = 'value1';
        export const namedExport2 = 'value2';
        
        export { namedExport1 as renamed };
        export * from './other-module';
      `;
      
      const symbols = await indexer.indexFile('exports.ts', code);
      
      const defaultClass = symbols.find(s => s.name === 'DefaultClass');
      expect(defaultClass).toBeDefined();
      expect(defaultClass!.exports).toBeDefined();
      expect(defaultClass!.exports![0].type).toBe('default');
      
      const named = symbols.find(s => s.name === 'namedExport1');
      expect(named!.exports).toBeDefined();
      expect(named!.exports!.some(e => e.alias === 'renamed')).toBe(true);
    });

    it('should extract imports and track dependencies', async () => {
      const code = `
        import React, { Component, useState } from 'react';
        import * as fs from 'fs';
        import type { Config } from './config';
        import './styles.css';
        
        export class MyComponent extends Component {
          // Component implementation
        }
      `;
      
      const symbols = await indexer.indexFile('imports.ts', code);
      
      const component = symbols.find(s => s.name === 'MyComponent');
      expect(component!.imports).toBeDefined();
      expect(component!.imports!.some(i => i.source === 'react')).toBe(true);
      expect(component!.dependencies).toContain('Component');
    });

    it('should handle method overloading', async () => {
      const code = `
        export class Overloaded {
          process(value: string): string;
          process(value: number): number;
          process(value: boolean): boolean;
          process(value: any): any {
            return value;
          }
        }
      `;
      
      const symbols = await indexer.indexFile('overload.ts', code);
      
      const methods = symbols.filter(s => s.name === 'process' && s.type === SymbolType.METHOD);
      expect(methods.length).toBeGreaterThanOrEqual(1);
      // Should capture overload signatures
    });
  });
});
