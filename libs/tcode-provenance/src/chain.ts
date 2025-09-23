/**
 * @fileoverview Chain of custody tracking system
 * @module @forge/tcode-provenance/chain
 */

import { randomBytes } from 'crypto';
import { EventEmitter } from 'events';
import {
  ChainOfCustody,
  ChainOfCustodySchema,
  CustodyLink,
  CustodyLinkSchema,
  CryptoSignature,
  VerificationResult
} from './types';
import { Ed25519SigningService } from './crypto';

/**
 * Chain of custody manager for tracking content ownership
 */
export class ChainOfCustodyManager extends EventEmitter {
  private chains: Map<string, ChainOfCustody> = new Map();
  private chainsByContent: Map<string, string> = new Map();
  private signingService: Ed25519SigningService;

  constructor(signingService: Ed25519SigningService) {
    super();
    this.signingService = signingService;
  }

  /**
   * Create a new chain of custody
   */
  async createChain(
    contentHash: string,
    initialCustodian: string,
    metadata?: Record<string, any>
  ): Promise<ChainOfCustody> {
    // Check if chain already exists for this content
    if (this.chainsByContent.has(contentHash)) {
      throw new Error(`Chain of custody already exists for content ${contentHash}`);
    }

    const id = this.generateId();
    const timestamp = Date.now();

    // Sign the initial custody
    const linkData = this.encodeLinkData({
      from: 'GENESIS',
      to: initialCustodian,
      timestamp
    });
    const signature = await this.signingService.sign(linkData);

    const firstLink: CustodyLink = {
      from: 'GENESIS',
      to: initialCustodian,
      timestamp,
      signature,
      metadata
    };

    const chain: ChainOfCustody = {
      id,
      contentHash,
      chain: [firstLink],
      currentCustodian: initialCustodian,
      isSealed: false
    };

    // Validate and store
    const validated = ChainOfCustodySchema.parse(chain);
    this.chains.set(id, validated);
    this.chainsByContent.set(contentHash, id);

    this.emit('chain-created', validated);
    return validated;
  }

  /**
   * Transfer custody to a new custodian
   */
  async transferCustody(
    chainId: string,
    newCustodian: string,
    metadata?: Record<string, any>
  ): Promise<CustodyLink> {
    const chain = this.chains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    if (chain.isSealed) {
      throw new Error(`Chain ${chainId} is sealed and cannot be modified`);
    }

    const timestamp = Date.now();
    const fromCustodian = chain.currentCustodian;

    // Sign the transfer
    const linkData = this.encodeLinkData({
      from: fromCustodian,
      to: newCustodian,
      timestamp
    });
    const signature = await this.signingService.sign(linkData);

    const newLink: CustodyLink = {
      from: fromCustodian,
      to: newCustodian,
      timestamp,
      signature,
      metadata
    };

    // Validate the link
    const validatedLink = CustodyLinkSchema.parse(newLink);

    // Add to chain
    chain.chain.push(validatedLink);
    chain.currentCustodian = newCustodian;

    this.emit('custody-transferred', {
      chainId,
      from: fromCustodian,
      to: newCustodian,
      link: validatedLink
    });

    return validatedLink;
  }

  /**
   * Seal a chain to prevent further modifications
   */
  sealChain(chainId: string): void {
    const chain = this.chains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    if (chain.isSealed) {
      throw new Error(`Chain ${chainId} is already sealed`);
    }

    chain.isSealed = true;
    this.emit('chain-sealed', chainId);
  }

