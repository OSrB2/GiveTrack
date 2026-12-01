import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { pool } from '../../src/config/database';
import {
  createCampaign,
  findCampaignById,
  getAllCampaigns,
  updateCampaign,
  deleteCampaign,
  addCollectedAmount,
  closeExpiredCampaigns,
  closeCampaign
} from '../../src/repositories/campaign.repository';

describe('Campaign Repository', () => {
  afterEach(async () => {
    await pool.query(`
      DELETE FROM campaigns
      WHERE name LIKE 'Campanha%'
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

  it('deve somar o valor arrecadado e manter status active quando abaixo da meta', async () => {
    const createdCampaign = await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-10-01'),
      new Date('2027-01-31'),
    );

    const updatedCampaign = await addCollectedAmount(createdCampaign.id, 400);
      expect(updatedCampaign).toEqual(
        expect.objectContaining({
          id: createdCampaign.id,
          amount_collected: '400.00',
          status: 'active',
      }),
    );
  });

  it('deve atualizar status para goal_reached quando atingir ou ultrapassar a meta', async () => {
    const createdCampaign = await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-10-01'),
      new Date('2027-01-31'),
    );

    await addCollectedAmount(createdCampaign.id, 600);
    const updatedCampaign = await addCollectedAmount(createdCampaign.id, 400 );

    expect(updatedCampaign).toEqual(
      expect.objectContaining({
        id: createdCampaign.id,
        amount_collected: '1000.00',
        status: 'goal_reached',
      }),
    );
  });

  it('não deve alterar status para goal_reached se a campanha estiver closed', async () => {
    const createdCampaign = await createCampaign(
      'Campanha Teste',
      'Descrição da campanha teste',
      1000,
      new Date('2026-10-01'),
      new Date('2027-01-31'),
    );

    await pool.query(
      `UPDATE campaigns SET status = 'closed'::campaign_status WHERE id = $1`,
      [createdCampaign.id],
    );

    const updatedCampaign = await addCollectedAmount(createdCampaign.id, 600);

    expect(updatedCampaign).toEqual(
      expect.objectContaining({
        id: createdCampaign.id,
        amount_collected: '600.00',
        status: 'closed',
      }),
    );
  });

  it('deve encerrar todas as campanhas vencidas', async () => {
    const expiredCampaign = await createCampaign(
      'Campanha Vencida',
      'Descrição teste',
      1000,
      new Date('2025-01-01'),
      new Date('2025-01-10'), // já passou de CURRENT_DATE
    );

    const activeCampaign = await createCampaign(
      'Campanha Vigente',
      'Descrição teste',
      1000,
      new Date('2026-12-01'),
      new Date('2027-12-30'), // Ainda vigente
    );

    const closedList = await closeExpiredCampaigns();

    expect(closedList).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: expiredCampaign.id,
          status: 'closed',
        }),
      ]),
    );

    const stillActive = await findCampaignById(activeCampaign.id);
    expect(stillActive.status).toBe('active');
  });

  it('deve encerrar uma campanha específica pelo ID', async () => {
    const campaign = await createCampaign(
      'Campanha Ecerramento Pontual',
      'Descrição teste',
      1000,
      new Date('2026-12-01'),
      new Date('2026-12-30'),
    );

    const closed = await closeCampaign(campaign.id);

    expect(closed).toEqual(
      expect.objectContaining({
        id: campaign.id,
        status: 'closed',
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
