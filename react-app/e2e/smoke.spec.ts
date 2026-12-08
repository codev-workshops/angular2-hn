import { test, expect } from '@playwright/test';

test('root redirects to /news/1 and renders the shell', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/news\/1$/);
  await expect(page.getByTestId('app-shell')).toBeVisible();
  await expect(page.getByTestId('app-header')).toBeVisible();
  await expect(page.getByTestId('app-footer')).toBeVisible();
  await expect(page.getByTestId('feed-page')).toHaveAttribute('data-feed-type', 'news');
});

for (const feedType of ['newest', 'show', 'ask', 'jobs']) {
  test(`renders ${feedType} feed placeholder`, async ({ page }) => {
    await page.goto(`/${feedType}/2`);
    await expect(page.getByTestId('feed-page')).toHaveAttribute('data-feed-type', feedType);
  });
}

test('renders item and user placeholders', async ({ page }) => {
  await page.goto('/item/123');
  await expect(page.getByTestId('item-details-page')).toContainText('123');
  await page.goto('/user/pg');
  await expect(page.getByTestId('user-page')).toContainText('pg');
});