  /**
   * Verify the entire chain of custody
   */
  async verifyChain(chainId: string): Promise<VerificationResult> {
    const chain = this.chains.get(chainId);
    if (!chain) {
      return {
        valid: false,
        timestamp: Date.now(),
        errors: [`Chain ${chainId} not found`]
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    // Verify each link
    for (let i = 0; i < chain.chain.length; i++) {
      const link = chain.chain[i];
      
      // Verify signature
      const linkData = this.encodeLinkData({
        from: link.from,
        to: link.to,
        timestamp: link.timestamp
      });
      
      const verifyResult = await this.signingService.verify(linkData, link.signature);
      if (!verifyResult.valid) {
        errors.push(`Link ${i} has invalid signature`);
      }

      // Verify continuity (except for genesis)
      if (i > 0) {
        const prevLink = chain.chain[i - 1];
        if (link.from !== prevLink.to) {
          errors.push(`Link ${i} breaks continuity: expected from=${prevLink.to}, got from=${link.from}`);
        }
        
        // Verify temporal order
        if (link.timestamp <= prevLink.timestamp) {
          errors.push(`Link ${i} has invalid timestamp order`);
        }
      }
    }

    // Verify current custodian matches last link
    if (chain.chain.length > 0) {
      const lastLink = chain.chain[chain.chain.length - 1];
      if (chain.currentCustodian !== lastLink.to) {
        errors.push(`Current custodian mismatch: expected ${lastLink.to}, got ${chain.currentCustodian}`);
      }
    }

    // Check if chain is sealed
    if (chain.isSealed) {
      warnings.push('Chain is sealed - no further modifications allowed');
    }

    return {
      valid: errors.length === 0,
      timestamp: Date.now(),
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
      details: {
        chainId,
        contentHash: chain.contentHash,
        linkCount: chain.chain.length,
        currentCustodian: chain.currentCustodian,
        isSealed: chain.isSealed
      }
    };
  }

  /**
   * Get chain by ID
   */
  getChain(chainId: string): ChainOfCustody | undefined {
    return this.chains.get(chainId);
  }

  /**
   * Get chain by content hash
   */
  getChainByContent(contentHash: string): ChainOfCustody | undefined {
    const chainId = this.chainsByContent.get(contentHash);
    return chainId ? this.chains.get(chainId) : undefined;
  }

  /**
   * Get custody history for a chain
   */
  getCustodyHistory(chainId: string): Array<{
    from: string;
    to: string;
    timestamp: Date;
    duration?: number;
    metadata?: Record<string, any>;
  }> {
    const chain = this.chains.get(chainId);
    if (!chain) return [];

    const history = chain.chain.map((link, index) => {
      const nextLink = chain.chain[index + 1];
      const duration = nextLink 
        ? nextLink.timestamp - link.timestamp
        : Date.now() - link.timestamp;

      return {
        from: link.from,
        to: link.to,
        timestamp: new Date(link.timestamp),
        duration,
        metadata: link.metadata
      };
    });

    return history;
  }

  /**
   * Find all chains for a custodian
   */
  findChainsByCustodian(custodian: string): ChainOfCustody[] {
    const chains: ChainOfCustody[] = [];
    
    for (const chain of this.chains.values()) {
      // Check if custodian is current
      if (chain.currentCustodian === custodian) {
        chains.push(chain);
        continue;
      }
      
      // Check if custodian appears in history
      const inHistory = chain.chain.some(
        link => link.from === custodian || link.to === custodian
      );
      if (inHistory) {
        chains.push(chain);
      }
    }
    
    return chains;
  }

  /**
   * Export chain as JSON
   */
  exportChain(chainId: string): string | null {
    const chain = this.chains.get(chainId);
    if (!chain) return null;
    
    return JSON.stringify(chain, null, 2);
  }

  /**
   * Import a chain
   */
  async importChain(data: string): Promise<ChainOfCustody> {
    const chain = ChainOfCustodySchema.parse(JSON.parse(data));
    
    // Verify the chain before importing
    const tempChains = this.chains;
    this.chains = new Map([[chain.id, chain]]);
    
    const verifyResult = await this.verifyChain(chain.id);
    this.chains = tempChains;
    
    if (!verifyResult.valid) {
      throw new Error(`Chain verification failed: ${verifyResult.errors?.join(', ')}`);
    }
    
    // Check for conflicts
    if (this.chains.has(chain.id)) {
      throw new Error(`Chain ${chain.id} already exists`);
    }
    if (this.chainsByContent.has(chain.contentHash)) {
      throw new Error(`Chain for content ${chain.contentHash} already exists`);
    }
    
    // Store the chain
    this.chains.set(chain.id, chain);
    this.chainsByContent.set(chain.contentHash, chain.id);
    
    this.emit('chain-imported', chain);
    return chain;
  }

  /**
   * Get chain statistics
   */
  getStatistics(): {
    totalChains: number;
    sealedChains: number;
    totalTransfers: number;
    uniqueCustodians: Set<string>;
    averageChainLength: number;
  } {
    const uniqueCustodians = new Set<string>();
    let totalTransfers = 0;
    let sealedChains = 0;
    let totalChainLength = 0;

    for (const chain of this.chains.values()) {
      if (chain.isSealed) sealedChains++;
      
      totalChainLength += chain.chain.length;
      totalTransfers += chain.chain.length - 1; // Exclude genesis
      
      for (const link of chain.chain) {
        if (link.from !== 'GENESIS') uniqueCustodians.add(link.from);
        uniqueCustodians.add(link.to);
      }
    }

    return {
      totalChains: this.chains.size,
      sealedChains,
      totalTransfers,
      uniqueCustodians,
      averageChainLength: this.chains.size > 0 
        ? totalChainLength / this.chains.size 
        : 0
    };
  }

  /**
   * Clear all chains
   */
  clear(): void {
    this.chains.clear();
    this.chainsByContent.clear();
    this.emit('cleared');
  }

  /**
   * Generate a random ID
   */
  private generateId(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * Encode link data for signing
   */
  private encodeLinkData(link: {
    from: string;
    to: string;
    timestamp: number;
  }): Uint8Array {
    const data = JSON.stringify({
      from: link.from,
      to: link.to,
      timestamp: link.timestamp
    });
    return new TextEncoder().encode(data);
  }
}
