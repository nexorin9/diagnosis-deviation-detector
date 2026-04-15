import Database from 'better-sqlite3';
import type { DrgStats } from '../models/index.js';

/**
 * 病组统计数据持久化数据库
 * 使用 SQLite (better-sqlite3) 存储病组分布统计
 */
export class StatsDatabase {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  /**
   * 初始化数据库表结构
   */
  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS drg_stats (
        drg_code     TEXT    PRIMARY KEY,
        avg_days     REAL    NOT NULL,
        std_days     REAL    NOT NULL,
        avg_cost     REAL    NOT NULL,
        std_cost     REAL    NOT NULL,
        sample_count INTEGER NOT NULL,
        updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }

  /**
   * 保存病组统计数据（覆盖写入）
   */
  saveStats(statsMap: Map<string, DrgStats>): void {
    const upsert = this.db.prepare(`
      INSERT INTO drg_stats (drg_code, avg_days, std_days, avg_cost, std_cost, sample_count, updated_at)
      VALUES (@drgCode, @avgDays, @stdDays, @avgCost, @stdCost, @sampleCount, datetime('now'))
      ON CONFLICT(drg_code) DO UPDATE SET
        avg_days     = excluded.avg_days,
        std_days     = excluded.std_days,
        avg_cost     = excluded.avg_cost,
        std_cost     = excluded.std_cost,
        sample_count = excluded.sample_count,
        updated_at   = excluded.updated_at
    `);

    const insertMany = this.db.transaction((entries: DrgStats[]) => {
      for (const stats of entries) {
        upsert.run({
          drgCode: stats.drgCode,
          avgDays: stats.avgDays,
          stdDays: stats.stdDays,
          avgCost: stats.avgCost,
          stdCost: stats.stdCost,
          sampleCount: stats.sampleCount,
        });
      }
    });

    insertMany(Array.from(statsMap.values()));
  }

  /**
   * 加载全部病组统计数据
   */
  loadStats(): Map<string, DrgStats> {
    const rows = this.db
      .prepare(
        `SELECT drg_code, avg_days, std_days, avg_cost, std_cost, sample_count FROM drg_stats`
      )
      .all() as Array<{
      drg_code: string;
      avg_days: number;
      std_days: number;
      avg_cost: number;
      std_cost: number;
      sample_count: number;
    }>;

    const result = new Map<string, DrgStats>();
    for (const row of rows) {
      result.set(row.drg_code, {
        drgCode: row.drg_code,
        avgDays: row.avg_days,
        stdDays: row.std_days,
        avgCost: row.avg_cost,
        stdCost: row.std_cost,
        sampleCount: row.sample_count,
      });
    }
    return result;
  }

  /**
   * 查询单个病组统计
   */
  getStats(drgCode: string): DrgStats | undefined {
    const row = this.db
      .prepare(
        `SELECT drg_code, avg_days, std_days, avg_cost, std_cost, sample_count FROM drg_stats WHERE drg_code = ?`
      )
      .get(drgCode) as
      | {
          drg_code: string;
          avg_days: number;
          std_days: number;
          avg_cost: number;
          std_cost: number;
          sample_count: number;
        }
      | undefined;

    if (!row) return undefined;
    return {
      drgCode: row.drg_code,
      avgDays: row.avg_days,
      stdDays: row.std_days,
      avgCost: row.avg_cost,
      stdCost: row.std_cost,
      sampleCount: row.sample_count,
    };
  }

  /**
   * 获取数据库中病组数量
   */
  countDrgGroups(): number {
    const row = this.db.prepare(`SELECT COUNT(*) as cnt FROM drg_stats`).get() as { cnt: number };
    return row.cnt;
  }

  /**
   * 关闭数据库连接
   */
  close(): void {
    this.db.close();
  }
}
