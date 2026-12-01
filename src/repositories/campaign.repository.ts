import { Pool, PoolClient } from 'pg';
import { pool } from '../config/database.js';

export async function createCampaign(
  name: string,
  description: string,
  goal: number,
  start_date: Date,
  end_date: Date,
) {
  const result = await pool.query(
    `
      INSERT INTO campaigns (name, description, goal, start_date, end_date)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
      `,
    [name, description, goal, start_date, end_date],
  );

  return result.rows[0];
}

export async function getAllCampaigns(
  page: number,
  limit: number,
  name?: string,
  status?: string,
) {
  const offset = (page - 1) * limit;
  const result = await pool.query(
    `
    SELECT * FROM campaigns
    WHERE deleted_at is NULL
    AND ($1::text IS NULL OR name ILIKE '%' || $1 || '%')
    AND ($2::campaign_status IS NULL OR status = $2::campaign_status)
    ORDER BY created_at DESC
    LIMIT $3
    OFFSET $4
    `,
    [name ?? null, status ?? null, limit, offset],
  );
  return result.rows;
}

export async function findCampaignById(id: string) {
  const result = await pool.query(
    `
    SELECT * FROM campaigns
    WHERE id = $1
    AND deleted_at IS NULL
    `,
    [id],
  );
  return result.rows[0];
}

export async function updateCampaign(
  id: string,
  name: string,
  description: string,
  goal: number,
  start_date: Date,
  end_date: Date,
) {
  const result = await pool.query(
    `
    UPDATE campaigns 
    SET name = $1,
      description = $2,
      goal = $3,
      start_date = $4,
      end_date = $5,
      updated_at = NOW()
    WHERE id = $6
      AND deleted_at IS NULL
    RETURNING *
    `,
    [name, description, goal, start_date, end_date, id],
  );
  return result.rows[0];
}

export async function countCampaigns(name?: string, status?: string) {
  const result = await pool.query(
    `
    SELECT COUNT(*)::int AS total
    FROM campaigns
    WHERE deleted_at IS NULL
      AND ($1::text IS NULL OR name ILIKE '%' || $1 || '%')
      AND ($2::campaign_status IS NULL OR status = $2::campaign_status)
    `,
    [name ?? null, status ?? null],
  );
  return result.rows[0].total;
}

export async function updateCampaignStatus(id: string, status: string) {
  const result = await pool.query(
    `
    UPDATE campaigns
    SET status = $1::campaign_status,
      updated_at = NOW()
    WHERE id = $2
      AND deleted_at IS NULL
    RETURNING *
    `,
    [status, id],
  );
  return result.rows[0];
}

export async function addCollectedAmount(
  id: string,
  amount: number,
  client: Pool | PoolClient = pool, //permite rodar dentro de uma transaction de doação.
) {
  const result = await client.query(
    `
    UPDATE campaigns
    SET amount_collected = amount_collected + $1,
      status = CASE
        WHEN status = 'active' AND (amount_collected + $1) >= goal THEN 'goal_reached'::campaign_status
        ELSE status
      END,
      updated_at = NOW()
    WHERE id = $2
      AND deleted_at IS NULL
    RETURNING *
    `,
    [amount, id],
  );
  return result.rows[0];
}

export async function closeExpiredCampaigns() {
  const result = await pool.query(
    `
    UPDATE campaigns
    SET status = 'closed'::campaign_status,
      updated_at = NOW()
    WHERE deleted_at IS NULL
      AND status <> 'closed'::campaign_status
      AND end_date < CURRENT_DATE
    RETURNING *
    `,
  );
  return result.rows;
}

export async function closeCampaign(id: string) {
  const result = await pool.query(
    `
    UPDATE campaigns
    SET status = 'closed'::campaign_status,
      updated_at = NOW()
    WHERE id = $1
      AND deleted_at IS NULL
      AND status <> 'closed'::campaign_status
    RETURNING *
    `,
    [id],    
  );
  return result.rows[0];
}

export async function deleteCampaign(id: string) {
  const result = await pool.query(
    `
    UPDATE campaigns
    SET deleted_at = NOW(),
      updated_at = NOW()
    WHERE id = $1
      AND deleted_at IS NULL
    RETURNING *
    `,
    [id],
  );

  return result.rows[0];
}
