/**
 * @fileoverview Unit tests for Message Queue
 * @module @forge/agent-communication/__tests__
 */

import { MessageQueue } from '../../queue/message-queue';
import { AgentType, MessageType, Priority } from '../../types';

describe('MessageQueue', () => {
  let queue: MessageQueue;

  beforeEach(() => {
    queue = new MessageQueue({
      maxSize: 100,
      strategy: 'priority',
      persistent: false
    });
  });

  describe('enqueue/dequeue', () => {
    it('should enqueue and dequeue messages', async () => {
      const message = {
        id: '1',
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        priority: Priority.MEDIUM,
        payload: {},
        context: { correlationId: '123' },
        timestamp: Date.now()
      };
      
      const enqueued = await queue.enqueue(message as any);
      expect(enqueued).toBe(true);
      expect(queue.getSize()).toBe(1);
      
      const dequeued = await queue.dequeue();
      expect(dequeued).toEqual(message);
      expect(queue.getSize()).toBe(0);
    });

    it('should respect priority order', async () => {
      const lowPriority = {
        id: '1',
        priority: Priority.LOW,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      const highPriority = {
        id: '2',
        priority: Priority.HIGH,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '2' },
        timestamp: Date.now()
      };
      
      const criticalPriority = {
        id: '3',
        priority: Priority.CRITICAL,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '3' },
        timestamp: Date.now()
      };
      
      await queue.enqueue(lowPriority as any);
      await queue.enqueue(highPriority as any);
      await queue.enqueue(criticalPriority as any);
      
      const first = await queue.dequeue();
      expect(first?.id).toBe('3'); // Critical
      
      const second = await queue.dequeue();
      expect(second?.id).toBe('2'); // High
      
      const third = await queue.dequeue();
      expect(third?.id).toBe('1'); // Low
    });

    it('should handle FIFO strategy', async () => {
      const fifoQueue = new MessageQueue({
        maxSize: 100,
        strategy: 'fifo',
        persistent: false
      });
      
      const message1 = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      const message2 = {
        id: '2',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '2' },
        timestamp: Date.now()
      };
      
      await fifoQueue.enqueue(message1 as any);
      await fifoQueue.enqueue(message2 as any);
      
      const first = await fifoQueue.dequeue();
      expect(first?.id).toBe('1');
      
      const second = await fifoQueue.dequeue();
      expect(second?.id).toBe('2');
    });

    it('should handle LIFO strategy', async () => {
      const lifoQueue = new MessageQueue({
        maxSize: 100,
        strategy: 'lifo',
        persistent: false
      });
      
      const message1 = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      const message2 = {
        id: '2',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '2' },
        timestamp: Date.now()
      };
      
      await lifoQueue.enqueue(message1 as any);
      await lifoQueue.enqueue(message2 as any);
      
      const first = await lifoQueue.dequeue();
      expect(first?.id).toBe('2');
      
      const second = await lifoQueue.dequeue();
      expect(second?.id).toBe('1');
    });
  });

  describe('capacity management', () => {
    it('should reject messages when full', async () => {
      const smallQueue = new MessageQueue({
        maxSize: 2,
        strategy: 'fifo',
        persistent: false
      });
      
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await smallQueue.enqueue(message as any);
      await smallQueue.enqueue({ ...message, id: '2' } as any);
      
      expect(smallQueue.isFull()).toBe(true);
      
      const result = await smallQueue.enqueue({ ...message, id: '3' } as any);
      expect(result).toBe(false);
    });

    it('should emit full event when capacity reached', async () => {
      const smallQueue = new MessageQueue({
        maxSize: 1,
        strategy: 'fifo',
        persistent: false
      });
      
      const fullHandler = jest.fn();
      smallQueue.on('full', fullHandler);
      
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await smallQueue.enqueue(message as any);
      await smallQueue.enqueue({ ...message, id: '2' } as any);
      
      expect(fullHandler).toHaveBeenCalled();
    });
  });

  describe('message operations', () => {
    it('should peek without removing', async () => {
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await queue.enqueue(message as any);
      
      const peeked = queue.peek();
      expect(peeked).toEqual(message);
      expect(queue.getSize()).toBe(1); // Still in queue
    });

    it('should remove specific message', async () => {
      const message1 = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      const message2 = {
        id: '2',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '2' },
        timestamp: Date.now()
      };
      
      await queue.enqueue(message1 as any);
      await queue.enqueue(message2 as any);
      
      const removed = queue.remove('1');
      expect(removed).toBe(true);
      expect(queue.getSize()).toBe(1);
      
      const remaining = await queue.dequeue();
      expect(remaining?.id).toBe('2');
    });

    it('should requeue messages', async () => {
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await queue.enqueue(message as any);
      const dequeued = await queue.dequeue();
      
      await queue.requeue(dequeued!);
      expect(queue.getSize()).toBe(1);
    });

    it('should clear all messages', () => {
      queue.clear();
      expect(queue.isEmpty()).toBe(true);
      expect(queue.getSize()).toBe(0);
    });
  });

  describe('dead letter queue', () => {
    it('should move messages to dead letter after max retries', async () => {
      const dlQueue = new MessageQueue({
        maxSize: 100,
        strategy: 'fifo',
        persistent: false,
        deadLetter: {
          enabled: true,
          maxRetries: 2,
          queue: 'dead-letter'
        }
      });
      
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await dlQueue.enqueue(message as any);
      await dlQueue.requeue(message as any);
      await dlQueue.requeue(message as any);
      
      const deadLetterMessages = dlQueue.getDeadLetterMessages();
      expect(deadLetterMessages.length).toBe(1);
      expect(deadLetterMessages[0]?.id).toBe('1');
    });

    it('should clear dead letter queue', async () => {
      const dlQueue = new MessageQueue({
        maxSize: 100,
        strategy: 'fifo',
        persistent: false,
        deadLetter: {
          enabled: true,
          maxRetries: 1,
          queue: 'dead-letter'
        }
      });
      
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await dlQueue.enqueue(message as any);
      await dlQueue.requeue(message as any);
      
      dlQueue.clearDeadLetter();
      const deadLetterMessages = dlQueue.getDeadLetterMessages();
      expect(deadLetterMessages.length).toBe(0);
    });
  });

  describe('statistics', () => {
    it('should track queue statistics', async () => {
      const message = {
        id: '1',
        priority: Priority.HIGH,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await queue.enqueue(message as any);
      await queue.enqueue({ ...message, id: '2', priority: Priority.LOW } as any);
      
      const stats = queue.getStats();
      
      expect(stats.size).toBe(2);
      expect(stats.capacity).toBe(100);
      expect(stats.utilization).toBe(2);
      expect(stats.byPriority[Priority.HIGH]).toBe(1);
      expect(stats.byPriority[Priority.LOW]).toBe(1);
    });

    it('should track processed and failed counts', async () => {
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await queue.enqueue(message as any);
      await queue.dequeue();
      
      const stats = queue.getStats();
      expect(stats.processed).toBe(1);
    });
  });

  describe('drain', () => {
    it('should process all messages with handler', async () => {
      const messages = [
        { id: '1', priority: Priority.HIGH },
        { id: '2', priority: Priority.MEDIUM },
        { id: '3', priority: Priority.LOW }
      ].map(m => ({
        ...m,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: m.id },
        timestamp: Date.now()
      }));
      
      for (const msg of messages) {
        await queue.enqueue(msg as any);
      }
      
      const handler = jest.fn();
      await queue.drain(handler);
      
      expect(handler).toHaveBeenCalledTimes(3);
      expect(queue.isEmpty()).toBe(true);
    });

    it('should handle errors during drain', async () => {
      const dlQueue = new MessageQueue({
        maxSize: 100,
        strategy: 'fifo',
        persistent: false,
        deadLetter: {
          enabled: true,
          maxRetries: 1,
          queue: 'dead-letter'
        }
      });
      
      const message = {
        id: '1',
        priority: Priority.MEDIUM,
        from: AgentType.ORCHESTRATOR,
        to: AgentType.DEVELOPER,
        type: MessageType.REQUEST,
        payload: {},
        context: { correlationId: '1' },
        timestamp: Date.now()
      };
      
      await dlQueue.enqueue(message as any);
      
      const handler = jest.fn().mockRejectedValue(new Error('Process error'));
      await dlQueue.drain(handler);
      
      expect(handler).toHaveBeenCalledTimes(1);
      expect(dlQueue.getDeadLetterMessages().length).toBe(1);
    });
  });
});
