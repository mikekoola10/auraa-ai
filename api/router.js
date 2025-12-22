
import logger from './logger.js';

// --- Module State ---
let policy;
let loadedAdapters = {};

// --- Initialization Logic ---
function init({ adapters, policy: routerPolicy }) {
  if (!routerPolicy) {
    throw new Error('A policy must be provided during initialization.');
  }
  if (!adapters || Object.keys(adapters).length === 0) {
    throw new Error('Adapters must be provided during initialization.');
  }

  policy = routerPolicy;
  loadedAdapters = adapters;

  logger.info('LLM Router initialized successfully.');
}

// --- Core Routing Logic ---
async function route(task) {
  const { prompt, task_type, manualOverride, modelsForConsensus = [] } = task;
  logger.info({ task }, 'Routing task...');

  // 1. Manual Override
  if (manualOverride) {
    if (loadedAdapters[manualOverride]) {
      logger.info(`Manual override: Routing to '${manualOverride}'.`);
      return loadedAdapters[manualOverride].call(prompt);
    }
    logger.warn(`Manual override model '${manualOverride}' not found. Ignoring.`);
  }

  // 2. Auto-Routing
  const rule = policy.routing_rules.find(r => r.task_type === task_type);
  if (rule) {
    if (loadedAdapters[rule.model]) {
      logger.info(`Auto-routing task type '${task_type}' to '${rule.model}'.`);
      return loadedAdapters[rule.model].call(prompt);
    }
    logger.warn(`Auto-routing model '${rule.model}' not found. Proceeding to consensus.`);
  }

  // 3. Consensus & Arbitration
  if (modelsForConsensus.length > 1) {
    const modelsToPoll = modelsForConsensus.filter(model => model !== policy.arbiter);
    logger.info(`Starting consensus with: ${modelsToPoll.join(', ')}`);

    const responses = await Promise.all(
      modelsToPoll.map(name => loadedAdapters[name] ? loadedAdapters[name].call(prompt) : Promise.resolve(null))
    );
    const validResponses = responses.filter(r => r !== null);

    const responseCounts = validResponses.reduce((acc, { response }) => {
      acc[response] = (acc[response] || 0) + 1;
      return acc;
    }, {});

    const maxAgreement = Math.max(0, ...Object.values(responseCounts));
    const agreementRatio = validResponses.length > 0 ? maxAgreement / validResponses.length : 0;

    if (agreementRatio >= (1 - policy.disagreement_threshold)) {
      const consensusResponse = Object.keys(responseCounts).find(r => responseCounts[r] === maxAgreement);
      const sourceModel = validResponses.find(r => r.response === consensusResponse)?.source;
      logger.info(`Consensus reached with ${agreementRatio.toFixed(2)} agreement.`);
      return { source: sourceModel, response: consensusResponse };
    }

    logger.warn(`Disagreement threshold not met (${agreementRatio.toFixed(2)}). Invoking arbiter.`);
    const arbiterAdapter = loadedAdapters[policy.arbiter];
    if (!arbiterAdapter) {
      logger.error(`Arbiter model '${policy.arbiter}' not found. Fail-closed.`);
      return { error: 'Arbitration failed: Arbiter not found.' };
    }
    const arbitrationPrompt = `Arbitration needed for prompt: "${prompt}". Responses: ${JSON.stringify(validResponses)}`;
    return arbiterAdapter.call(arbitrationPrompt);
  }

  // 4. Fail-Closed
  logger.error('Routing failed. No applicable rule or consensus path.');
  return { error: 'Unable to route task.' };
}

export default { init, route };
