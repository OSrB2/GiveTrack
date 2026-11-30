import { afterAll, afterEach, describe, expect, it} from 'vitest';
import { pool } from '../../src/config/database';
import { createCampaign } from '../../src/repositories/campaign.repository';

describe('Campaign Repository', () => {
  afterEach(async () => {
    await pool.query(`
      DELETE FROM campigns
      WHERE name = 'Campanha Teste'
    `);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('deve criar uma campanha', async () => {
    const campaign = await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-09-01'),
      new Date('2026-12-31'),
    );

    expect(campaign).toEqual(
      expect.objectContaining({
        name: 'Camapnha Teste',
        description: 'Descrição da campanha teste',
        goal: '1000.00',
        amount_collected: '0.00',
        status: 'active',
      }),
    );
  });
});