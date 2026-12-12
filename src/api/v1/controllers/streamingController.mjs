import * as titles from '../../../services/streaming/titles.mjs';
import * as terms from '../../../services/streaming/terms.mjs';
import * as plans from '../../../services/streaming/plans.mjs';
import * as periods from '../../../services/streaming/billingPeriods.mjs';
import * as settings from '../../../services/streaming/settings.mjs';
import * as uploads from '../../../services/streaming/uploads.mjs';
import * as playback from '../../../services/streaming/playback.mjs';
import * as comments from '../../../services/streaming/comments.mjs';
import * as people from '../../../services/streaming/people.mjs';

/**
 * Studio › Streaming and the catalogue stream.theartistry360.com and the app
 * read: titles, types, categories, content warnings, plans, the stream
 * site's home page and the ad settings; video uploads and playback.
 */

const created = (res, data) => res.status(201).json({ data });
const gone = (res) => res.status(204).end();

/* Cast & Crew (Studio) */
export const listPeople = async (req, res) => res.json({ data: await people.listPeople() });
export const createPerson = async (req, res) => created(res, await people.createPerson(req.body));
export const updatePerson = async (req, res) => res.json({ data: await people.updatePerson(req.params.id, req.body) });
export const deletePerson = async (req, res) => gone(res, await people.deletePerson(req.params.id));

/* Catalogue (public) */
export const listPublicTitles = async (req, res) => res.json({ data: await titles.listPublicTitles({ q: req.query.q }) });
export const getPublicTitle = async (req, res) => res.json({ data: await titles.getPublicTitle(req.params.id) });

/* Library (Studio) */
export const listTitles = async (req, res) => res.json({ data: await titles.listTitles() });
export const getTitle = async (req, res) => res.json({ data: await titles.getTitle(req.params.id) });
export const createTitle = async (req, res) => created(res, await titles.createTitle(req.body, req.admin));
export const updateTitle = async (req, res) => res.json({ data: await titles.updateTitle(req.params.id, req.body, req.admin) });
export const deleteTitle = async (req, res) => gone(res, await titles.deleteTitle(req.params.id));
export const removeTitleVideo = async (req, res) => res.json({ data: await titles.removeTitleVideo(req.params.id) });
export const setTrailer = async (req, res) => res.json({ data: await titles.setTrailerAutoplay(req.params.id, req.body.autoplay) });
export const removeTrailer = async (req, res) => res.json({ data: await titles.removeTrailer(req.params.id) });

/* Seasons and episodes (Studio); each answers with the whole title */
export const addSeason = async (req, res) => created(res, await titles.addSeason(req.params.id));
export const renameSeason = async (req, res) => res.json({ data: await titles.renameSeason(req.params.id, req.params.number, req.body.title) });
export const removeSeason = async (req, res) => res.json({ data: await titles.removeSeason(req.params.id, req.params.number) });
/** → { title, episodeId } */
export const addEpisode = async (req, res) => created(res, await titles.addEpisode(req.params.id, req.params.number, req.body));
export const updateEpisode = async (req, res) => res.json({ data: await titles.updateEpisode(req.params.id, req.params.episodeId, req.body) });
export const deleteEpisode = async (req, res) => res.json({ data: await titles.deleteEpisode(req.params.id, req.params.episodeId) });
export const removeEpisodeVideo = async (req, res) => res.json({ data: await titles.removeEpisodeVideo(req.params.id, req.params.episodeId) });

/* Types, categories, content warnings: `kind` is set by the route */
export const listTerms = (kind) => async (req, res) => res.json({ data: await terms.listTerms(kind) });
export const createTerm = (kind) => async (req, res) => created(res, await terms.createTerm(kind, req.body.name));
export const updateTerm = (kind) => async (req, res) => res.json({ data: await terms.updateTerm(kind, req.params.id, req.body.name) });
export const deleteTerm = (kind) => async (req, res) => gone(res, await terms.deleteTerm(kind, req.params.id));

/* Plans */
export const listPlans = async (req, res) => res.json({ data: await plans.listPlans() });
export const listAllPlans = async (req, res) => res.json({ data: await plans.listAllPlans() });
export const createPlan = async (req, res) => created(res, await plans.createPlan(req.body, req.admin));
export const updatePlan = async (req, res) => res.json({ data: await plans.updatePlan(req.params.id, req.body, req.admin) });
export const deletePlan = async (req, res) => gone(res, await plans.deletePlan(req.params.id, req.admin));

