/**
 * @fileoverview Tests for LineageTracker
 * @module @forge/agent-provenance/tests
 */

import { LineageTracker } from '../src/lineage/lineage-tracker';
import {
  ProvenanceEntry,
  ProvenanceType,
  ProvenanceStatus,
  ActorType
} from '../src/types';
import { CircularDependencyError } from '../src/errors';

describe('LineageTracker', () => {
  let tracker: LineageTracker;

  beforeEach(() => {
    tracker = new LineageTracker({
      maxDepth: 10,
      maxBreadth: 100,
      enableCycleDetection: true
    });
  });

  const createEntry = (id: string, parentIds?: string[]): ProvenanceEntry => ({
    id,
    type: ProvenanceType.CODE_GENERATION,
    timestamp: new Date(),
    actor: {
      id: 'test-actor',
      type: ActorType.USER,
      name: 'Test Actor'
    },
    action: 'TEST',
    description: `Test entry ${id}`,
    hash: 'a'.repeat(64),
    metadata: {},
    version: '1.0',
    status: ProvenanceStatus.SUCCESS,
    parentIds
  });

  describe('addEntry', () => {
    it('should add an entry to the lineage', async () => {
      const entry = createEntry('entry-1');
      await tracker.addEntry(entry);

      const lineage = await tracker.getLineage('entry-1');
      expect(lineage).toBeDefined();
      expect(lineage.entries).toHaveLength(1);
      expect(lineage.entries[0].id).toBe('entry-1');
    });

    it('should handle parent-child relationships', async () => {
      const parent = createEntry('parent');
      const child = createEntry('child', ['parent']);

      await tracker.addEntry(parent);
      await tracker.addEntry(child);

      const lineage = await tracker.getLineage('child');
      expect(lineage.entries).toHaveLength(2);
      expect(lineage.graph.edges).toHaveLength(1);
    });

    it('should detect circular dependencies', async () => {
      const entry1 = createEntry('entry-1');
      const entry2 = createEntry('entry-2', ['entry-1']);
      const entry3 = createEntry('entry-3', ['entry-2']);

      await tracker.addEntry(entry1);
      await tracker.addEntry(entry2);
      await tracker.addEntry(entry3);

      // Try to create a cycle
      const cyclicEntry = createEntry('entry-1', ['entry-3']);
      
      await expect(tracker.addEntry(cyclicEntry)).rejects.toThrow(CircularDependencyError);
    });
  });

  describe('getAncestors', () => {
    it('should retrieve all ancestors', async () => {
      const root = createEntry('root');
      const parent = createEntry('parent', ['root']);
      const child = createEntry('child', ['parent']);

      await tracker.addEntry(root);
      await tracker.addEntry(parent);
      await tracker.addEntry(child);

      const ancestors = await tracker.getAncestors('child');
      expect(ancestors).toHaveLength(2);
      expect(ancestors.map(a => a.id)).toContain('parent');
      expect(ancestors.map(a => a.id)).toContain('root');
    });

    it('should respect max depth', async () => {
      // Create a deep chain
      let prevId = 'root';
      await tracker.addEntry(createEntry(prevId));

      for (let i = 1; i <= 5; i++) {
        const id = `entry-${i}`;
        await tracker.addEntry(createEntry(id, [prevId]));
        prevId = id;
      }

      const ancestors = await tracker.getAncestors('entry-5', 2);
      expect(ancestors.length).toBeLessThanOrEqual(2);
    });
  });

  describe('getDescendants', () => {
    it('should retrieve all descendants', async () => {
      const root = createEntry('root');
      const child1 = createEntry('child1', ['root']);
      const child2 = createEntry('child2', ['root']);
      const grandchild = createEntry('grandchild', ['child1']);

      await tracker.addEntry(root);
      await tracker.addEntry(child1);
      await tracker.addEntry(child2);
      await tracker.addEntry(grandchild);

      const descendants = await tracker.getDescendants('root');
      expect(descendants).toHaveLength(3);
      expect(descendants.map(d => d.id)).toContain('child1');
      expect(descendants.map(d => d.id)).toContain('child2');
      expect(descendants.map(d => d.id)).toContain('grandchild');
    });
  });

  describe('findCommonAncestors', () => {
    it('should find common ancestors between two entries', async () => {
      const root = createEntry('root');
      const branch1 = createEntry('branch1', ['root']);
      const branch2 = createEntry('branch2', ['root']);
      const leaf1 = createEntry('leaf1', ['branch1']);
      const leaf2 = createEntry('leaf2', ['branch2']);

      await tracker.addEntry(root);
      await tracker.addEntry(branch1);
      await tracker.addEntry(branch2);
      await tracker.addEntry(leaf1);
      await tracker.addEntry(leaf2);

      const common = await tracker.findCommonAncestors('leaf1', 'leaf2');
      expect(common).toHaveLength(1);
      expect(common[0].id).toBe('root');
    });
  });

  describe('calculateCriticalPath', () => {
    it('should calculate critical path between entries', async () => {
      const start = createEntry('start');
      const middle = createEntry('middle', ['start']);
      const end = createEntry('end', ['middle']);

      await tracker.addEntry(start);
      await tracker.addEntry(middle);
      await tracker.addEntry(end);

      const path = await tracker.calculateCriticalPath('start', 'end');
      expect(path).toHaveLength(3);
      expect(path[0].id).toBe('start');
      expect(path[1].id).toBe('middle');
      expect(path[2].id).toBe('end');
    });
  });

  describe('findHotspots', () => {
    it('should identify entries with many connections', async () => {
      const hub = createEntry('hub');
      await tracker.addEntry(hub);

      // Create many entries connected to hub
      for (let i = 1; i <= 5; i++) {
        await tracker.addEntry(createEntry(`spoke-${i}`, ['hub']));
      }

      const hotspots = await tracker.findHotspots(3);
      expect(hotspots).toHaveLength(1);
      expect(hotspots[0].entryId).toBe('hub');
      expect(hotspots[0].connections).toBe(5);
    });
  });

  describe('mergeLineages', () => {
    it('should merge two lineages', async () => {
      // Create first lineage
      const root1 = createEntry('root1');
      const child1 = createEntry('child1', ['root1']);
      await tracker.addEntry(root1);
      await tracker.addEntry(child1);
      const lineage1 = await tracker.getLineage('root1');

      // Create second lineage
      const tracker2 = new LineageTracker();
      const root2 = createEntry('root2');
      const child2 = createEntry('child2', ['root2']);
      await tracker2.addEntry(root2);
      await tracker2.addEntry(child2);
      const lineage2 = await tracker2.getLineage('root2');

      // Merge
      const merged = await tracker.mergeLineages(lineage1, lineage2);
      expect(merged.entries).toHaveLength(4);
      expect(merged.entries.map(e => e.id)).toContain('root1');
      expect(merged.entries.map(e => e.id)).toContain('child1');
      expect(merged.entries.map(e => e.id)).toContain('root2');
      expect(merged.entries.map(e => e.id)).toContain('child2');
    });
  });

  describe('pruneLineage', () => {
    it('should remove old entries', async () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 10);

      const oldEntry = createEntry('old');
      oldEntry.timestamp = oldDate;

      const newEntry = createEntry('new');

      await tracker.addEntry(oldEntry);
      await tracker.addEntry(newEntry);

      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 5);

      const pruned = await tracker.pruneLineage(cutoff, false);
      expect(pruned).toBe(1);

      // Old entry should be removed
      await expect(tracker.getLineage('old')).rejects.toThrow();
      // New entry should remain
      const lineage = await tracker.getLineage('new');
      expect(lineage).toBeDefined();
    });
  });

  describe('exportLineage', () => {
    it('should export lineage to DOT format', async () => {
      const entry1 = createEntry('entry1');
      const entry2 = createEntry('entry2', ['entry1']);

      await tracker.addEntry(entry1);
      await tracker.addEntry(entry2);

      const lineage = await tracker.getLineage('entry2');
      const dot = await tracker.exportLineage(lineage, 'dot');

      expect(dot).toContain('digraph Lineage');
      expect(dot).toContain('entry1');
      expect(dot).toContain('entry2');
      expect(dot).toContain('->');
    });

    it('should export lineage to GraphML format', async () => {
      const entry = createEntry('entry1');
      await tracker.addEntry(entry);

      const lineage = await tracker.getLineage('entry1');
      const graphml = await tracker.exportLineage(lineage, 'graphml');

      expect(graphml).toContain('<?xml version');
      expect(graphml).toContain('<graphml');
      expect(graphml).toContain('<node id="entry1"');
    });

    it('should export lineage to JSON format', async () => {
      const entry = createEntry('entry1');
      await tracker.addEntry(entry);

      const lineage = await tracker.getLineage('entry1');
      const json = await tracker.exportLineage(lineage, 'json');

      const parsed = JSON.parse(json);
      expect(parsed).toBeDefined();
      expect(parsed.rootId).toBe('entry1');
      expect(parsed.entries).toHaveLength(1);
    });
  });
});
