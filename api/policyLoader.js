
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadPolicy() {
  try {
    const policyPath = path.resolve(__dirname, 'llm-policy.json');
    const policyFile = fs.readFileSync(policyPath, 'utf-8');
    const policy = JSON.parse(policyFile);
    logger.info('LLM policy loaded successfully.');
    return policy;
  } catch (error) {
    logger.error('Failed to load llm-policy.json.', error);
    throw new Error('Could not load llm-policy.json.');
  }
}

export default { loadPolicy };
