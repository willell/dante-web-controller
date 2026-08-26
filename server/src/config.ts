import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const CONFIG_PATH = join(process.cwd(), 'dante-config.json');

export interface AppConfig {
  apiUrl: string;
  apiKey: string;
}

const DEFAULT: AppConfig = {
  apiUrl: 'https://api.director.dante.cloud/graphql',
  apiKey: '',
};

export function readConfig(): AppConfig {
  if (!existsSync(CONFIG_PATH)) return { ...DEFAULT };
  try {
    return { ...DEFAULT, ...JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) };
  } catch {
    return { ...DEFAULT };
  }
}

export function writeConfig(config: AppConfig): void {
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
}
