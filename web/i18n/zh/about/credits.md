<script lang="ts">
    import { contacts, docs, partners } from "$lib/env";
    import { t } from "$lib/i18n/translations";

    import SectionHeading from "$components/misc/SectionHeading.svelte";
    import BetaTesters from "$components/misc/BetaTesters.svelte";
</script>

<section id="imput">
<SectionHeading
    title="imput"
    sectionId="imput"
/>

cobalt 由 [imput](https://imput.net/) 满怀爱心与关怀地打造 ❤️

我们是一个由两个人组成的小团队，但我们非常努力地打造能造福所有人的优秀软件。
如果你喜欢我们的工作，请考虑在[捐款页面](/donate)上支持我们！
</section>

<section id="testers">
<SectionHeading
    title={$t("about.heading.testers")}
    sectionId="testers"
/>

衷心感谢我们的测试人员，他们提前测试更新并确保其稳定。
他们还帮助我们发布了 cobalt 10！
<BetaTesters />

所有链接均为外部链接，指向他们个人的网站或社交媒体。
</section>

<section id="partners">
<SectionHeading
    title={$t("about.heading.partners")}
    sectionId="partners"
/>

cobalt 处理基础设施的一部分
由我们的长期合作伙伴 [royalehosting.net]({partners.royalehosting}) 提供！
</section>

<section id="meowbalt">
<SectionHeading
    title={$t("general.meowbalt")}
    sectionId="meowbalt"
/>

meowbalt 是 cobalt 敏捷的吉祥物，一只非常富有表现力的猫，热爱高速互联网。

你在 cobalt 中看到的所有关于 meowbalt 的精美画作
均出自 [GlitchyPSI](https://glitchypsi.xyz/) 之手。
他也是这个角色的原创作者。

imput 拥有 meowbalt 角色设计的法律权利，
但不拥有 GlitchyPSI 创作的特定作品。

我们喜爱 meowbalt，所以必须制定一些规则来保护他：
- 你不得以任何非同人创作的形式使用 meowbalt 的角色设计。
- 你不得将 meowbalt 的设计或作品用于商业用途。
- 你不得在你自己的项目中使用 meowbalt 的设计或作品。
- 你不得以任何形式使用或修改 GlitchyPSI 的 meowbalt 作品。

如果你创作了 meowbalt 的同人作品，请分享到
[我们的 discord 服务器](/about/community)，我们很想看看！
</section>

<section id="licenses">
<SectionHeading
    title={$t("about.heading.licenses")}
    sectionId="licenses"
/>

cobalt api（处理服务器）的代码是开源的，并依据 [AGPL-3.0]({docs.apiLicense}) 许可发布。

cobalt 前端代码坚持[源码优先](https://sourcefirst.com/)，并依据 [CC-BY-NC-SA 4.0]({docs.webLicense}) 许可发布。

我们不得不让前端遵循源码优先，以防止骗子从我们的工作中牟利，
并防止创建欺骗人们、损害我们公众形象的恶意克隆。
除商业用途外，它遵循与许多开源许可证相同的原则。

我们依赖许多开源库，同时也创建并分发自己的库。
你可以在 [github]({contacts.github}) 上查看完整的依赖列表！
</section>
