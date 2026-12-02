import { defineConfig } from "vitepress";

export default defineConfig({
  title: "sms-bridge",
  description:
    "SMS gateway you can self-host or embed. Route across providers, including ones you implement.",
  base: "/sms-bridge/",
  cleanUrls: true,
  lastUpdated: true,
  themeConfig: {
    nav: [
      { text: "Self-host", link: "/self-host" },
      { text: "Library", link: "/library" },
      { text: "Providers", link: "/providers" },
      { text: "HTTP API", link: "/http-api" },
    ],
    sidebar: [
      {
        text: "Guide",
        items: [
          { text: "Overview", link: "/" },
          { text: "Self-host", link: "/self-host" },
          { text: "Library", link: "/library" },
          { text: "Custom providers", link: "/providers" },
          { text: "HTTP API", link: "/http-api" },
          { text: "Contributing", link: "/contributing" },
        ],
      },
    ],
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/SrejonKhan/sms-bridge",
      },
    ],
    search: { provider: "local" },
    outline: { level: [2, 3] },
    editLink: {
      pattern: "https://github.com/SrejonKhan/sms-bridge/edit/main/docs/:path",
    },
  },
});
