
import { describe, test, expect, vi, beforeEach } from 'vitest';
import router from './router.js';

// --- Mocks ---

vi.mock('./logger.js');

const mockNemotron3 = { call: vi.fn() };
const mockDeepseek = { call: vi.fn() };
const mockNotebook = { call: vi.fn() };

const mockAdapters = {
  'nemotron3': mockNemotron3,
  'deepseek': mockDeepseek,
  'notebook': mockNotebook,
};

// --- Test Suite ---

describe('LLM Router - Final Implementation', () => {

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const initializeRouterWithPolicy = (policy) => {
    router.init({ adapters: mockAdapters, policy });
  };

  test('should use manual override', async () => {
    initializeRouterWithPolicy({ routing_rules: [], arbiter: 'nemotron3' });
    mockDeepseek.call.mockResolvedValue({ source: 'deepseek', response: 'override-response' });

    const result = await router.route({ prompt: 'p', manualOverride: 'deepseek' });

    expect(result.source).toBe('deepseek');
    expect(mockDeepseek.call).toHaveBeenCalledTimes(1);
  });

  test('should auto-route based on policy', async () => {
    initializeRouterWithPolicy({ routing_rules: [{ task_type: 'code', model: 'deepseek' }], arbiter: 'nemotron3' });
    mockDeepseek.call.mockResolvedValue({ source: 'deepseek', response: 'auto-route-response' });

    const result = await router.route({ prompt: 'p', task_type: 'code' });

    expect(result.source).toBe('deepseek');
    expect(mockDeepseek.call).toHaveBeenCalledTimes(1);
  });

  test('should reach consensus when agreement meets threshold', async () => {
    initializeRouterWithPolicy({ routing_rules: [], arbiter: 'nemotron3', disagreement_threshold: 0.5 });
    mockDeepseek.call.mockResolvedValue({ source: 'deepseek', response: 'A' });
    mockNotebook.call.mockResolvedValue({ source: 'notebook', response: 'A' });
    mockNemotron3.call.mockResolvedValue({ source: 'nemotron3', response: 'B' });

    const result = await router.route({ prompt: 'p', modelsForConsensus: ['deepseek', 'notebook', 'nemotron3'] });

    expect(result.source).toBe('deepseek');
    expect(result.response).toBe('A');
  });

  test('should invoke arbiter when agreement is below threshold', async () => {
    initializeRouterWithPolicy({ routing_rules: [], arbiter: 'nemotron3', disagreement_threshold: 0.5 });
    mockDeepseek.call.mockResolvedValue({ source: 'deepseek', response: 'A' });
    mockNotebook.call.mockResolvedValue({ source: 'notebook', response: 'B' });
    const arbiterSpy = vi.spyOn(mockNemotron3, 'call').mockResolvedValue({ source: 'nemotron3', response: 'arbiter-decision' });

    const result = await router.route({ prompt: 'p', modelsForConsensus: ['deepseek', 'notebook'] });

    expect(result.source).toBe('nemotron3');
    expect(result.response).toBe('arbiter-decision');
    expect(arbiterSpy).toHaveBeenCalledWith(expect.stringContaining('Arbitration needed'));
  });

  test('should exclude arbiter from initial consensus poll', async () => {
    initializeRouterWithPolicy({ routing_rules: [], arbiter: 'nemotron3', disagreement_threshold: 0.5 });
    mockDeepseek.call.mockResolvedValue({ source: 'deepseek', response: 'A' });
    mockNotebook.call.mockResolvedValue({ source: 'notebook', response: 'A' });
    const arbiterSpy = vi.spyOn(mockNemotron3, 'call');

    await router.route({ prompt: 'p', modelsForConsensus: ['deepseek', 'notebook', 'nemotron3'] });

    expect(mockDeepseek.call).toHaveBeenCalledTimes(1);
    expect(mockNotebook.call).toHaveBeenCalledTimes(1);
    expect(arbiterSpy).not.toHaveBeenCalled();
  });

  test('should fail-closed if arbiter is not found during disagreement', async () => {
    initializeRouterWithPolicy({ routing_rules: [], arbiter: 'non-existent-arbiter', disagreement_threshold: 0.5 });
    mockDeepseek.call.mockResolvedValue({ source: 'deepseek', response: 'A' });
    mockNotebook.call.mockResolvedValue({ source: 'notebook', response: 'B' });

    const result = await router.route({ prompt: 'p', modelsForConsensus: ['deepseek', 'notebook'] });

    expect(result.error).toBe('Arbitration failed: Arbiter not found.');
  });

  test('should fail-closed for unroutable tasks', async () => {
    initializeRouterWithPolicy({ routing_rules: [], arbiter: 'nemotron3' });
    const result = await router.route({ prompt: 'p', task_type: 'unknown', modelsForConsensus: [] });

    expect(result.error).toBe('Unable to route task.');
    expect(mockDeepseek.call).not.toHaveBeenCalled();
    expect(mockNotebook.call).not.toHaveBeenCalled();
    expect(mockNemotron3.call).not.toHaveBeenCalled();
  });
});
