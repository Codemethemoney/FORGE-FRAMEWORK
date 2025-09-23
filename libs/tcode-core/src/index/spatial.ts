/**
 * @module @forge/tcode-core/index/spatial
 * @description Spatial index for fast content retrieval
 */

import { TCodeHash } from '../types';

interface SpatialNode {
  hash: string;
  uri: string;
  children: Map<string, SpatialNode>;
}

export class SpatialIndex {
  private root: SpatialNode;
  private index: Map<string, string[]>; // hash -> URIs

  constructor() {
    this.root = { hash: '', uri: '', children: new Map() };
    this.index = new Map();
  }

  async add(uri: string, hash: string): Promise<void> {
    // Add to hash index
    const uris = this.index.get(hash) || [];
    if (!uris.includes(uri)) {
      uris.push(uri);
      this.index.set(hash, uris);
    }

    // Add to spatial tree
    let node = this.root;
    for (const char of hash) {
      if (!node.children.has(char)) {
        node.children.set(char, {
          hash: '',
          uri: '',
          children: new Map(),
        });
      }
      node = node.children.get(char)!;
    }
    node.hash = hash;
    node.uri = uri;
  }

  async search(hash: string): Promise<string[]> {
    return this.index.get(hash) || [];
  }

  async range(startHash: string, endHash: string): Promise<string[]> {
    const results: string[] = [];
    
    for (const [hash, uris] of this.index) {
      if (hash >= startHash && hash <= endHash) {
        results.push(...uris);
      }
    }
    
    return results;
  }

  async remove(uri: string, hash: string): Promise<boolean> {
    const uris = this.index.get(hash);
    if (!uris) return false;

    const index = uris.indexOf(uri);
    if (index === -1) return false;

    uris.splice(index, 1);
    if (uris.length === 0) {
      this.index.delete(hash);
    }

    return true;
  }

  async nearest(hash: string, k: number = 10): Promise<Array<{ uri: string; distance: number }>> {
    const results: Array<{ uri: string; hash: string; distance: number }> = [];

    for (const [h, uris] of this.index) {
      const distance = this.hammingDistance(hash, h);
      for (const uri of uris) {
        results.push({ uri, hash: h, distance });
      }
    }

    results.sort((a, b) => a.distance - b.distance);
    return results.slice(0, k).map(r => ({ uri: r.uri, distance: r.distance }));
  }

  private hammingDistance(a: string, b: string): number {
    let distance = 0;
    const maxLen = Math.max(a.length, b.length);
    
    for (let i = 0; i < maxLen; i++) {
      if (a[i] !== b[i]) distance++;
    }
    
    return distance;
  }

  getSize(): number {
    return this.index.size;
  }
}