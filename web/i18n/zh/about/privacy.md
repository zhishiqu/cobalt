<script lang="ts">
    import env from "$lib/env";
    import { t } from "$lib/i18n/translations";

    import SectionHeading from "$components/misc/SectionHeading.svelte";
</script>

<section id="general">
<SectionHeading
    title={$t("about.heading.general")}
    sectionId="general"
/>

cobalt 的隐私政策很简单：我们不会收集或存储关于你的任何信息。
你所做的事只关乎你自己，与我们也与他人无关。

这些条款仅适用于使用官方 cobalt 实例的情况。
在其他情况下，你可能需要联系实例托管者以获取准确信息。
</section>

<section id="local">
<SectionHeading
    title={$t("about.heading.local")}
    sectionId="local"
/>

使用设备端处理的工具可离线、在本地运行，
且绝不会将任何处理后的数据发送到任何地方。
在适用的情况下，它们会被明确标示。
</section>

<section id="saving">
<SectionHeading
    title={$t("about.heading.saving")}
    sectionId="saving"
/>

使用保存功能时，cobalt 可能需要代理或重新封装/转码文件。
如果是这样，会为此目的创建一个临时隧道，
并会保存关于媒体的最少必要信息 90 秒。

在未修改的官方 cobalt 实例上，
**所有隧道数据都使用只有最终用户才能访问的密钥进行加密**。

加密的隧道数据可能包括：
- 来源服务的名称。
- 媒体文件的原始 URL。
- 用于区分不同类型处理的内部参数。
- 最少的文件元数据（生成的文件名、标题、作者、创作年份、版权信息）。
- 关于原始请求的最少信息，用于在隧道传输过程中 URL 失效时使用。

这些数据会在 90 秒后从服务器内存中被不可逆地清除。
只要 cobalt 的源代码未被修改，任何人都无法访问缓存的隧道数据，即使是实例所有者也不例外。

隧道中的媒体数据绝不会被存储/缓存在任何地方。
一切都实时处理，即使在重新封装和转码期间也是如此。
cobalt 隧道的作用类似于匿名代理。

如果你的设备支持本地处理，
那么加密的隧道信息包含的内容会少得多，因为它会被返回给客户端。

请查看[ github 上的相关源代码](https://github.com/imputnet/cobalt/tree/main/api/src/stream)
以进一步了解其工作原理。
</section>

<section id="encryption">
<SectionHeading
    title={$t("about.heading.encryption")}
    sectionId="encryption"
/>

临时存储的隧道数据使用 AES-256 标准加密。
解密密钥仅包含在访问链接中，绝不会被记录/缓存/存储在任何地方。
只有最终用户才能访问该链接和加密密钥。
密钥为每个请求的隧道单独生成。
</section>

{#if env.PLAUSIBLE_ENABLED}
<section id="plausible">
<SectionHeading
    title={$t("about.heading.plausible")}
    sectionId="plausible"
/>

我们使用 [plausible](https://plausible.io/) 以完全匿名的方式获取 cobalt 活跃用户的大致数量。
永远不会存储任何关于你或你的请求的可识别信息。所有数据都会被匿名化并汇总。
我们自行托管并管理 cobalt 所使用的 [plausible 实例](https://{env.PLAUSIBLE_HOST}/)。

plausible 不使用 cookie，并完全符合 GDPR、CCPA 和 PECR。

如果你希望退出匿名分析，可以在[隐私设置](/settings/privacy#analytics)中进行操作。
如果你选择退出，plausible 脚本将完全不会被加载。

[进一步了解 plausible 对隐私的坚持](https://plausible.io/privacy-focused-web-analytics)。
</section>
{/if}

<section id="cloudflare">
<SectionHeading
    title={$t("about.heading.cloudflare")}
    sectionId="cloudflare"
/>

我们使用 cloudflare 服务来：
- 防御 ddos 和滥用。
- 机器人防护（cloudflare turnstile）。
- 托管和部署静态渲染的网页应用（cloudflare workers）。

这些都是为所有人提供最佳体验所必需的。
在我们所知范围内，cloudflare 是上述所有解决方案中最注重隐私且最可靠的提供商。

cloudflare 完全符合 GDPR 和 HIPAA。

[进一步了解 cloudflare 对隐私的坚持](https://www.cloudflare.com/trust-hub/privacy-and-data-protection/)。
</section>
