import 'dotenv/config';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

/**
 * Reads the `class` of an element inside the embed iframe. The test page cannot: the embed is on
 * another origin, so this runs in Node, through Playwright.
 */
async function getEmbedElementClass(context, iframeTestId, selector) {
  const testFrame = await context.frame();
  return testFrame
    .locator(`[data-testid="${iframeTestId}"]`)
    .contentFrame()
    .locator(selector)
    .getAttribute('class', { timeout: 10000 });
}

/**
 * The toolbar the embed page draws: Flat's server picks it on each load from the `embed.classic`
 * flag and writes it to `window.embedClassicToolbar`. Off, or an older page: the legacy toolbar.
 */
async function getEmbedToolbar(context, iframeTestId) {
  const testFrame = await context.frame();
  const iframe = await testFrame.locator(`[data-testid="${iframeTestId}"]`).elementHandle();
  const embedFrame = await iframe.contentFrame();
  const classic = await embedFrame.evaluate(() => window.embedClassicToolbar === true);
  return classic ? 'classic' : 'legacy';
}

/** An element inside the embed iframe, by a Playwright selector (`role=tab[name="Notes"]`). */
async function embedLocator(context, iframeTestId, selector) {
  const testFrame = await context.frame();
  return testFrame.locator(`[data-testid="${iframeTestId}"]`).contentFrame().locator(selector);
}

/** Reads an attribute of an element inside the embed iframe, `null` when the element is absent. */
async function getEmbedElementAttribute(context, iframeTestId, selector, name) {
  const locator = await embedLocator(context, iframeTestId, selector);
  return (await locator.count()) ? locator.first().getAttribute(name) : null;
}

/** How many elements inside the embed iframe match, and whether the first one is visible. */
async function inspectEmbedElements(context, iframeTestId, selector) {
  const locator = await embedLocator(context, iframeTestId, selector);
  const count = await locator.count();
  return { count, visible: count > 0 && (await locator.first().isVisible()) };
}

/** Clicks an element inside the embed iframe. */
async function clickEmbedElement(context, iframeTestId, selector) {
  const locator = await embedLocator(context, iframeTestId, selector);
  await locator.click({ timeout: 10000 });
}

const testEnv = {
  FLAT_EMBED_APP_ID: process.env.FLAT_EMBED_APP_ID,
  FLAT_EMBED_BASE_URL: process.env.FLAT_EMBED_BASE_URL,
  FLAT_EMBED_PUBLIC_SCORE: process.env.FLAT_EMBED_PUBLIC_SCORE,
  FLAT_EMBED_QUARTET_SCORE: process.env.FLAT_EMBED_QUARTET_SCORE,
  FLAT_EMBED_PRIVATE_LINK_SCORE: process.env.FLAT_EMBED_PRIVATE_LINK_SCORE,
  FLAT_EMBED_PRIVATE_LINK_SHARING_KEY: process.env.FLAT_EMBED_PRIVATE_LINK_SHARING_KEY,
};

export default defineConfig({
  define: {
    __TEST_ENV__: JSON.stringify(testEnv),
  },
  test: {
    setupFiles: ['test/setup.js'],
    include: ['test/unit/*.js', 'test/integration/*.js'],
    exclude: ['test/manual/**', 'test/integration/fixtures/**'],
    globals: true,
    testTimeout: 30000,
    hookTimeout: 30000,
    testNamePattern: process.env.TEST_GREP,
    browser: {
      enabled: true,
      commands: {
        clickEmbedElement,
        getEmbedElementAttribute,
        getEmbedElementClass,
        getEmbedToolbar,
        inspectEmbedElements,
      },
      provider: playwright({
        launchOptions: {
          args: ['--autoplay-policy=no-user-gesture-required'],
        },
      }),
      instances: [
        {
          browser: 'chromium',
        },
      ],
    },
  },
});
