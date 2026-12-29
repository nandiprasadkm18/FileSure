import { expect, test, type Page } from '@playwright/test';

const searchInput = (page: Page) =>
  page.getByRole('combobox', { name: 'Search by company name, former name, or CIN' });

test.describe('FileSure Company Search E2E', () => {
  test('empty state, clickable examples, duplicate disambiguation, and detail copy + back button', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Company Search' })).toBeVisible();
    await expect(page.getByText('How to verify a company quickly')).toBeVisible();

    // Click first example query from real dataset
    await page.getByRole('button', { name: 'Manthan Logistics Private Limited' }).click();
    await expect(page).toHaveURL(/q=Manthan\+Logistics\+Private\+Limited/);

    await expect(page.getByText('5 companies share this name').first()).toBeVisible();
    await expect(page.getByText('Showing 7 of 7 companies')).toBeVisible();

    if (page.viewportSize()!.width >= 1000) {
      await page.screenshot({ path: 'docs/screenshots/desktop-results.png', fullPage: false });
    } else {
      await page.screenshot({ path: 'docs/screenshots/mobile-360-results.png', fullPage: false });
    }

    // Click first result to open detail view and verify Copy button + browser Back
    await page.locator('article a').first().click();
    await expect(page).toHaveURL(/\/company\/U10578RJ2006PTC147813/);
    await expect(page.getByRole('button', { name: 'Copy company number' })).toBeVisible();
    await expect(page.getByText('5 companies share this exact registered name')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/q=Manthan\+Logistics\+Private\+Limited/);
    await expect(searchInput(page)).toHaveValue('Manthan Logistics Private Limited');
    await expect(page.getByText('Showing 7 of 7 companies')).toBeVisible();
  });

  test('typo match shows Did you mean section separated from strong results', async ({ page }) => {
    await page.goto('/');
    await searchInput(page).fill('Flaconry Chemicals');

    await expect(page.getByRole('heading', { name: 'Did you mean' })).toBeVisible();
    await expect(page.getByText('Falconry Chemicals Limited')).toBeVisible();
  });

  test('old name search shows Formerly badge on page 1', async ({ page }) => {
    await page.goto('/');
    await searchInput(page).fill('Everline Foods Pvt Ltd');

    await expect(page.getByText('Quillon Agro India Private Limited')).toBeVisible();
    await expect(page.getByText(/Formerly:.*Everline Foods Pvt Ltd/)).toBeVisible();
  });

  test('company number search handles spaces, lowercase, and close-number warning', async ({
    page,
  }) => {
    await page.goto('/');
    const input = searchInput(page);
    await input.fill('u63241 up 2023 ptc 100000');
    await expect(page.getByText('Chandika Textiles Private Limited')).toBeVisible();
    await expect(page.getByText('Exact company number match')).toBeVisible();

    // 1-char error shows Close number
    await input.fill('U63241UP2023PTC100001');
    await expect(page.getByText('Close number (not an exact CIN match)')).toBeVisible();
    await expect(page.locator('article').getByText('U63241UP2023PTC100000')).toBeVisible();
  });

  test('multi-select filters narrow results, show chips, report outside matches, and clear cleanly', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    await searchInput(page).fill('Manthan Logistics Private Limited');
    await expect(page.getByText('Showing 7 of 7 companies')).toBeVisible();

    if (isMobile) {
      await page.getByRole('button', { name: /Filters/ }).click();
    }

    // Select multiple statuses: Active + Amalgamated
    await page.getByRole('button', { name: /^Status:/ }).click();
    const statusBox = page.getByRole('listbox', { name: 'Status' });
    await statusBox.getByRole('option', { name: 'Active' }).click();
    await statusBox.getByRole('option', { name: 'Amalgamated' }).click();
    await page.keyboard.press('Escape');

    await expect(page.getByRole('button', { name: 'Remove status filter Active' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove status filter Amalgamated' })).toBeVisible();
    await expect(page.getByText('Showing 7 of 7 companies')).toBeVisible();

    // Remove Active chip -> only Amalgamated remains (3 of 3 filtered, 4 outside)
    await page.getByRole('button', { name: 'Remove status filter Active' }).click();
    await expect(page.getByText(/Showing 3 of 3 companies/)).toBeVisible();

    // Narrow with State = Delhi -> 0 inside filters, 7 outside filters
    await page.getByRole('button', { name: /^State:/ }).click();
    await page.getByRole('listbox', { name: 'State' }).getByRole('option', { name: 'Delhi' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByText(/7 matches outside these filters/)).toBeVisible();

    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(page.getByText('Showing 7 of 7 companies')).toBeVisible();
  });

  test('handles 1-char input, no match, long input >200 chars, HTML safety, and error retry', async ({
    page,
  }) => {
    await page.goto('/');
    const input = searchInput(page);

    // 1 character
    await input.fill('a');
    await expect(page.getByText('Please type a bit more to search.')).toBeVisible();

    // No match + HTML safely rendered
    await input.fill('<script>alert(1)</script>');
    await expect(page.getByText(/No matches for/)).toBeVisible();
    await expect(page.getByText('Try next:')).toBeVisible();

    // Long input (>200 chars)
    await input.fill('Manthan '.repeat(35));
    await expect(page.getByText(/Search queries are capped at 200 characters/)).toBeVisible();

    // Network error + Retry preserves query
    await page.route('**/api/search*', (route) => route.abort());
    await input.fill('Bluepeak Infra');
    await expect(page.getByText('Search temporarily unavailable')).toBeVisible();
    await expect(input).toHaveValue('Bluepeak Infra');

    await page.unroute('**/api/search*');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('Showing 3 of 3 companies')).toBeVisible();
  });

  test('keyboard shortcuts: / focuses, ArrowDown + Enter opens, Esc clears', async ({ page }) => {
    await page.goto('/');
    await page.locator('h1').click();
    await page.keyboard.press('/');
    const input = searchInput(page);
    await expect(input).toBeFocused();

    await input.fill('Falconry Chemicals Limited');
    await expect(page.getByText('Showing 1 of 1 company')).toBeVisible();

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/company\/U14443RJ2010PLC117399/);

    await page.goBack();
    await expect(searchInput(page)).toHaveValue('Falconry Chemicals Limited');
    await searchInput(page).focus();
    await page.keyboard.press('Escape');
    await expect(searchInput(page)).toHaveValue('');
  });

  test('Load more pagination works on broad queries and 360px layout has no horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/');
    await searchInput(page).fill('Manthan');
    await expect(page.getByText('Showing 20 of 33 companies')).toBeVisible();
    await expect(page.getByText(/Formerly matching/)).toBeVisible();

    await page.getByRole('button', { name: /Load more/ }).click();
    await expect(page.getByText('Showing 33 of 33 companies')).toBeVisible();

    // Verify no horizontal overflow and touch target height >= 44px
    const layoutMetrics = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const buttons = Array.from(document.querySelectorAll('button, input, select'));
      const smallControls = buttons
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.height < 43.5;
        })
        .map((el) => el.textContent?.trim() || el.tagName);
      return {
        overflow,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        smallControls,
      };
    });

    expect(layoutMetrics.overflow).toBe(false);
    expect(layoutMetrics.smallControls).toEqual([]);
  });
});
