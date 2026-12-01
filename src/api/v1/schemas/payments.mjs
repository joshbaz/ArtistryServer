import { z } from 'zod';
import { objectId, text } from './common.mjs';
import { key } from './streaming.mjs';
import { MAX_VOTES } from '../../../services/payments/orders.mjs';

const voteCount = `Choose between 1 and ${MAX_VOTES.toLocaleString('en')} votes.`;

/**
 * POST payments/orders. Bought votes or a registration fee (anyone), a VIP pass (the signed-in
 * voter it's for), or on the stream site a plan or a pay-per-view title (the
 * signed-in member). The price is always the server's.
 */
export const createOrderBody = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal('votes'),
        campaignId: objectId,
        participantId: objectId,
        votes: z.coerce.number({ error: voteCount }).int(voteCount).min(1, voteCount).max(MAX_VOTES, voteCount),
    }),
    z.object({ kind: z.literal('vip'), campaignId: objectId, participantId: objectId }),
    // A contestant's registration fee (client docs/21): anyone, no sign-in. The fee is the campaign's.
    z.object({ kind: z.literal('registration'), campaignId: objectId, participantId: objectId }),
    z.object({ kind: z.literal('subscription'), planId: key }),
    // Tickets: no sign-in. The price comes from the stored ticket types; the phone is checked, then not kept.
    z.object({
        kind: z.literal('ticket'),
        eventId: key,
        items: z.array(z.object({ ticketTypeId: key, qty: z.coerce.number().int('Whole tickets only.').min(0).max(20), accessCode: z.string().trim().max(40).optional() })).min(1).max(20),
        buyer: z.object({
            name: text(80).pipe(z.string().min(2, 'Enter your name.')),
            email: z.email('Check your email address.').max(200),
            phone: z.string().trim().min(7, 'Enter your phone number.').max(20, 'Check your phone number.'),
        }),
        answers: z.record(z.string().max(60), z.string().max(240)).optional(),
    }),
    // expectedPriceUGX: the price the page showed; a different price now is 409 price_changed.
    z.object({ kind: z.literal('ppv'), titleId: key, expectedPriceUGX: z.coerce.number().int().min(0).max(10_000_000).optional() }),
], { error: 'Choose what to pay for.' });

export const referenceParam = z.object({ reference: z.string().regex(/^A360-[A-Z0-9]+-[A-F0-9]{6}$/) });

/** GET payments/orders (Studio) */
export const listOrdersQuery = z.object({ module: z.enum(['voting', 'streaming'], { error: 'Name the module: voting or streaming.' }) });

/** PesaPal's IPN, as query (GET) or body (POST). Unknown fields are dropped. */
export const ipnFields = z.object({
    OrderTrackingId: z.string().max(100).optional(),
    OrderMerchantReference: z.string().max(100).optional(),
    OrderNotificationType: z.string().max(40).optional(),
});

/** PUT payments/maintenance/rates (Super Admin) */
export const ratesBody = z.object({
    pesapalPercent: z.number().min(0).max(20),
    maintenancePercent: z.number().min(0).max(50),
    payoutThresholdUGX: z.number().int().min(0).max(1_000_000_000),
});

/** POST payments/maintenance/payouts: what was sent by hand, and its reference. No account numbers. */
export const maintenancePayoutBody = z.object({
    amountUGX: z.number().int().min(1, 'Enter the amount sent.'),
    method: z.enum(['MTN MoMo', 'Airtel Money', 'Bank transfer'], { error: 'Choose how it was sent.' }),
    reference: z.string().trim().min(3, 'Enter the transaction reference.').max(80),
    note: z.string().trim().max(300).optional(),
    paidAt: z.iso.date().optional(),
});
