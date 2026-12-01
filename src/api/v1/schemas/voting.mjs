import { z } from 'zod';
import { imageField, objectId, text } from './common.mjs';
import { youtubeId } from '../../../utils/youtube.mjs';

// The date rules (both set before publishing, closing on or after opening) need the stored campaign,
// so services/voting/campaigns.mjs checks them.
const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Use a date like 2026-11-30.');
// A 24-hour time, Kampala; empty or null for the default (opens 00:00, closes 23:59:59).
export const timeOfDay = z
    .string()
    .regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/, 'Use a time like 18:30.')
    .transform((v) => v || null)
    .nullable();
const wholeAboveZero = z.coerce.number({ error: 'Prices and VIP votes must be whole numbers above 0.' }).int('Prices and VIP votes must be whole numbers above 0.').min(1, 'Prices and VIP votes must be whole numbers above 0.').max(100_000_000);

// The registration fee (client docs/21): null or a whole number of shillings; 0 means no fee, so it's stored as null.
const feeMessage = 'The registration fee must be a whole number of shillings, or empty for none.';
const registrationFee = z
    .union([z.null(), z.literal(''), z.number({ error: feeMessage }).int(feeMessage).min(0, feeMessage).max(100_000_000, feeMessage)], { error: feeMessage })
    .transform((v) => (v ? v : null));

const campaignFields = {
    title: text(140).pipe(z.string().min(1, 'Give the campaign a title.')),
    description: text(2000),
    startDate: day,
    endDate: day,
    startTime: timeOfDay,
    endTime: timeOfDay,
    image: imageField('The cover'),
    category: text(60),
    organizer: text(120),
    organizerBadge: z.enum(['official', 'verified']),
    featured: z.boolean(),
    votePriceUGX: wholeAboveZero,
    vipPriceUGX: wholeAboveZero,
    vipDailyVotes: wholeAboveZero,
    vipTicketPerk: text(200),
    registrationFeeUGX: registrationFee,
    winner: text(120).optional(),
    logo: imageField('The logo'),
    prize: text(500),
    rules: text(4000),
};

/** POST voting/studio/campaigns. A new campaign is always a draft, whatever is sent. */
export const createCampaignBody = z.object({
    ...campaignFields,
    description: campaignFields.description.default(''),
    startDate: day.default(''),
    endDate: day.default(''),
    startTime: timeOfDay.default(null),
    endTime: timeOfDay.default(null),
    image: campaignFields.image.default(''),
    category: campaignFields.category.default(''),
    organizer: campaignFields.organizer.default('The Artistry360'),
    organizerBadge: campaignFields.organizerBadge.default('official'),
    featured: campaignFields.featured.default(false),
    vipTicketPerk: campaignFields.vipTicketPerk.default(''),
    registrationFeeUGX: registrationFee.default(null),
    logo: campaignFields.logo.default(''),
    prize: campaignFields.prize.default(''),
    rules: campaignFields.rules.default(''),
    // The organiser request it was set up for (Studio › Voting › Requests).
    requestId: objectId.optional(),
});

/** PATCH voting/studio/campaigns/:id: any of the fields, plus publishing. Unknown fields are dropped. */
export const updateCampaignBody = z.object({
    ...campaignFields,
    publishStatus: z.enum(['draft', 'published']),
}).partial();

export const closeBody = z.object({ closed: z.boolean({ error: 'Say whether voting should be closed.' }) });

export const takeDownBody = z.object({
    reason: text(500).pipe(z.string().min(1, 'Say why, so the organiser knows what to fix.')),
});

const contestantFields = {
    fullName: text(120).pipe(z.string().min(1, "Enter the contestant's name.")),
    number: z.coerce.number().int('Use a whole number.').min(1, 'Numbers start at 1.').max(100_000),
    photo: imageField('The photo'),
    bio: text(1000),
    // The audition video: an https YouTube link, or "" / null to clear it. Stored as given; the id is read from it.
    auditionUrl: z
        .union([z.null(), z.string().trim().max(500)])
        .transform((v) => v || null)
        .refine((v) => v === null || Boolean(youtubeId(v)), 'The audition video must be a YouTube link (youtube.com/watch?v=… or youtu.be/…).'),
};

export const createContestantBody = z.object({
    ...contestantFields,
    number: contestantFields.number.optional(),
    photo: contestantFields.photo.default(''),
    bio: contestantFields.bio.default(''),
    auditionUrl: contestantFields.auditionUrl.optional(),
});

export const updateContestantBody = z.object(contestantFields).partial();

/** POST /voting/campaigns/:id/votes: the free vote, for one contestant. */
export const freeVoteBody = z.object({ participantId: objectId });

/** The device the free vote comes from (X-Device-Id): an id the page or the app keeps for itself. */
export const deviceHeader = z.string().regex(/^[\w-]{16,128}$/);

/** GET /voting/studio/campaigns/:id/votes: a page of the vote list, newest first. */
export const voteLedgerQuery = z.object({
    type: z.enum(['free', 'vipDaily', 'bought', 'vipInstant']).optional(),
    participantId: objectId.optional(),
    // One voter's votes (a VIP pass's history).
    memberId: objectId.optional(),
    // The previous page's `next`.
    before: z.iso.datetime().optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
});

/** POST /voting/studio/vip-passes/:id/email: an optional note from the team, shown above the pass. */
export const vipEmailBody = z.object({ note: z.string().trim().max(1000).optional() });
