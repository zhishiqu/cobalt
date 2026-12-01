import { getGlobalDispatcher, MockAgent, setGlobalDispatcher } from "undici";

import { env } from "../../config.js";

export function mockWeixinProvider() {
    const previousDispatcher = getGlobalDispatcher();
    const previousEnv = {
        enabledServices: env.enabledServices,
        wechatChannelsResolverURL: env.wechatChannelsResolverURL,
    };
    const mock = new MockAgent();
    mock.disableNetConnect();

    const origin = "http://resolver.test:8051";
    const resolver = mock.get(origin);
    const endpoint = "/api/v1/parse";
    const mediaURL = "https://finder.video.qq.com/cobalt-fixture-redirect";
    const intercept = (id) => resolver.intercept({
        path: endpoint + "?" + new URLSearchParams({ url: "https://weixin.qq.com/sph/" + id }),
    });

    intercept("CobaltVideo").reply(200, {
        retcode: 200,
        succ: true,
        data: { video_url: mediaURL },
    }).persist();
    intercept("CobaltLegacy").reply(200, {
        code: 0,
        data: { data: { feedInfo: { videoUrl: mediaURL } } },
    });
    intercept("CobaltGallery").reply(200, {
        retcode: 200,
        succ: true,
        data: { video_url: null, image_list: [mediaURL] },
    });
    intercept("CobaltAuth").reply(400, {
        retcode: 400,
        succ: false,
        error_code: "WECHAT_CHANNELS_COOKIE_REQUIRED",
    });

    const cdn = mock.get("https://finder.video.qq.com");
    cdn.intercept({
        path: "/cobalt-fixture-redirect",
        headers: { range: "bytes=0-15" },
    }).reply(302, "", { headers: { location: "/cobalt-fixture" } }).persist();
    cdn.intercept({
        path: "/cobalt-fixture",
        headers: { range: "bytes=0-15" },
    }).reply(206, Buffer.from("00000018667479706d70343200000000", "hex"), {
        headers: { "content-type": "video/mp4" },
    }).persist();

    Object.assign(env, {
        enabledServices: new Set(env.enabledServices).add("weixin"),
        wechatChannelsResolverURL: origin + endpoint,
    });
    setGlobalDispatcher(mock);

    return async () => {
        setGlobalDispatcher(previousDispatcher);
        Object.assign(env, previousEnv);
        await mock.close();
    };
}
