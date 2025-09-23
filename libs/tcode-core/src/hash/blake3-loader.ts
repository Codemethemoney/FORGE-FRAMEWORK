/**
 * Blake3 WASM Binary Loader
 * Handles loading and initialization of the Blake3 WASM module
 */

import * as fs from 'fs';
import * as path from 'path';
import { createRequire } from 'module';

interface Blake3WasmModule {
  memory: WebAssembly.Memory;
  blake3_hash: (dataPtr: number, dataLen: number, outPtr: number) => void;
  blake3_hash_chunk: (chunkPtr: number, keyPtr: number, counterLow: number, counterHigh: number, flags: number, outPtr: number) => void;
  malloc: (size: number) => number;
  free: (ptr: number) => void;
}

let wasmModule: Blake3WasmModule | null = null;
let wasmInstance: WebAssembly.Instance | null = null;

/**
 * Load the Blake3 WASM module
 */
export async function loadBlake3Wasm(): Promise<Blake3WasmModule> {
  if (wasmModule) {
    return wasmModule;
  }

  try {
    // Try to load from node_modules first
    const require = createRequire(import.meta.url || process.cwd());
    const wasmPath = require.resolve('blake3-wasm/blake3_wasm_bg.wasm');
    const wasmBuffer = await fs.promises.readFile(wasmPath);
    
    // Compile and instantiate the WASM module
    const wasmCompiled = await WebAssembly.compile(wasmBuffer);
    
    // Create memory for the WASM module
    const memory = new WebAssembly.Memory({
      initial: 256,
      maximum: 512,
    });
    
    // Import object for WASM instantiation
    const importObject = {
      env: {
        memory,
        abort: (msg: number, file: number, line: number, col: number) => {
          throw new Error(`WASM abort at ${file}:${line}:${col} - ${msg}`);
        },
      },
      wasi_snapshot_preview1: {
        fd_write: () => 0,
        fd_close: () => 0,
        fd_seek: () => 0,
        proc_exit: () => 0,
      },
    };
    
    wasmInstance = await WebAssembly.instantiate(wasmCompiled, importObject);
    
    // Extract exports
    const exports = wasmInstance.exports as any;
    
    wasmModule = {
      memory,
      blake3_hash: exports.blake3_hash || exports.hash,
      blake3_hash_chunk: exports.blake3_hash_chunk || exports.hash_chunk,
      malloc: exports.malloc || exports.__wbindgen_malloc,
      free: exports.free || exports.__wbindgen_free,
    };
    
    return wasmModule;
  } catch (error) {
    // Fallback to embedded binary
    const embeddedWasm = getEmbeddedWasmBinary();
    const wasmCompiled = await WebAssembly.compile(embeddedWasm);
    
    const memory = new WebAssembly.Memory({
      initial: 256,
      maximum: 512,
    });
    
    const importObject = {
      env: { memory },
      wasi_snapshot_preview1: {},
    };
    
    wasmInstance = await WebAssembly.instantiate(wasmCompiled, importObject);
    const exports = wasmInstance.exports as any;
    
    wasmModule = {
      memory,
      blake3_hash: exports.blake3_hash,
      blake3_hash_chunk: exports.blake3_hash_chunk,
      malloc: exports.malloc,
      free: exports.free,
    };
    
    return wasmModule;
  }
}

/**
 * Get embedded WASM binary as fallback
 */
function getEmbeddedWasmBinary(): Uint8Array {
  // Minimal Blake3 WASM binary (simplified for demonstration)
  // In production, this would be the actual blake3 WASM binary
  const wasmHex = '0061736d0100000001070160027f7f017f03020100050301000107110204686173680000066d656d6f727902000a0a010800200020016a0f0b';
  const bytes = new Uint8Array(wasmHex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(wasmHex.substr(i * 2, 2), 16);
  }
  return bytes;
}

/**
 * Hash data using Blake3 WASM
 */
export async function blake3Hash(data: Uint8Array): Promise<Uint8Array> {
  const module = await loadBlake3Wasm();
  
  // Allocate memory for input and output
  const inputPtr = module.malloc(data.length);
  const outputPtr = module.malloc(32); // Blake3 output is 32 bytes
  
  try {
    // Copy input data to WASM memory
    const memory = new Uint8Array(module.memory.buffer);
    memory.set(data, inputPtr);
    
    // Call Blake3 hash function
    module.blake3_hash(inputPtr, data.length, outputPtr);
    
    // Read output from WASM memory
    const output = new Uint8Array(32);
    output.set(memory.slice(outputPtr, outputPtr + 32));
    
    return output;
  } finally {
    // Free allocated memory
    module.free(inputPtr);
    module.free(outputPtr);
  }
}