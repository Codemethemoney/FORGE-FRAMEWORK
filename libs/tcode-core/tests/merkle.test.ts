/**
 * @fileoverview Comprehensive tests for Merkle Tree implementation
 * @module @forge/tcode-core/tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createHash } from 'crypto';

/**
 * Merkle Tree implementation for content verification
 */
export class MerkleTree {
  private leaves: Buffer[];
  private layers: Buffer[][];
  private chunkSize: number;

  constructor(data: Buffer | Buffer[], chunkSize = 64 * 1024) {
    this.chunkSize = chunkSize;
    this.leaves = Array.isArray(data) ? data : this.chunkData(data);
    this.layers = this.buildTree();
  }

  /**
   * Chunk data into smaller pieces
   */
  private chunkData(data: Buffer): Buffer[] {
    const chunks: Buffer[] = [];
    for (let i = 0; i < data.length; i += this.chunkSize) {
      chunks.push(data.slice(i, i + this.chunkSize));
    }
    return chunks;
  }

  /**
   * Build the Merkle tree layers
   */
  private buildTree(): Buffer[][] {
    if (this.leaves.length === 0) {
      return [];
    }

    const layers: Buffer[][] = [this.leaves.map(leaf => this.hash(leaf))];
    
    while (layers[layers.length - 1].length > 1) {
      const currentLayer = layers[layers.length - 1];
      const nextLayer: Buffer[] = [];
      
      for (let i = 0; i < currentLayer.length; i += 2) {
        const left = currentLayer[i];
        const right = currentLayer[i + 1] || left; // Duplicate last node if odd
        nextLayer.push(this.hashPair(left, right));
      }
      
      layers.push(nextLayer);
    }
    
    return layers;
  }

  /**
   * Hash a single piece of data
   */
  private hash(data: Buffer): Buffer {
    return createHash('sha256').update(data).digest();
  }

  /**
   * Hash a pair of nodes
   */
  private hashPair(left: Buffer, right: Buffer): Buffer {
    return createHash('sha256')
      .update(Buffer.concat([left, right]))
      .digest();
  }

  /**
   * Get the root hash
   */
  getRoot(): Buffer | null {
    if (this.layers.length === 0) return null;
    return this.layers[this.layers.length - 1][0];
  }

  /**
   * Generate a proof for a specific leaf
   */
  generateProof(leafIndex: number): MerkleProof {
    if (leafIndex < 0 || leafIndex >= this.leaves.length) {
      throw new Error('Invalid leaf index');
    }

    const proof: Buffer[] = [];
    const path: boolean[] = [];
    
    for (let layer = 0; layer < this.layers.length - 1; layer++) {
      const isRightNode = leafIndex % 2 === 1;
      path.push(isRightNode);
      
      const pairIndex = isRightNode ? leafIndex - 1 : leafIndex + 1;
      
      if (pairIndex < this.layers[layer].length) {
        proof.push(this.layers[layer][pairIndex]);
      } else {
        proof.push(this.layers[layer][leafIndex]);
      }
      
      leafIndex = Math.floor(leafIndex / 2);
    }
    
    return {
      proof,
      path,
      leaf: this.leaves[leafIndex],
      root: this.getRoot()!
    };
  }

  /**
   * Verify a Merkle proof
   */
  static verifyProof(proof: MerkleProof): boolean {
    let computedHash = createHash('sha256').update(proof.leaf).digest();
    
    for (let i = 0; i < proof.proof.length; i++) {
      const proofElement = proof.proof[i];
      const isRightNode = proof.path[i];
      
      if (isRightNode) {
        computedHash = createHash('sha256')
          .update(Buffer.concat([proofElement, computedHash]))
          .digest();
      } else {
        computedHash = createHash('sha256')
          .update(Buffer.concat([computedHash, proofElement]))
          .digest();
      }
    }
    
    return computedHash.equals(proof.root);
  }

  /**
   * Get tree statistics
   */
  getStats(): TreeStats {
    return {
      leafCount: this.leaves.length,
      treeDepth: this.layers.length,
      rootHash: this.getRoot()?.toString('hex') || null,
      totalNodes: this.layers.reduce((sum, layer) => sum + layer.length, 0),
      chunkSize: this.chunkSize
    };
  }

  /**
   * Verify data integrity
   */
  verifyData(data: Buffer): boolean {
    const newTree = new MerkleTree(data, this.chunkSize);
    const newRoot = newTree.getRoot();
    const currentRoot = this.getRoot();
    
    if (!newRoot || !currentRoot) return false;
    return newRoot.equals(currentRoot);
  }

