import prisma from '../../utils/db.mjs';

/**
 * What payments add up to, for the voting views and the organiser portal.
 * Only completed orders count: pending and failed payments earn nothing.
 * Kept apart from orders.mjs so the campaign views can read it without a
 * circular import.
 */

const empty = () => ({ votesUGX: 0, vipUGX: 0, registrationUGX: 0, orders: 0, vipVoters: 0, paidVotes: 0, registrations: 0 });

// What organisers share in: votes and VIP passes. Registration fees (client docs/21) are The Artistry360's own.
const VOTE_KINDS = ['votes', 'vip'];

/**
 * Revenue per campaign. `orders` counts vote and VIP payments; registration
 * fees are apart (`registrationUGX`, `registrations`), so nothing an organiser
 * is shown or paid from includes them.
 * @param {string[]} campaignIds
 * @returns {Promise<Map<string, { votesUGX: number, vipUGX: number, registrationUGX: number, orders: number, vipVoters: number, paidVotes: number, registrations: number }>>}
 */
export const revenueByCampaign = async (campaignIds) => {
    const out = new Map(campaignIds.map((id) => [id, empty()]));
    if (!campaignIds.length) return out;
    const rows = await prisma.paymentOrder.groupBy({
        by: ['campaignId', 'kind'],
        where: { module: 'voting', status: 'completed', campaignId: { in: campaignIds } },
        _sum: { amountUGX: true, votes: true },
        _count: { _all: true },
    });
    for (const r of rows) {
        const t = out.get(r.campaignId);
        if (!t) continue;
        if (r.kind === 'registration') {
            t.registrationUGX += r._sum.amountUGX ?? 0;
            t.registrations += r._count._all;
            continue;
        }
        t.orders += r._count._all;
        if (r.kind === 'vip') {
            t.vipUGX += r._sum.amountUGX ?? 0;
            t.vipVoters += r._count._all;
        } else {
            t.votesUGX += r._sum.amountUGX ?? 0;
            t.paidVotes += r._sum.votes ?? 0;
        }
    }
    return out;
};

/** Voting payments still waiting for PesaPal. */
export const pendingVotingPayments = () => prisma.paymentOrder.count({ where: { module: 'voting', status: 'pending' } });

/** Whether anyone has paid, or started paying, for a campaign: such a campaign can't be deleted. */
export const campaignHasOrders = async (campaignId) => Boolean(await prisma.paymentOrder.count({ where: { campaignId, status: { in: ['pending', 'completed', 'reversed'] } } }));

/**
 * Completed vote and VIP orders for some campaigns, newest first: what an
 * organiser sees (registration fees aren't theirs). No payer details are kept, so none are returned.
 */
export const completedOrdersFor = (campaignIds) =>
    prisma.paymentOrder.findMany({ where: { module: 'voting', status: 'completed', kind: { in: VOTE_KINDS }, campaignId: { in: campaignIds } }, orderBy: { createdAt: 'desc' } });
