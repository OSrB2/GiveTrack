import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { pool } from '../../src/config/database';
import {
  createCampaign,
  findCampaignById,
  getAllCampaigns,
  updateCampaign,
  deleteCampaign
} from '../../src/repositories/campaign.repository';

describe('Campaign Repository', () => {
  afterEach(async () => {
    await pool.query(`
      DELETE FROM campaigns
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
        name: 'Campanha Teste',
        description: 'Descrição da campanha teste',
        goal: '1000.00',
        amount_collected: '0.00',
        status: 'active',
      }),
    );
  });

  it('deve retornar todas as campanhas', async () => {
    await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-12-01'),
      new Date('2026-12-30'),
    );

    const campaigns = await getAllCampaigns(1, 10);

    expect(campaigns.length).toBeGreaterThan(0);

    expect(campaigns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Campanha Teste',
          description: 'Descrição da campanha teste',
          goal: '1000.00',
          amount_collected: '0.00',
          status: 'active',
        }),
      ]),
    );
  });

  it('deve buscar uma campanha pelo ID', async () => {
    const createdCampaign = await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-12-01'),
      new Date('2026-12-30'),
    );

    const campaign = await findCampaignById(createdCampaign.id);

    expect(campaign).toEqual(
      expect.objectContaining({
        id: createdCampaign.id,
        name: 'Campanha Teste',
        description: 'Descrição da campanha teste',
        goal: '1000.00',
        amount_collected: '0.00',
        status: 'active',
      }),
    );
  });

  it('deve atualizar uma campanha', async () => {
    const createdCampaign = await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-12-01'),
      new Date('2026-12-30'),
    );
    
    const updatedCampaign = await updateCampaign(
      createdCampaign.id,
      'Campanha Atualizada',
      'Descrição Atualizada',
      2000,
      new Date('2026-10-01'),
      new Date('2027-01-31'),
    );

    expect(updatedCampaign).toEqual(
      expect.objectContaining({
        id: createdCampaign.id,
        name: 'Campanha Atualizada',
        description: 'Descrição Atualizada',
        goal: '2000.00',
        status: 'active',
      }),
    );
  });

  it('deve remover ruma campanha logicamente', async () => {
    const createdCampaign = await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-12-01'),
      new Date('2026-12-30'),
    );

    const deletedCampaign = await deleteCampaign(createdCampaign.id);

    expect(deletedCampaign).toEqual(
      expect.objectContaining({
        id: createdCampaign.id,
        name: 'Campanha Teste',
      }),
    );

    expect(deletedCampaign.deleted_at).not.toBeNull();
  })
});
