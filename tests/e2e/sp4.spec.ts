import { expect, test } from '@playwright/test';

test('SP4: search, report, comments and private attachments on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await page.getByLabel('Họ và tên').fill('Kiểm thử SP4');
  await page.getByLabel('Email', { exact: true }).fill('sp4-' + Date.now() + '@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Test-orbit-12345!');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await page.getByRole('button', { name: /Tạo không gian đầu tiên/ }).click();
  await page.getByLabel('Tên không gian', { exact: true }).fill('Kiểm thử SP4');
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo không gian', exact: true }).click();
  await page.getByRole('main').getByRole('button', { name: 'Tạo dự án' }).click();
  await page.getByLabel('Tên dự án').fill('Dự án nghiệm thu');
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo dự án', exact: true }).click();
  for (const title of ['Kiểm tra dữ liệu', 'Viết tài liệu']) {
    await page.getByLabel('Tên nhiệm vụ mới').fill(title);
    await page.getByRole('button', { name: 'Thêm nhiệm vụ', exact: true }).click();
    await expect(page.getByRole('button', { name: new RegExp(title) })).toBeVisible();
  }
  const filters = page.getByRole('button', { name: 'Bộ lọc' });
  await filters.click();
  await page.getByRole('combobox', { name: 'Mức ưu tiên', exact: true }).selectOption('URGENT');
  await expect(page.getByText('Không tìm thấy nhiệm vụ phù hợp.')).toBeVisible();
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await filters.click();
  await page.getByRole('button', { name: 'Lịch', exact: true }).click();
  const month = page.getByLabel('Tháng hiển thị');
  await month.fill('2026-12');
  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await expect(month).toHaveValue('2027-01');
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await expect(month).toHaveValue('2026-12');
  await page.getByRole('button', { name: 'Danh sách', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm nhiệm vụ' }).fill('kiem tra du lieu');
  await expect(page.getByRole('button', { name: /Viết tài liệu/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Kiểm tra dữ liệu/ }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByLabel('Nội dung bình luận').fill('Đã kiểm tra các trường dữ liệu.');
  await drawer.getByRole('button', { name: 'Gửi bình luận' }).click();
  await drawer.getByLabel('Chọn tệp', { exact: false }).setInputFiles({
    name: 'nghiem-thu.txt', mimeType: 'text/plain', buffer: Buffer.from('Dữ liệu kiểm thử'),
  });
  await drawer.getByRole('button', { name: 'Đính kèm tệp' }).click();
  const link = drawer.getByRole('link', { name: 'nghiem-thu.txt' });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('nghiem-thu.txt');
  await drawer.getByRole('combobox', { name: 'Trạng thái nhiệm vụ', exact: true }).selectOption({ label: 'Hoàn thành' });
  await drawer.getByRole('button', { name: 'Lưu nhiệm vụ', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Báo cáo tiến độ' })).toContainText('50%');
  await page.reload();
  await page.getByRole('button', { name: /Kiểm tra dữ liệu/ }).click();
  await expect(drawer.getByText('Đã kiểm tra các trường dữ liệu.')).toBeVisible();
  await expect(link).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