  /**
   * Update a specific chunk and recalculate tree
   */
  updateChunk(index: number, newData: Buffer): void {
    if (index < 0 || index >= this.leaves.length) {
      throw new Error('Invalid chunk index');
    }
    
    this.leaves[index] = newData;
    this.layers = this.buildTree();
  }

  /**
   * Get all leaves
   */
  getLeaves(): Buffer[] {
    return [...this.leaves];
  }

  /**
   * Get a specific layer
   */
  getLayer(level: number): Buffer[] | null {
    if (level < 0 || level >= this.layers.length) return null;
    return [...this.layers[level]];
  }

  /**
   * Export tree as JSON
   */
  toJSON(): object {
    return {
      leaves: this.leaves.map(l => l.toString('hex')),
      layers: this.layers.map(layer => 
        layer.map(node => node.toString('hex'))
      ),
      root: this.getRoot()?.toString('hex'),
      chunkSize: this.chunkSize
    };
  }

  /**
   * Import tree from JSON
   */
  static fromJSON(json: any): MerkleTree {
    const leaves = json.leaves.map((l: string) => Buffer.from(l, 'hex'));
    const tree = new MerkleTree(leaves, json.chunkSize);
    return tree;
  }
}

/**
 * Merkle proof structure
 */
interface MerkleProof {
  proof: Buffer[];
  path: boolean[];
  leaf: Buffer;
  root: Buffer;
}

/**
 * Tree statistics
 */
interface TreeStats {
  leafCount: number;
  treeDepth: number;
  rootHash: string | null;
  totalNodes: number;
  chunkSize: number;
}

