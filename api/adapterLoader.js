
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function loadAdapters() {
  const adapters = {};
  const adaptersDir = path.resolve(__dirname, 'adapters');

  try {
    const adapterFiles = fs.readdirSync(adaptersDir).filter(file => file.endsWith('.js'));
    await Promise.all(adapterFiles.map(async (file) => {
      const adapterName = path.basename(file, '.js');
      try {
        const module = await import(`./adapters/${file}`);
        adapters[adapterName] = module.default;
        logger.info(`Loaded adapter: ${adapterName}`);
      } catch (importError) {
        logger.error(`Failed to import adapter: ${adapterName}`, importError);
      }
    }));
  } catch (error) {
    logger.error('Failed to read adapters directory.', error);
    throw new Error('Could not load LLM adapters.');
  }

  return adapters;
}

export default { loadAdapters };
