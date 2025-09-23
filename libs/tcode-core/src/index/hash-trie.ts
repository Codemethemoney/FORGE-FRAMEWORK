/**
 * @module @forge/tcode-core/index/hash-trie
 * @description Hash trie index for prefix searches
 */

interface TrieNode {
  value?: string;
  children: Map<string, TrieNode>;
  isEnd: boolean;
}

export class HashTrieIndex {
  private root: TrieNode;
  private size: number = 0;

  constructor() {
    this.root = { children: new Map(), isEnd: false };
  }

  async insert(hash: string, value: string): Promise<void> {
    let node = this.root;
    
    for (const char of hash) {
      if (!node.children.has(char)) {
        node.children.set(char, {
          children: new Map(),
          isEnd: false,
        });
      }
      node = node.children.get(char)!;
    }
    
    if (!node.isEnd) {
      this.size++;
    }
    
    node.isEnd = true;
    node.value = value;
  }

  async lookup(hash: string): Promise<string | null> {
    let node = this.root;
    
    for (const char of hash) {
      if (!node.children.has(char)) {
        return null;
      }
      node = node.children.get(char)!;
    }
    
    return node.isEnd ? node.value || null : null;
  }

  async prefixSearch(prefix: string): Promise<string[]> {
    let node = this.root;
    
    // Navigate to prefix
    for (const char of prefix) {
      if (!node.children.has(char)) {
        return [];
      }
      node = node.children.get(char)!;
    }
    
    // Collect all values under this prefix
    const results: string[] = [];
    this.collectValues(node, results);
    
    return results;
  }

  private collectValues(node: TrieNode, results: string[]): void {
    if (node.isEnd && node.value) {
      results.push(node.value);
    }
    
    for (const child of node.children.values()) {
      this.collectValues(child, results);
    }
  }

  async delete(hash: string): Promise<boolean> {
    const stack: Array<{ node: TrieNode; char: string }> = [];
    let node = this.root;
    
    // Navigate to the target node
    for (const char of hash) {
      if (!node.children.has(char)) {
        return false;
      }
      stack.push({ node, char });
      node = node.children.get(char)!;
    }
    
    if (!node.isEnd) {
      return false;
    }
    
    node.isEnd = false;
    node.value = undefined;
    this.size--;
    
    // Clean up empty nodes
    while (stack.length > 0 && node.children.size === 0 && !node.isEnd) {
      const parent = stack.pop()!;
      parent.node.children.delete(parent.char);
      node = parent.node;
    }
    
    return true;
  }

  getSize(): number {
    return this.size;
  }

  async clear(): Promise<void> {
    this.root = { children: new Map(), isEnd: false };
    this.size = 0;
  }
}