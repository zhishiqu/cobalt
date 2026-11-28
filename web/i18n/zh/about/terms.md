<script lang="ts">
    import { t } from "$lib/i18n/translations";
    import SectionHeading from "$components/misc/SectionHeading.svelte";
</script>

<section id="general">
<SectionHeading
    title={$t("about.heading.general")}
    sectionId="general"
/>

这些条款仅适用于使用官方 cobalt 实例的情况。
在其他情况下，你可能需要联系实例托管者以获取准确信息。
</section>

<section id="saving">
<SectionHeading
    title={$t("about.heading.saving")}
    sectionId="saving"
/>

保存功能简化了从互联网下载内容的过程，
我们对保存的内容被用于何种用途不承担任何责任。

处理服务器像高级代理一样运作，绝不会将任何请求的内容写入磁盘。
一切都在内存中处理，并在隧道完成后被永久清除。
我们没有下载日志，也无法识别任何人。

你可以在[隐私政策](/about/privacy)中进一步了解隧道的运作方式。
</section>

<section id="responsibility">
<SectionHeading
    title={$t("about.heading.responsibility")}
    sectionId="responsibility"
/>

你（最终用户）需对自己使用我们工具的行为，以及如何使用和分发由此产生的内容负责。
在使用他人的内容时请务必谨慎，并始终注明原创作者。
确保你没有违反任何条款或许可证。

用于教育目的时，请始终引用来源并注明原创作者。

合理使用和注明出处对每个人都有益。
</section>

<section id="abuse">
<SectionHeading
    title={$t("about.heading.abuse")}
    sectionId="abuse"
/>

由于 cobalt 完全匿名，我们无法自动检测滥用行为。
不过，你可以通过电子邮件向我们举报此类活动，我们会尽力手动处理：abuse[at]imput.net

**此邮箱不用于用户支持，如果你的问题与滥用无关，你将不会收到回复。**

如果你遇到问题，可以通过[社区页面](/about/community)上的任意首选方式寻求支持。
</section>
