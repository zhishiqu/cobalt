import { request } from "undici";

import { env, genericUserAgent } from "../../config.js";
import { services } from "../service-config.js";

const mediaHosts = new Set(["finder.video.qq.com", "findervod.video.qq.com"]);
const mediaTypes = new Set(["", "video/mp4", "application/mp4", "application/octet-stream", "binary/octet-stream"]);
const mediaRedirects = new Set([301, 302, 303, 307, 308]);
const mediaHeaders = { "user-agent": genericUserAgent };

export function isWeixinMediaResponse({ statusCode, headers }) {
    const contentType = String(headers["content-type"] ?? "").split(";", 1)[0].trim().toLowerCase();
    const encryption = headers["x-encflag"];
    return (statusCode === 200 || statusCode === 206)
        && mediaTypes.has(contentType)
        && (encryption === undefined || encryption === "0");
}

function mediaURL(value, base) {
    if (typeof value !== "string" || !URL.canParse(value, base)) return;

    const url = new URL(value, base);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return;
    if (mediaHosts.has(url.hostname) || env.wechatChannelsMediaHosts.includes(url.hostname)) {
        return url;
    }
}

async function resolveMp4(value, signal) {
    let url = mediaURL(value);
    for (let hops = 0; url && hops <= 3; hops++) {
        const response = await request(url, {
            headers: { ...mediaHeaders, range: "bytes=0-15" },
            maxRedirections: 0,
            signal,
        });

        try {
            if (mediaRedirects.has(response.statusCode)) {
                url = mediaURL(response.headers.location, url);
                continue;
            }
            if (!isWeixinMediaResponse(response)) return;

            // The CDN can return an image or encrypted data behind an extensionless URL.
            const prefix = Buffer.alloc(8);
            let offset = 0;
            for await (const chunk of response.body) {
                offset += chunk.copy(prefix, offset);
                if (offset === prefix.length) {
                    return prefix.toString("ascii", 4) === "ftyp" ? url.href : undefined;
                }
            }
            return;
        } finally {
            response.body.on("error", () => {}).destroy();
        }
    }
}

export default async function({ id }) {
    const resolverURL = env.wechatChannelsResolverURL;
    if (!resolverURL) return { error: "service.disabled" };

    // The web client has a 20-second deadline for the entire request.
    const signal = AbortSignal.timeout(18000);
    const shareURL = "https://" + services.weixin.hostname + "/sph/" + id;
    const endpoint = new URL(resolverURL);
    endpoint.searchParams.set("url", shareURL);

    let payload;
    try {
        const response = await request(endpoint, { signal, maxRedirections: 0 });
        if (response.statusCode !== 200 && response.statusCode !== 400) {
            response.body.on("error", () => {}).destroy();
            return { error: response.statusCode === 429 ? "fetch.rate" : "fetch.fail" };
        }
        payload = await response.body.json();
        if (response.statusCode === 400) {
            return { error: payload?.error_code === "WECHAT_CHANNELS_COOKIE_REQUIRED"
                ? "weixin.resolver_login_required"
                : "fetch.fail" };
        }
    } catch {
        return { error: "fetch.fail" };
    }

    const code = payload?.retcode ?? payload?.code;
    if (code !== 200 && code !== 0) {
        return { error: "fetch.fail" };
    }

    const feed = (payload.data?.data ?? payload.data)?.feedInfo;
    const candidates = code === 200
        ? [payload.data?.video_url]
        : [feed?.h264VideoInfo?.videoUrl, feed?.videoUrl];

    for (const candidate of new Set(candidates)) {
        const url = await resolveMp4(candidate, signal).catch(() => undefined);
        if (url) {
            const filename = "weixin_" + id;
            return {
                urls: url,
                headers: mediaHeaders,
                filename: filename + ".mp4",
                audioFilename: filename + "_audio",
            };
        }
    }

    return { error: "content.video.unavailable" };
}
