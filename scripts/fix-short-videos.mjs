/**
 * Finds streaming videos whose encode came out shorter than the upload, and
 * with --fix encodes them again from the original kept in Spaces (no need to
 * upload again). Before the encoder reconnected to Spaces, a connection
 * dropped mid-encode ended the video early while the encode still "worked".
 *
 *   yarn videos:check          list the short ones
 *   yarn videos:check --fix    encode them again, one at a time
 *
 * Run --fix where ffmpeg is installed (the server that runs the encodes).
 * Each video keeps playing as it was while its new encode is made.
 */
import prisma from '../src/utils/db.mjs';
import * as spaces from '../src/services/storage/spaces.mjs';
import { assetPrefix } from '../src/services/streaming/assets.mjs';
import { encodeAsset } from '../src/services/streaming/encoder.mjs';

const SEGMENT_SECONDS = 6;
const fix = process.argv.includes('--fix');

if (!spaces.isConfigured()) {
    console.error('Set SPACES_REGION, SPACES_BUCKET, SPACES_KEY and SPACES_SECRET in .env first.');
    process.exit(1);
}

const seconds = (playlist) => [...playlist.matchAll(/^#EXTINF:([\d.]+)/gm)].reduce((sum, m) => sum + Number(m[1]), 0);
const clock = (s) => `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s`;

/** The shortest size of this video, in seconds (each size is checked). */
const encodedLength = async (asset) => {
    const lengths = await Promise.all((asset.renditions ?? []).map(async (r) => seconds(await spaces.getText(`${assetPrefix(asset.id)}${r.name}/index.m3u8`))));
    return lengths.length ? Math.min(...lengths) : 0;
};

const assets = await prisma.videoAsset.findMany({ where: { status: 'ready' }, select: { id: true, kind: true, fileName: true, titleId: true, duration: true, renditions: true } });
const short = [];
for (const asset of assets) {
    try {
        const encoded = await encodedLength(asset);
        if (encoded < asset.duration - SEGMENT_SECONDS) {
            short.push(asset);
            console.log(`SHORT  ${asset.id}  ${asset.kind}  "${asset.fileName}"  plays ${clock(encoded)} of ${clock(asset.duration)}`);
        }
    } catch (error) {
        console.error(`?      ${asset.id}  "${asset.fileName}": couldn't read its playlists (${error.message})`);
    }
}
console.log(`\n${short.length} of ${assets.length} ready videos are cut short.`);

if (fix && short.length) {
    for (const asset of short) {
        console.log(`\nEncoding "${asset.fileName}" (${asset.id}) again…`);
        try {
            await encodeAsset(asset.id, { again: true, onProgress: (p) => process.stdout.write(`\r  ${p}%`) });
            const fresh = await prisma.videoAsset.findUnique({ where: { id: asset.id } });
            console.log(fresh ? `\r  done: plays ${clock(await encodedLength(fresh))} of ${clock(fresh.duration)}` : '\r  removed while encoding, skipped');
        } catch (error) {
            console.error(`\r  failed: ${error.message}`);
        }
    }
} else if (short.length) {
    console.log('Run again with --fix to encode them again.');
}
process.exit(0);
