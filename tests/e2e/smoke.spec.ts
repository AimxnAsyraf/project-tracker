import { expect, test, type Page } from '@playwright/test';

async function signInAs(page: Page, email: string) {
  const url = test.info().project.use.baseURL ?? 'http://localhost:3100';
  await page.context().addCookies([{ name: 'e2e_email', value: email, url }]);
}

async function dragTo(page: Page, source: ReturnType<Page['locator']>, target: ReturnType<Page['locator']>) {
  const a = (await source.boundingBox())!;
  const b = (await target.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 5, { steps: 5 });
  await page.mouse.move(b.x + b.width / 2, b.y + 80, { steps: 15 });
  await page.mouse.up();
}

test('an uninvited Google account is sent back to login', async ({ page }) => {
  await signInAs(page, 'stranger@example.com');
  await page.goto('/');
  await expect(page).toHaveURL(/\/login\?error=not_invited/);
  await expect(page.getByRole('alert').filter({ hasText: 'invited' })).toHaveText("Your account isn't invited. Ask an admin.");
});

test('client → project → board → meeting → doc journey', async ({ page }) => {
  await signInAs(page, 'e2e@example.com');

  // Client
  await page.goto('/clients/new');
  await page.getByLabel('Client name').fill('Acme');
  await page.getByRole('button', { name: 'Create client' }).click();
  await expect(page.getByRole('heading', { name: 'Acme', level: 1 })).toBeVisible();

  // Project
  await page.getByRole('link', { name: 'New project' }).click();
  await page.getByLabel('Project name').fill('Acme Website');
  await page.getByLabel('Type').selectOption({ label: 'Website' });
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]+\/board$/);
  const boardUrl = page.url();

  // Task, dragged to Done
  const todo = page.getByRole('region', { name: 'To do' });
  await todo.getByRole('button', { name: 'Add task' }).click();
  await todo.getByLabel('New task in To do').fill('Wireframes');
  await todo.getByRole('button', { name: 'Add', exact: true }).click();
  const card = todo.getByRole('button', { name: /^Wireframes\./ });
  await expect(card).toBeVisible();
  const done = page.getByRole('region', { name: 'Done' });
  await dragTo(page, card, done);
  await expect(done.getByText('Wireframes', { exact: true })).toBeVisible();
  await page.waitForTimeout(500);

  // Home card shows 100%
  await page.goto('/');
  await expect(page.getByRole('progressbar', { name: 'Acme Website progress' })).toHaveAttribute('aria-valuenow', '100');

  // Meeting with an action item → task
  await page.goto(boardUrl.replace(/board$/, 'meetings'));
  await page.getByRole('link', { name: 'New meeting' }).click();
  await page.getByLabel('Title').fill('Kickoff');
  await page.getByLabel('Date & time').fill('2027-01-05T10:00');
  await page.getByRole('button', { name: 'Create meeting' }).click();
  await expect(page.getByRole('heading', { name: 'Kickoff' })).toBeVisible();
  await page.getByLabel('Action item', { exact: true }).fill('Send sitemap');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Create task' }).click();
  await expect(page.getByRole('link', { name: /View task \(To do\)/ })).toBeVisible();
  await page.goto(boardUrl);
  await expect(page.getByRole('region', { name: 'To do' }).getByText('Send sitemap', { exact: true })).toBeVisible();

  // Client doc shows on the client page
  await page.goto('/docs/new');
  await page.getByLabel('Title').fill('Brief');
  await page.getByLabel('Belongs to').selectOption({ label: 'Acme' });
  await page.getByRole('button', { name: 'Create doc' }).click();
  await expect(page.getByRole('textbox', { name: 'Doc title' })).toHaveValue('Brief');
  await page.goto('/clients');
  await page.getByRole('link', { name: /Acme/ }).click();
  await expect(page.getByRole('link', { name: /Brief/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Kickoff/ })).toBeVisible();
});
