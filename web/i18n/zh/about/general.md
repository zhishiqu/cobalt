<script lang="ts">
    import { t } from "$lib/i18n/translations";
    import { contacts, docs } from "$lib/env";

    import SectionHeading from "$components/misc/SectionHeading.svelte";
</script>

<section id="summary">
<SectionHeading
    title={$t("about.heading.summary")}
    sectionId="summary"
/>

cobalt 帮助你从喜爱的网站保存任何内容：视频、音频、照片或 gif。只需粘贴链接，就可以开始了！

没有广告、追踪器、付费墙或其他乱七八糟的东西。只有一个方便的网页应用，随时随地，想用就用。
</section>

<section id="motivation">
<SectionHeading
    title={$t("about.heading.motivation")}
    sectionId="motivation"
/>

cobalt 的诞生是为了公共利益，保护人们免受其他下载工具推送的广告和恶意软件的侵害。
我们相信最好的软件是安全、开放且易于获取的。所有 imput 项目都遵循这些基本原则。
</section>

<section id="privacy-efficiency">
<SectionHeading
    title={$t("about.heading.privacy_efficiency")}
    sectionId="privacy-efficiency"
/>

所有向后端的请求都是匿名的，所有关于潜在文件隧道的信息都会加密。
我们严格实行零日志政策，不会存储或追踪关于任何个人的*任何*信息。

如果请求需要额外处理（例如重新封装或转码），cobalt 会直接在你的设备上处理媒体。
这确保了最佳的效率和隐私。

如果你的设备不支持本地处理，则会改用基于服务器的实时处理。
在这种情况下，处理后的媒体会直接流式传输到客户端，绝不会存储在服务器的磁盘上。

你可以[启用强制隧道传输](/settings/privacy#tunnel)来进一步提升隐私。
启用后，cobalt 会隧道传输所有下载的文件，而不仅仅是那些需要隧道传输的文件。
没有人会知道你从哪里下载了内容，即使是你的网络服务提供商也不例外。
他们看到的只是你在使用某个 cobalt 实例。
</section>

<section id="community">
<SectionHeading
    title={$t("about.heading.community")}
    sectionId="community"
/>

无数艺术家、教育工作者和内容创作者都在使用 cobalt 来做他们热爱的事。
我们始终与社区保持联系，并共同努力让 cobalt 变得更加有用。
欢迎[加入讨论](/about/community)！

我们相信互联网的未来是开放的，因此 cobalt 坚持
[源码优先](https://sourcefirst.com/)并[易于自托管]({docs.instanceHosting})。

如果你的朋友托管了一个处理实例，只需向他们要一个域名，然后[在实例设置中添加它](/settings/instances#community)。

你可以随时[在 github 上]({contacts.github})查看源代码并做出贡献。
我们欢迎所有的贡献和建议！
</section>
