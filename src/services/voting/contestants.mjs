import prisma from '../../utils/db.mjs';
import { AppError } from '../../utils/AppError.js';
import { invalidateSite } from '../../utils/sockets.js';
import { assertCampaign, toStudioContestant } from './campaigns.mjs';
import { dropFiles, storeImages } from '../streaming/media.mjs';

/**
 * A campaign's contestants, edited in the Studio. Their numbers are unique
 * within the campaign, and a contestant with votes can't be removed, so a
 * result always adds up.
 */

const notFound = () => new AppError('Contestant not found.', 404);
const numberTaken = (n) => new AppError(`Number ${n} is already taken in this campaign.`, 409, { code: 'number_taken' });

// Two people adding at once can both pick the same next number; the unique index refuses the second.
const saving = async (number, write) => {
    try {
        return await write();
    } catch (error) {
        if (error.code === 'P2002') throw numberTaken(number);
        throw error;
    }
};

/**
 * Contestants in number order, for the Studio: with their audition link and
 * whether their registration fee is paid (the organiser portal leaves those out).
 */
export const listContestants = async (campaignId) => {
    await assertCampaign(campaignId);
    const rows = await prisma.contestant.findMany({ where: { campaignId }, orderBy: { number: 'asc' } });
    return rows.map(toStudioContestant);
};

export const createContestant = async (campaignId, { number, ...data }) => {
    await assertCampaign(campaignId);
    const last = await prisma.contestant.findFirst({ where: { campaignId }, orderBy: { number: 'desc' }, select: { number: true } });
    const next = number ?? (last?.number ?? 0) + 1;
    await storeImages(data, ['photo']);
    const row = await saving(next, () => prisma.contestant.create({ data: { ...data, campaignId, number: next } }));
    invalidateSite('campaigns', { id: campaignId });
    return toStudioContestant(row);
};

export const updateContestant = async (id, patch) => {
    const current = await prisma.contestant.findUnique({ where: { id } });
    if (!current) throw notFound();
    const data = await storeImages({ ...patch }, ['photo']);
    const row = await saving(patch.number, () => prisma.contestant.update({ where: { id }, data }));
    if (current.photo !== row.photo) dropFiles([current.photo]);
    invalidateSite('campaigns', { id: current.campaignId });
    return toStudioContestant(row);
};

export const deleteContestant = async (id) => {
    const current = await prisma.contestant.findUnique({ where: { id } });
    // Already gone: nothing to do.
    if (!current) return;
    if (current.importedVotes + current.platformVotes > 0) throw new AppError("This contestant has votes, so they can't be removed.", 409);
    // Their payment would point at nobody, and it's the client's record of who registered.
    if (current.registrationPaidAt) throw new AppError("This contestant's registration fee is paid, so they can't be removed.", 409);
    await prisma.contestant.delete({ where: { id } });
    dropFiles([current.photo]);
    invalidateSite('campaigns', { id: current.campaignId });
};

/**
 * Several at once (an organiser's pasted list or CSV), numbered after the
 * last one. The rows are already validated, so either all are added or none.
 * @param {string} campaignId
 * @param {{ fullName: string, photo: string, bio: string }[]} rows
 */
export const addContestants = async (campaignId, rows) => {
    await assertCampaign(campaignId);
    const last = await prisma.contestant.findFirst({ where: { campaignId }, orderBy: { number: 'desc' }, select: { number: true } });
    const start = (last?.number ?? 0) + 1;
    // Uploaded first: a failed upload adds nobody (the rows are all or nothing).
    rows = await Promise.all(rows.map((row) => storeImages({ ...row }, ['photo'])));
    const created = await saving(start, () =>
        prisma.$transaction(rows.map((row, i) => prisma.contestant.create({ data: { ...row, campaignId, number: start + i } }))),
    );
    invalidateSite('campaigns', { id: campaignId });
    return created.map(toStudioContestant);
};

/**
 * Swap numbers with the neighbour above (-1) or below (+1); the ballot order
 * follows. Returns the campaign's contestants in their new order.
 * @param {string} id
 * @param {-1 | 1} step
 */
export const moveContestant = async (id, step) => {
    const row = await prisma.contestant.findUnique({ where: { id } });
    if (!row) throw notFound();
    const other = await prisma.contestant.findFirst({
        where: { campaignId: row.campaignId, number: step < 0 ? { lt: row.number } : { gt: row.number } },
        orderBy: { number: step < 0 ? 'desc' : 'asc' },
    });
    if (other) {
        // Through a free number, so the unique (campaign, number) index never sees two at once.
        await prisma.$transaction([
            prisma.contestant.update({ where: { id: row.id }, data: { number: -row.number } }),
            prisma.contestant.update({ where: { id: other.id }, data: { number: row.number } }),
            prisma.contestant.update({ where: { id: row.id }, data: { number: other.number } }),
        ]);
        invalidateSite('campaigns', { id: row.campaignId });
    }
    const rows = await prisma.contestant.findMany({ where: { campaignId: row.campaignId }, orderBy: { number: 'asc' } });
    return rows.map(toStudioContestant);
};

/** A contestant's campaign id, for ownership checks. */
export const campaignOfContestant = async (id) => {
    const row = await prisma.contestant.findUnique({ where: { id }, select: { campaignId: true } });
    if (!row) throw notFound();
    return row.campaignId;
};
