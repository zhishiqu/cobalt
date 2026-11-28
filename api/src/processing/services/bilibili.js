import { env, genericUserAgent } from "../../config.js";
import { getCookie } from "../cookie/manager.js";
import { resolveRedirectingURL } from "../url.js";

// TO-DO: higher quality downloads (currently requires an account)

const headers = {
    "user-agent": genericUserAgent,
    "referer": "https://www.bilibili.com/",
};

const fetchJSON = (url, extraHeaders) => fetch(url, {
    headers: { ...headers, ...extraHeaders },
})
    .then(r => r.json())
    .catch(() => {});

function getBest(content) {
    return content?.filter(v => v.baseUrl || v.url)
                .map(v => (v.baseUrl = v.baseUrl || v.url, v))
                .reduce((a, b) => a?.bandwidth > b?.bandwidth ? a : b);
}

function extractBestQuality(dashData) {
    const bestVideo = getBest(dashData.video),
          bestAudio = getBest(dashData.audio);

    if (!bestVideo || !bestAudio) return [];
    return [ bestVideo, bestAudio ];
}

async function com_download(id, partId) {
    // bilibili pages no longer embed play info, so we query the internal apis
    // directly. view expects `aid`, while playurl expects `avid`.
    const isAv = /^av\d+$/i.test(id);
    const viewParam = isAv ? `aid=${id.slice(2)}` : `bvid=${id}`;
    const playParam = isAv ? `avid=${id.slice(2)}` : `bvid=${id}`;

    // a logged-in cookie unlocks higher qualities (1080p+, 4k, etc.).
    // cookie is only sent to bilibili's api, never to the cdn.
    const cookie = getCookie('bilibili');
    const apiHeaders = cookie ? { cookie: cookie.toString() } : {};

    const view = await fetchJSON(
        `https://api.bilibili.com/x/web-interface/view?${viewParam}`,
        apiHeaders
    );

    if (!view) {
        return { error: "fetch.fail" };
    }

    if (view.code !== 0 || !view.data) {
        return { error: "fetch.empty" };
    }

    const { pages, duration } = view.data;
    const cid = partId ? pages?.[partId - 1]?.cid : pages?.[0]?.cid;

    if (!cid) {
        return { error: "fetch.empty" };
    }

    if (duration > env.durationLimit) {
        return { error: "content.too_long" };
    }

    const playurl = await fetchJSON(
        `https://api.bilibili.com/x/player/playurl?${playParam}&cid=${cid}`
        + '&fnval=4048&fnver=0&fourk=1&qn=127',
        apiHeaders
    );

    if (!playurl) {
        return { error: "fetch.fail" };
    }

    const dash = playurl.data?.dash;
    if (!dash) {
        return { error: "fetch.empty" };
    }

    const [ video, audio ] = extractBestQuality(dash);
    if (!video || !audio) {
        return { error: "fetch.empty" };
    }

    let filenameBase = `bilibili_${id}`;
    if (partId) {
        filenameBase += `_${partId}`;
    }

    return {
        urls: [video.baseUrl, audio.baseUrl],
        headers,
        audioFilename: `${filenameBase}_audio`,
        filename: `${filenameBase}_${video.width}x${video.height}.mp4`,
    };
}

async function tv_download(id) {
    const url = new URL(
        'https://api.bilibili.tv/intl/gateway/web/playurl'
        + '?s_locale=en_US&platform=web&qn=64&type=0&device=wap'
        + '&tf=0&spm_id=bstar-web.ugc-video-detail.0.0&from_spm_id='
    );

    url.searchParams.set('aid', id);

    const { data } = await fetch(url).then(a => a.json());
    if (!data?.playurl?.video) {
        return { error: "fetch.empty" };
    }

    const [ video, audio ] = extractBestQuality({
        video: data.playurl.video.map(s => s.video_resource)
                                 .filter(s => s.codecs.includes('avc1')),
        audio: data.playurl.audio_resource
    });

    if (!video || !audio) {
        return { error: "fetch.empty" };
    }

    if (video.duration > env.durationLimit * 1000) {
        return { error: "content.too_long" };
    }

    return {
        urls: [video.url, audio.url],
        audioFilename: `bilibili_tv_${id}_audio`,
        filename: `bilibili_tv_${id}.mp4`
    };
}

export default async function({ comId, tvId, comShortLink, partId }) {
    if (comShortLink) {
        const patternMatch = await resolveRedirectingURL(`https://b23.tv/${comShortLink}`);
        comId = patternMatch?.comId;
    }

    if (comId) {
        return com_download(comId, partId);
    } else if (tvId) {
        return tv_download(tvId);
    }

    return { error: "fetch.fail" };
}
