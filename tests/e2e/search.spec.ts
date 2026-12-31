import { expect, test, type Page } from '@playwright/test';

const searchInput = (page: Page) =>
  page.getByRole('combobox', { name: /Search by company name, former name/ });

test.describe('FileSure Company Search E2E', () => {
  test('empty state, clickable examples, 4-size scale, duplicate label, and detail copy + back button', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Company Search' })).toBeVisible();
    await expect(page.getByPlaceholder('Company name, former name or number')).toBeVisible();
    await expect(page.getByText(/Spelling mistakes are fine/)).toHaveCount(0);
    await expect(
      page.getByText('Search by current name, former name, or company number (CIN).'),
    ).toBeVisible();
    await expect(
      page.getByText('For a company number, enter at least 6 characters.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Name: Manthan Logistics Private Limited/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Former name: Everline Foods Pvt Ltd/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Number: U63241UP2023PTC100000/ })).toBeVisible();

    if (isMobile) {
      await expect(page.locator('.kbd-hint')).toBeHidden();
    } else {
      await expect(page.locator('.kbd-hint')).toBeVisible();
      const aligned = await page.evaluate(() => {
        const inputWrap = document.querySelector('input[type="search"]')?.parentElement;
        const stateBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.getAttribute('aria-label')?.startsWith('State:'),
        );
        const statusBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.getAttribute('aria-label')?.startsWith('Status:'),
        );
        if (!inputWrap || !stateBtn || !statusBtn) return null;
        const rBox = inputWrap.getBoundingClientRect();
        const rLeft = stateBtn.getBoundingClientRect();
        const rRight = statusBtn.getBoundingClientRect();
        return {
          leftDiff: Math.abs(rBox.left - rLeft.left),
          rightDiff: Math.abs(rBox.right - rRight.right),
        };
      });
      expect(aligned).not.toBeNull();
      expect(aligned!.leftDiff).toBeLessThanOrEqual(1);
      expect(aligned!.rightDiff).toBeLessThanOrEqual(1);
    }

    // Click first example query from real dataset
    await page.getByRole('button', { name: /Manthan Logistics Private Limited/ }).click();
    await expect(page).toHaveURL(/q=Manthan\+Logistics\+Private\+Limited/);

    // Examples hidden on ALL screen sizes once a query exists
    await expect(page.getByRole('button', { name: /Name: Manthan Logistics Private Limited/ })).toHaveCount(0);

    // Concise count "7 companies", no "Showing 7 of 7", no "Matched current name", Private instead of PTC, compact capital
    await expect(page.getByText('7 companies', { exact: true })).toBeVisible();
    await expect(page.getByText('Showing 7 of 7 companies')).toHaveCount(0);
    await expect(page.getByText('Matched current name')).toHaveCount(0);
    await expect(page.getByText('5 share this name').first()).toBeVisible();
    await expect(page.getByText(/Rajasthan · Private/).first()).toBeVisible();
    await expect(page.getByText('₹1.46 Cr').first()).toBeVisible();
    await expect(page.getByText('₹1,46,00,000')).toHaveCount(0);

    // Verify FileSure Inter sans-serif typography and strict 4 text sizes per view
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(bodyFont.toLowerCase()).toContain('inter');

    const fontSizes = await page.evaluate(() => {
      const sizes = new Set<string>();
      for (const el of document.querySelectorAll('body *')) {
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || el.classList.contains('sr-only')) {
          continue;
        }
        const hasText = Array.from(el.childNodes).some(
          (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
        );
        if (!hasText) continue;
        sizes.add(`${Math.round(parseFloat(st.fontSize))}px`);
      }
      return Array.from(sizes).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    });
    expect(fontSizes.length).toBeLessThanOrEqual(4);
    for (const s of fontSizes) {
      expect(['14px', '16px', '18px', '24px', '26px', '30px', '32px', '46px']).toContain(s);
    }

    if (isMobile) {
      await expect(page.getByRole('button', { name: /^Filters/ })).toBeVisible();
      const firstCardBottoms = await page.evaluate(() => {
        const card = document.querySelector('article');
        if (!card) return null;
        const nameEl = card.querySelector('h3');
        const dds = card.querySelectorAll('dd');
        const statusEl = card.querySelector('span');
        return {
          nameBottom: nameEl ? nameEl.getBoundingClientRect().bottom : 999,
          statusBottom: statusEl ? statusEl.getBoundingClientRect().bottom : 999,
          cinBottom: dds[0] ? dds[0].getBoundingClientRect().bottom : 999,
          stateBottom: dds[1] ? dds[1].getBoundingClientRect().bottom : 999,
        };
      });
      expect(firstCardBottoms).not.toBeNull();
      expect(firstCardBottoms!.nameBottom).toBeLessThanOrEqual(400);
      expect(firstCardBottoms!.statusBottom).toBeLessThanOrEqual(400);
      expect(firstCardBottoms!.cinBottom).toBeLessThanOrEqual(400);
      expect(firstCardBottoms!.stateBottom).toBeLessThanOrEqual(400);
    }

    // Detail page keeps exact capital figure and shows Private (Private Limited)
    await page.locator('article a').first().click();
    await expect(page).toHaveURL(/\/company\/U10578RJ2006PTC147813/);
    await expect(page.getByRole('button', { name: 'Copy company number' })).toBeVisible();
    await expect(page.getByText(/₹1,46,00,000/)).toBeVisible();
    await expect(page.getByText('5 companies share this exact registered name')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/q=Manthan\+Logistics\+Private\+Limited/);
    await expect(searchInput(page)).toHaveValue('Manthan Logistics Private Limited');
    await expect(page.getByText('7 companies', { exact: true })).toBeVisible();
  });

  test('typo match shows corrected "Showing results for" section separated from strong results', async ({
    page,
  }) => {
    await page.goto('/');
    await searchInput(page).fill('Flaconry Chemicals');

    await expect(
      page.getByRole('heading', { name: 'Showing results for Falconry Chemicals' }),
    ).toBeVisible();
    await expect(page.getByText('Falconry Chemicals Limited')).toBeVisible();
    await expect(page.getByText('Did you mean (close spelling)')).toBeVisible();

    await searchInput(page).fill('Mantan Logistics');
    await expect(
      page.getByRole('heading', { name: 'Showing results for Manthan Logistics' }),
    ).toBeVisible();
    await expect(page.getByText('Manthan Logistics Private Limited').first()).toBeVisible();

    await searchInput(page).fill('Manthan & Logistics');
    await expect(page.getByText('7 companies', { exact: true })).toBeVisible();
  });

  test('brand + sector with zero match states no match and lists brand companies under separate brand heading', async ({
    page,
  }) => {
    await page.goto('/');
    await searchInput(page).fill('Aarohan Healthcare');

    await expect(page.getByRole('heading', { name: 'No matches for “Aarohan Healthcare”' })).toBeVisible();
    await expect(page.getByText(/No Aarohan company matched that full name or sector/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Other Aarohan companies' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Did you mean' })).toHaveCount(0);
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
    await expect(page.getByText('7 companies', { exact: true })).toBeVisible();

    if (isMobile) {
      await page.getByRole('button', { name: /^Filters/ }).click();
    }

    await page.getByRole('button', { name: /^Status:/ }).click();
    const statusBox = page.getByRole('listbox', { name: 'Status' });
    await statusBox.getByRole('option', { name: 'Active' }).click();
    await statusBox.getByRole('option', { name: 'Amalgamated' }).click();
    await page.keyboard.press('Escape');

    await expect(page.getByRole('button', { name: 'Remove status filter Active' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove status filter Amalgamated' })).toBeVisible();
    await expect(page.getByText('7 companies', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Remove status filter Active' }).click();
    await expect(page.getByText(/3 companies \(4 more outside/)).toBeVisible();

    await page.getByRole('button', { name: /^State:/ }).click();
    await page.getByRole('listbox', { name: 'State' }).getByRole('option', { name: 'Delhi' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByText(/7 matches outside these filters/)).toBeVisible();

    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(page.getByText('7 companies', { exact: true })).toBeVisible();
  });

  test('handles 1-char input, no match with <=60 char echo, >200 char paste without searching, HTML safety, and error retry', async ({
    page,
  }) => {
    await page.goto('/');
    const input = searchInput(page);

    await input.fill('a');
    await expect(page.getByText('Please type a bit more to search.')).toBeVisible();

    await input.fill('<script>alert(1)</script>');
    await expect(page.getByText(/No matches for/)).toBeVisible();
    await expect(page.getByText('Try next:')).toBeVisible();

    await input.fill('z'.repeat(90));
    const truncatedHeading = page.getByRole('heading', { name: /No matches for “z/ });
    await expect(truncatedHeading).toBeVisible();
    const headingText = await truncatedHeading.textContent();
    expect(headingText).toContain(`${'z'.repeat(59)}…`);
    expect(headingText).not.toContain('z'.repeat(65));

    let apiCalledForLong = false;
    await page.route('**/api/search*', (route) => {
      apiCalledForLong = true;
      return route.continue();
    });
    await input.fill('Manthan Logistics Private Limited '.repeat(16).slice(0, 500));
    await page.waitForTimeout(350);
    expect(apiCalledForLong).toBe(false);
    await expect(page.getByText('Your search is 500 characters long.')).toBeVisible();
    await expect(
      page.getByText('Please shorten it to 200 characters or fewer to search.'),
    ).toBeVisible();
    await expect(page.locator('article')).toHaveCount(0);
    await page.unroute('**/api/search*');

    await page.route('**/api/search*', (route) => route.abort());
    await input.fill('Bluepeak Infra');
    await expect(page.getByText('Search temporarily unavailable')).toBeVisible();
    await expect(input).toHaveValue('Bluepeak Infra');

    await page.unroute('**/api/search*');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('3 companies', { exact: true })).toBeVisible();
  });

  test('keyboard shortcuts: / focuses, ArrowDown + Enter opens, Esc clears', async ({ page }) => {
    await page.goto('/');
    await page.locator('h1').click();
    await page.keyboard.press('/');
    const input = searchInput(page);
    await expect(input).toBeFocused();

    await input.fill('Falconry Chemicals Limited');
    await expect(page.getByText('1 company', { exact: true })).toBeVisible();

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
    await expect(page.getByText('33 companies', { exact: true })).toBeVisible();

    const layoutMetrics = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const buttons = Array.from(document.querySelectorAll('button, input, select'));
      const smallControls = buttons
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.height < 43.5;
        })
        .map((el) => el.textContent?.trim() || el.tagName);
      return { overflow, smallControls };
    });

    expect(layoutMetrics.overflow).toBe(false);
    expect(layoutMetrics.smallControls).toEqual([]);
  });

  test('honorifics, quotes, and legal abbreviations match and display query verbatim as typed', async ({
    page,
  }) => {
    await page.goto('/');
    const typedQuery = '  "M/s. Everline Foods Pvt. Ltd.,"  ';
    await searchInput(page).fill(typedQuery);

    await expect(searchInput(page)).toHaveValue(typedQuery);
    await expect(page.getByText('Quillon Agro India Private Limited').first()).toBeVisible();
    await expect(page.getByText('Formerly: Everline Foods Pvt Ltd').first()).toBeVisible();

    await searchInput(page).fill('M/s. Everline Foods Pvt. Ltd.');
    await expect(searchInput(page)).toHaveValue('M/s. Everline Foods Pvt. Ltd.');
    await expect(page.getByText('1 company', { exact: true })).toBeVisible();
  });

  test('sticky search bar keeps query and applied filters visible while scrolling and Back to top returns to start', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    await searchInput(page).fill('ev');
    await expect(page.getByText('Showing 20 of 27 companies')).toBeVisible();

    if (isMobile) {
      await page.getByRole('button', { name: /^Filters/ }).click();
    }
    await page.getByRole('button', { name: /^Status:/ }).click();
    await page.getByRole('listbox', { name: 'Status' }).getByRole('option', { name: 'Active' }).click();
    await page.keyboard.press('Escape');
    if (isMobile) {
      await page.getByRole('button', { name: /^Filters/ }).click();
    }
    await expect(page.getByRole('button', { name: 'Remove status filter Active' })).toBeVisible();
    await expect(page.getByText(/more outside active filters/)).toBeVisible();

    // Back to top stays hidden at top of page
    await expect(page.getByRole('button', { name: 'Back to top' })).toHaveCount(0);

    // Scroll down into results
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(150);

    // Both typed query and applied filter chip stay visible pinned at top of viewport
    const inputBox = await searchInput(page).boundingBox();
    expect(inputBox).not.toBeNull();
    expect(inputBox!.y).toBeGreaterThanOrEqual(0);
    expect(inputBox!.y + inputBox!.height).toBeLessThanOrEqual(100);
    await expect(searchInput(page)).toHaveValue('ev');

    const activeChip = page.getByRole('button', { name: 'Remove status filter Active' });
    await expect(activeChip).toBeVisible();
    const chipBox = await activeChip.boundingBox();
    expect(chipBox).not.toBeNull();
    expect(chipBox!.y).toBeGreaterThanOrEqual(0);
    expect(chipBox!.y + chipBox!.height).toBeLessThanOrEqual(170);

    // Back to top button is visible (>= 44px touch target) and returns cleanly to y = 0
    const backBtn = page.getByRole('button', { name: 'Back to top' });
    await expect(backBtn).toBeVisible();
    const btnBox = await backBtn.boundingBox();
    expect(btnBox!.height).toBeGreaterThanOrEqual(44);

    await backBtn.click();
    await expect.poll(async () => page.evaluate(() => Math.round(window.scrollY))).toBe(0);
    await expect(page.getByRole('button', { name: 'Back to top' })).toHaveCount(0);
  });

  test('state filter lists all 36 Indian states and UTs and shows No company found under state when empty', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    if (isMobile) {
      await page.getByRole('button', { name: /^Filters/ }).click();
    }

    await page.getByRole('button', { name: /^State:/ }).click();
    const stateBox = page.getByRole('listbox', { name: 'State' });
    // 1 "All states" option + 36 States & Union Territories = 37 options
    await expect(stateBox.getByRole('option')).toHaveCount(37);
    await expect(stateBox.getByRole('option', { name: 'Ladakh' })).toBeVisible();
    await expect(stateBox.getByRole('option', { name: 'Puducherry' })).toBeVisible();

    // User can search inside the State dropdown
    const stateSearch = page.getByRole('textbox', { name: 'Search state' });
    await expect(stateSearch).toBeVisible();
    await stateSearch.fill('nonexistent');
    await expect(page.getByText('No matching state found.')).toBeVisible();

    await stateSearch.fill('goa');
    await expect(stateBox.getByRole('option')).toHaveCount(1);
    await expect(stateBox.getByRole('option', { name: 'Goa' })).toBeVisible();

    // Browse under Goa alone (0 companies in dataset)
    await stateBox.getByRole('option', { name: 'Goa' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'No company found under Goa' })).toBeVisible();

    // Search under Goa also clearly states no company found under Goa + outside matches
    await searchInput(page).fill('Manthan');
    await expect(page.getByText(/33 matches outside these filters/)).toBeVisible();
    await expect(page.getByText(/No company found under Goa for “Manthan”/)).toBeVisible();

    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(page.getByText('Showing 20 of 33 companies')).toBeVisible();
  });
});
