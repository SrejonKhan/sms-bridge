import { defineConfig } from "vitepress";

export default defineConfig({
  title: "sms-bridge",
  description:
    "SMS gateway. Self-host the HTTP server, or call SMSBridge.send() from Node.js or Bun.",
  base: "/sms-bridge/",
  cleanUrls: true,
  lastUpdated: true,
  themeConfig: {
    nav: [
      { text: "Self-hosting", link: "/self-host" },
      { text: "Library", link: "/library" },
      { text: "Providers", link: "/providers" },
    ],
    sidebar: [
      {
        text: "Guide",
        items: [
          { text: "Overview", link: "/" },
          {
            text: "Self-hosting",
            link: "/self-host",
            items: [{ text: "HTTP API", link: "/http-api" }],
          },
          { text: "Library", link: "/library" },
          { text: "Agents", link: "/agents" },
          { text: "Better Auth", link: "/better-auth" },
          { text: "Custom providers", link: "/providers" },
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
