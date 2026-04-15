/**
 * 配置管理模块
 * 管理全局配置（偏离度阈值、数据库路径、日志级别）
 * 支持 .env 文件和命令行参数覆盖
 */
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

/** 应用全局配置 */
export interface Config {
  /** 注意级别 Z-score 阈值（默认 1.0） */
  cautionThreshold: number;
  /** 警告级别 Z-score 阈值（默认 2.0） */
  alertThreshold: number;
  /** 默认数据库路径 */
  dbPath: string;
  /** 日志级别：trace | debug | info | warn | error | silent */
  logLevel: string;
  /** 统计可信最小样本量（低于此数量时提示样本不足） */
  minSamples: number;
}

/** 默认配置 */
const DEFAULTS: Config = {
  cautionThreshold: 1.0,
  alertThreshold: 2.0,
  dbPath: 'model.db',
  logLevel: 'info',
  minSamples: 5,
};

/** 解析 .env 文件（简单 key=value 格式，忽略注释和空行） */
function parseEnvFile(filepath: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!existsSync(filepath)) return result;

  const lines = readFileSync(filepath, 'utf-8').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx < 1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    // 去除首尾引号
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

/**
 * 加载配置
 * 优先级：命令行覆盖 > 环境变量 > .env 文件 > 默认值
 *
 * @param overrides 来自命令行参数的覆盖值（可选）
 * @param envFilePath .env 文件路径（默认当前工作目录下的 .env）
 */
export function loadConfig(
  overrides: Partial<Config> = {},
  envFilePath?: string,
): Config {
  const envFile = envFilePath ?? resolve(process.cwd(), '.env');
  const envVars = parseEnvFile(envFile);

  function getNum(envKey: string, defaultVal: number): number {
    const val = envVars[envKey] ?? process.env[envKey];
    if (val === undefined) return defaultVal;
    const num = parseFloat(val);
    return isFinite(num) ? num : defaultVal;
  }

  function getStr(envKey: string, defaultVal: string): string {
    return envVars[envKey] ?? process.env[envKey] ?? defaultVal;
  }

  const fromEnv: Config = {
    cautionThreshold: getNum('CAUTION_THRESHOLD', DEFAULTS.cautionThreshold),
    alertThreshold:   getNum('ALERT_THRESHOLD',   DEFAULTS.alertThreshold),
    dbPath:           getStr('DB_PATH',            DEFAULTS.dbPath),
    logLevel:         getStr('LOG_LEVEL',          DEFAULTS.logLevel),
    minSamples:       getNum('MIN_SAMPLES',        DEFAULTS.minSamples),
  };

  return { ...fromEnv, ...overrides };
}

/**
 * 验证配置合法性
 * @returns 若合法返回 true，否则返回 false 并将问题写入 errors 数组
 */
export function validateConfig(config: Config, errors: string[] = []): boolean {
  if (config.cautionThreshold <= 0) {
    errors.push(`cautionThreshold 必须大于 0（当前值：${config.cautionThreshold}）`);
  }
  if (config.alertThreshold <= config.cautionThreshold) {
    errors.push(
      `alertThreshold (${config.alertThreshold}) 必须大于 cautionThreshold (${config.cautionThreshold})`,
    );
  }
  if (config.minSamples < 1) {
    errors.push(`minSamples 必须至少为 1（当前值：${config.minSamples}）`);
  }
  const validLogLevels = ['trace', 'debug', 'info', 'warn', 'error', 'silent'];
  if (!validLogLevels.includes(config.logLevel)) {
    errors.push(`logLevel 必须为以下之一：${validLogLevels.join(', ')}（当前值：${config.logLevel}）`);
  }
  return errors.length === 0;
}

export default { loadConfig, validateConfig };
