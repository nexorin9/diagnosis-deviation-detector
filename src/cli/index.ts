#!/usr/bin/env node

import { Command } from 'commander';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';
import { createBuildModelCommand } from './buildModelCommand.js';
import { createDetectCommand } from './detectCommand.js';
import { createReportCommand } from './reportCommand.js';
import { createStatsCommand } from './statsCommand.js';
import { createBatchCommand } from './batchCommand.js';
import { createInteractiveCommand } from './interactive.js';
import { createImportCommand } from './importCommand.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const version = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf-8')).version;

const program = new Command();

program
  .name('diagnosis-deviation-detector')
  .description('病案首页主要诊断偏离度实时预警系统 - 基于历史病案建立病组模型，实时计算偏离度并预警')
  .version(version)
  .usage('<command> [options]');

// Register subcommands
program.addCommand(createBuildModelCommand());
program.addCommand(createDetectCommand());
program.addCommand(createReportCommand());
program.addCommand(createStatsCommand());
program.addCommand(createBatchCommand());
program.addCommand(createInteractiveCommand());
program.addCommand(createImportCommand());

// Parse arguments
program.parse(process.argv);

// Show help if no command provided
if (process.argv.length === 2) {
  program.help();
}

export { program };