/* Billing periods */
export const listPeriods = async (req, res) => res.json({ data: await periods.listPeriods() });
export const createPeriod = async (req, res) => created(res, await periods.createPeriod(req.body, req.admin));
export const updatePeriod = async (req, res) => res.json({ data: await periods.updatePeriod(req.params.id, req.body, req.admin) });
export const deletePeriod = async (req, res) => gone(res, await periods.deletePeriod(req.params.id, req.admin));
export const listSubscribers = async (req, res) => res.json({ data: await plans.listSubscribers() });

/* Settings documents */
export const getStreamSite = async (req, res) => res.json({ data: await settings.getStreamSite() });
export const updateStreamSite = async (req, res) => res.json({ data: await settings.updateStreamSite(req.body) });
export const getAds = async (req, res) => res.json({ data: await settings.getAds() });
export const getPublicAds = async (req, res) => res.json({ data: await settings.getPublicAds() });
export const updateAds = async (req, res) => res.json({ data: await settings.updateAds(req.body) });

/* Uploads (Studio): the file goes straight to Spaces */
export const startUpload = async (req, res) => created(res, await uploads.startUpload(req.body, req.admin));
export const signParts = async (req, res) => res.json({ data: await uploads.signParts(req.params.assetId, req.body.partNumbers) });
export const completeUpload = async (req, res) => res.json({ data: await uploads.completeUpload(req.params.assetId) });
export const abortUpload = async (req, res) => gone(res, await uploads.abortUpload(req.params.assetId, req.body));
export const getUpload = async (req, res) => res.json({ data: await uploads.getUpload(req.params.assetId) });

/* Playback */
export const startPlayback = async (req, res) => res.json({ data: await playback.startPlayback(req.body, { member: req.member }) });
export const previewPlayback = async (req, res) => res.json({ data: await playback.startPlayback(req.body, { admin: req.admin }) });

// The player may be on another site (stream.theartistry360.com, the app's web view), and Safari's own player loads without CORS.
const playHeaders = (res, type, cache) => res.set({ 'Content-Type': type, 'Cache-Control': cache, 'Cross-Origin-Resource-Policy': 'cross-origin' });
const PLAYLIST = 'application/vnd.apple.mpegurl';
export const masterPlaylist = async (req, res) => playHeaders(res, PLAYLIST, 'private, max-age=300').send(await playback.masterPlaylist(req.params.token));
export const renditionPlaylist = async (req, res) => playHeaders(res, PLAYLIST, 'private, max-age=300').send(await playback.renditionPlaylist(req.params.token, req.params.rendition));
export const playbackKey = async (req, res) => playHeaders(res, 'application/octet-stream', 'private, no-store').send(await playback.playbackKey(req.params.token));

/* Comments: public to read, a member's to write */
export const listComments = async (req, res) => res.json({ data: await comments.listComments(req.params.id) });
export const postComment = async (req, res) => created(res, await comments.postComment(req.member, req.params.id, req.body));
export const deleteComment = async (req, res) => gone(res, await comments.deleteOwnComment(req.member.id, req.params.id, req.params.cid));
export const likeComment = async (req, res) => res.json({ data: await comments.toggleLike(req.member.id, req.params.id, req.params.cid) });
export const reportComment = async (req, res) => res.json({ data: await comments.reportComment(req.member.id, req.params.id, req.params.cid) });

/* Comments (Studio, Content Manager) */
export const studioComments = async (req, res) => res.json({ data: await comments.listForStudio(req.query) });
export const hideComment = async (req, res) => res.json({ data: await comments.setHidden(req.params.cid, req.body.hidden) });
export const studioDeleteComment = async (req, res) => gone(res, await comments.deleteForStudio(req.params.cid));

/* Captions (Content Manager) */
export const setCaptions = async (req, res) => res.json({ data: await titles.setCaptions({ titleId: req.params.id, episodeId: req.params.episodeId }, req.params.lang, req.body) });
export const removeCaptions = async (req, res) => res.json({ data: await titles.removeCaptions({ titleId: req.params.id, episodeId: req.params.episodeId }, req.params.lang) });
