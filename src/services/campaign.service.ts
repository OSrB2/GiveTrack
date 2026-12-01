import { AppError } from "../errors/app-error.js";
import { closeExpiredCampaigns, countCampaigns, createCampaign, deleteCampaign, findCampaignById, getAllCampaigns, updateCampaign, updateCampaignStatus } from "../repositories/campaign.repository.js";

export type CampaingStatus = 'active' | 'goal_reached' | 'closed';

function isExpired(endDate: Date | string): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const endStr =
    endDate instanceof Date
      ? endDate.toISOString().slice(0, 10)
      : String(endDate).slice(0, 10);
  
  return endStr < todayStr;
}

async function checkAndCloseIfExpired(campaign: any) {
  if (campaign && campaign.sstatus != 'closed' && isExpired(campaign.end_date)) {
    const closed = await updateCampaignStatus(campaign.id, 'closed');
    return closed ?? campaign;
  }
  return campaign;
}

export async function createCampaignService(
  name: string,
  description: string,
  goal: number,
  start_date: Date,
  end_date: Date,
) {
  if (goal <= 0) {
    throw new AppError('O valor-alvo deve ser maior que zero.', 400);
  }

  if (end_date <= start_date) {
    throw new AppError('A data de término deve ser posterior à data de início', 400);
  }

  return createCampaign(name, description, goal, start_date, end_date);
}

export async function findAllCampaignsService(
  page: number,
  limit: number,
  name?: string,
  status?: CampaingStatus,
) {
  const campaigns = await getAllCampaigns(page, limit, name, status);
  const total = await countCampaigns(name, status);

  const syncedCampaign = name
    ? await Promise.all(campaigns.map(checkAndCloseIfExpired))
    : campaigns;
  
  return { campaigns: syncedCampaign, total };
}

export async function findCampaignByIdService(id: string) {
  const existingCampaign = await findCampaignById(id);

  if (!existingCampaign) {
    throw new AppError('Campanha não encontrada.', 404);
  }

  return checkAndCloseIfExpired(existingCampaign);
}

export async function updateCampaignService(
  id: string,
  data: {
    name?: string;
    description?: string;
    goal?: number;
    start_date?: Date;
    end_date?: Date;
    status?: CampaingStatus; // Reabertura expícita
  }
) {
  const existingCampaign = await findCampaignById(id);

  if (!existingCampaign) {
    throw new AppError('Campanha não encontrada.', 404);
  }

  const name = data.name ?? existingCampaign.name;
  const description = data.description ?? existingCampaign.description;
  const goal = data.goal ?? Number(existingCampaign.goal);
  const start_date = data.start_date ?? new Date(existingCampaign.start_date);
  const end_date = data.end_date ?? new Date(existingCampaign.end_date);

  if (goal <= 0) {
    throw new AppError('O valor-alvo deve ser maior que zero.', 400);
  }

  if (end_date <= start_date) {
    throw new AppError('A data de término deve ser posterior à data de início', 400);
  }

  const updated = await updateCampaign(
    id,
    name,
    description,
    goal,
    start_date,
    end_date,
  );

  let nextStatus: CampaingStatus = data.status ?? existingCampaign.status;

  if (nextStatus === 'active' && Number(updated.amount_collected) >= goal) {
    nextStatus = 'goal_reached';
  }

  if (nextStatus !== updated.status) {
    return updateCampaignStatus(id, nextStatus);
  }

  return updated;
}

export async function deleteCampaignService(
  id: string,
  hasDonations = false, // conectar com countDonationsByCampaignId quando donations existir
) {
  const existingCampaign = await findCampaignById(id);

  if (!existingCampaign) {
    throw new AppError('Campanha não encontrada.', 400);
  }

  if (hasDonations) {
    throw new AppError('Não é possível remover uma campanha que possui doações associadas.', 400);
  }

  return deleteCampaign(id);
}

export async function closeExpiredCampaignsService() {
  return closeExpiredCampaigns();
}