import { chromium, type FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
    const baseURL = config.projects[0]?.use.baseURL ?? 'http://localhost:5173';
    const browser = await chromium.launch();
    const page = await browser.newPage();

    await page.goto(baseURL);
    await page.fill('#username', process.env.TEST_EMAIL ?? '');
    await page.fill('#password', process.env.TEST_PASSWORD ?? '');
    await page.click('#kc-login');
    await page.waitForURL(`${new URL(baseURL).origin}/my-space/**`, { timeout: 30_000 });

    await page.context().storageState({ path: 'playwright/.auth/user.json' });
    await browser.close();
}

export default globalSetup;