describe('Merkle Tree Implementation', () => {
  let testData: Buffer;
  let tree: MerkleTree;

  beforeEach(() => {
    testData = Buffer.from('The quick brown fox jumps over the lazy dog'.repeat(1000));
    tree = new MerkleTree(testData);
  });

  describe('Tree Construction', () => {
    it('should build a tree from data', () => {
      expect(tree).toBeDefined();
      const root = tree.getRoot();
      expect(root).toBeInstanceOf(Buffer);
      expect(root!.length).toBe(32); // SHA-256 hash
    });

    it('should chunk large data correctly', () => {
      const largeData = Buffer.alloc(1024 * 1024, 'x'); // 1MB
      const largeTree = new MerkleTree(largeData, 64 * 1024);
      
      const stats = largeTree.getStats();
      expect(stats.leafCount).toBe(16); // 1MB / 64KB = 16 chunks
    });

    it('should handle empty data', () => {
      const emptyTree = new MerkleTree(Buffer.alloc(0));
      expect(emptyTree.getRoot()).toBeNull();
    });

    it('should handle single chunk', () => {
      const smallData = Buffer.from('small');
      const smallTree = new MerkleTree(smallData);
      
      const stats = smallTree.getStats();
      expect(stats.leafCount).toBe(1);
      expect(stats.treeDepth).toBe(1);
    });

    it('should handle odd number of chunks', () => {
      const chunks = [
        Buffer.from('chunk1'),
        Buffer.from('chunk2'),
        Buffer.from('chunk3')
      ];
      const oddTree = new MerkleTree(chunks);
      
      expect(oddTree.getRoot()).toBeDefined();
      const stats = oddTree.getStats();
      expect(stats.leafCount).toBe(3);
    });
  });

  describe('Proof Generation', () => {
    it('should generate valid proofs for all leaves', () => {
      const stats = tree.getStats();
      
      for (let i = 0; i < stats.leafCount; i++) {
        const proof = tree.generateProof(i);
        expect(proof).toBeDefined();
        expect(proof.proof.length).toBe(stats.treeDepth - 1);
        expect(proof.path.length).toBe(stats.treeDepth - 1);
      }
    });

    it('should throw error for invalid leaf index', () => {
      expect(() => tree.generateProof(-1)).toThrow('Invalid leaf index');
      expect(() => tree.generateProof(1000000)).toThrow('Invalid leaf index');
    });

    it('should generate consistent proofs', () => {
      const proof1 = tree.generateProof(0);
      const proof2 = tree.generateProof(0);
      
      expect(proof1.root.equals(proof2.root)).toBe(true);
      expect(proof1.proof.length).toBe(proof2.proof.length);
    });
  });

  describe('Proof Verification', () => {
    it('should verify valid proofs', () => {
      const stats = tree.getStats();
      
      for (let i = 0; i < stats.leafCount; i++) {
        const proof = tree.generateProof(i);
        const isValid = MerkleTree.verifyProof(proof);
        expect(isValid).toBe(true);
      }
    });

    it('should reject tampered proofs', () => {
      const proof = tree.generateProof(0);
      
      // Tamper with the leaf
      const tamperedProof = {
        ...proof,
        leaf: Buffer.from('tampered data')
      };
      
      expect(MerkleTree.verifyProof(tamperedProof)).toBe(false);
    });

    it('should reject proofs with wrong path', () => {
      const proof = tree.generateProof(0);
      
      // Flip the path
      const wrongPath = {
        ...proof,
        path: proof.path.map(p => !p)
      };
      
      expect(MerkleTree.verifyProof(wrongPath)).toBe(false);
    });

    it('should reject proofs with modified siblings', () => {
      const proof = tree.generateProof(0);
      
      // Modify a sibling node
      const tamperedProof = {
        ...proof,
        proof: proof.proof.map((p, i) => 
          i === 0 ? Buffer.from('tampered') : p
        )
      };
      
      expect(MerkleTree.verifyProof(tamperedProof)).toBe(false);
    });
  });

  describe('Data Integrity', () => {
    it('should verify identical data', () => {
      const isValid = tree.verifyData(testData);
      expect(isValid).toBe(true);
    });

    it('should detect modified data', () => {
      const modifiedData = Buffer.from(testData);
      modifiedData[0] = 0xFF; // Modify one byte
      
      const isValid = tree.verifyData(modifiedData);
      expect(isValid).toBe(false);
    });

    it('should detect truncated data', () => {
      const truncated = testData.slice(0, testData.length - 100);
      const isValid = tree.verifyData(truncated);
      expect(isValid).toBe(false);
    });

    it('should detect appended data', () => {
      const appended = Buffer.concat([testData, Buffer.from('extra')]);
      const isValid = tree.verifyData(appended);
      expect(isValid).toBe(false);
    });
  });

  describe('Chunk Updates', () => {
    it('should update chunks and recalculate tree', () => {
      const originalRoot = tree.getRoot()!.toString('hex');
      
      tree.updateChunk(0, Buffer.from('updated chunk'));
      
      const newRoot = tree.getRoot()!.toString('hex');
      expect(newRoot).not.toBe(originalRoot);
    });

    it('should maintain tree structure after update', () => {
      const originalStats = tree.getStats();
      
      tree.updateChunk(0, Buffer.from('new data'));
      
      const newStats = tree.getStats();
      expect(newStats.leafCount).toBe(originalStats.leafCount);
      expect(newStats.treeDepth).toBe(originalStats.treeDepth);
    });

    it('should throw error for invalid chunk index', () => {
      expect(() => tree.updateChunk(-1, Buffer.from('data'))).toThrow();
      expect(() => tree.updateChunk(1000, Buffer.from('data'))).toThrow();
    });
  });

  describe('Tree Navigation', () => {
    it('should retrieve all leaves', () => {
      const leaves = tree.getLeaves();
      const stats = tree.getStats();
      
      expect(leaves).toHaveLength(stats.leafCount);
      leaves.forEach(leaf => {
        expect(leaf).toBeInstanceOf(Buffer);
      });
    });

    it('should retrieve specific layers', () => {
      const stats = tree.getStats();
      
      for (let i = 0; i < stats.treeDepth; i++) {
        const layer = tree.getLayer(i);
        expect(layer).toBeDefined();
        expect(Array.isArray(layer)).toBe(true);
      }
    });

    it('should return null for invalid layer', () => {
      expect(tree.getLayer(-1)).toBeNull();
      expect(tree.getLayer(1000)).toBeNull();
    });

    it('should have decreasing layer sizes', () => {
      const stats = tree.getStats();
      
      for (let i = 0; i < stats.treeDepth - 1; i++) {
        const currentLayer = tree.getLayer(i)!;
        const nextLayer = tree.getLayer(i + 1)!;
        expect(nextLayer.length).toBeLessThanOrEqual(Math.ceil(currentLayer.length / 2));
      }
    });
  });

  describe('Serialization', () => {
    it('should export tree to JSON', () => {
      const json = tree.toJSON();
      
      expect(json).toBeDefined();
      expect(json).toHaveProperty('leaves');
      expect(json).toHaveProperty('layers');
      expect(json).toHaveProperty('root');
      expect(json).toHaveProperty('chunkSize');
    });

    it('should import tree from JSON', () => {
      const json = tree.toJSON();
      const imported = MerkleTree.fromJSON(json);
      
      const originalRoot = tree.getRoot()!.toString('hex');
      const importedRoot = imported.getRoot()!.toString('hex');
      
      expect(importedRoot).toBe(originalRoot);
    });

    it('should maintain proof validity after import/export', () => {
      const proof = tree.generateProof(0);
      
      const json = tree.toJSON();
      const imported = MerkleTree.fromJSON(json);
      
      const importedProof = imported.generateProof(0);
      expect(MerkleTree.verifyProof(importedProof)).toBe(true);
    });
  });

  describe('Performance', () => {
    it('should handle large files efficiently', () => {
      const largeData = Buffer.alloc(10 * 1024 * 1024); // 10MB
      crypto.getRandomValues(largeData);
      
      const start = performance.now();
      const largeTree = new MerkleTree(largeData, 64 * 1024);
      const constructTime = performance.now() - start;
      
      expect(constructTime).toBeLessThan(1000); // Should build in under 1 second
      
      const proofStart = performance.now();
      const proof = largeTree.generateProof(0);
      const proofTime = performance.now() - proofStart;
      
      expect(proofTime).toBeLessThan(10); // Proof generation should be fast
      
      const verifyStart = performance.now();
      const isValid = MerkleTree.verifyProof(proof);
      const verifyTime = performance.now() - verifyStart;
      
      expect(isValid).toBe(true);
      expect(verifyTime).toBeLessThan(10); // Verification should be fast
    });

    it('should efficiently verify multiple proofs', () => {
      const proofs = [];
      for (let i = 0; i < tree.getStats().leafCount; i++) {
        proofs.push(tree.generateProof(i));
      }
      
      const start = performance.now();
      const results = proofs.map(p => MerkleTree.verifyProof(p));
      const duration = performance.now() - start;
      
      expect(results.every(r => r === true)).toBe(true);
      expect(duration).toBeLessThan(100); // All proofs verified in under 100ms
    });
  });

  describe('Edge Cases', () => {
    it('should handle single byte data', () => {
      const singleByte = Buffer.from([0x42]);
      const singleTree = new MerkleTree(singleByte);
      
      expect(singleTree.getRoot()).toBeDefined();
      const proof = singleTree.generateProof(0);
      expect(MerkleTree.verifyProof(proof)).toBe(true);
    });

    it('should handle maximum chunk size', () => {
      const maxChunk = Buffer.alloc(1024 * 1024); // 1MB chunk
      const maxTree = new MerkleTree(maxChunk, 1024 * 1024);
      
      expect(maxTree.getStats().leafCount).toBe(1);
    });

    it('should handle power-of-two chunks', () => {
      const chunks = Array.from({ length: 16 }, (_, i) => 
        Buffer.from(`chunk${i}`)
      );
      
      const powerTree = new MerkleTree(chunks);
      const stats = powerTree.getStats();
      
      expect(stats.treeDepth).toBe(5); // log2(16) + 1
    });

    it('should handle identical chunks', () => {
      const identical = Array.from({ length: 10 }, () => 
        Buffer.from('same data')
      );
      
      const identicalTree = new MerkleTree(identical);
      expect(identicalTree.getRoot()).toBeDefined();
      
      // All proofs should still be valid
      for (let i = 0; i < identical.length; i++) {
        const proof = identicalTree.generateProof(i);
        expect(MerkleTree.verifyProof(proof)).toBe(true);
      }
    });
  });

  describe('Security Properties', () => {
    it('should have collision resistance', () => {
      const data1 = Buffer.from('data1');
      const data2 = Buffer.from('data2');
      
      const tree1 = new MerkleTree(data1);
      const tree2 = new MerkleTree(data2);
      
      const root1 = tree1.getRoot()!.toString('hex');
      const root2 = tree2.getRoot()!.toString('hex');
      
      expect(root1).not.toBe(root2);
    });

    it('should have second preimage resistance', () => {
      // Cannot find another input that produces same root
      const originalRoot = tree.getRoot()!;
      
      // Try many random modifications
      for (let i = 0; i < 100; i++) {
        const modified = Buffer.from(testData);
        modified[Math.floor(Math.random() * modified.length)] = Math.floor(Math.random() * 256);
        
        const modifiedTree = new MerkleTree(modified);
        const modifiedRoot = modifiedTree.getRoot();
        
        if (modifiedRoot) {
          expect(modifiedRoot.equals(originalRoot)).toBe(false);
        }
      }
    });

    it('should detect reordered chunks', () => {
      const chunks = [
        Buffer.from('chunk1'),
        Buffer.from('chunk2'),
        Buffer.from('chunk3')
      ];
      
      const tree1 = new MerkleTree(chunks);
      const tree2 = new MerkleTree([chunks[2], chunks[0], chunks[1]]);
      
      const root1 = tree1.getRoot()!.toString('hex');
      const root2 = tree2.getRoot()!.toString('hex');
      
      expect(root1).not.toBe(root2);
    });
  });
});
