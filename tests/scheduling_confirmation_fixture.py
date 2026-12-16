"""Assert that scheduling never opens a website acknowledgment dialog."""
from playwright.sync_api import expect


def assert_direct_scheduling(page):
    """Fail if any of the removed scheduling gate controls reappear."""
    expect(page.locator('dialog.mft-consultation-gate,[data-mft-account-ack],[data-mft-consultation-ack],[data-consultation-continue]')).to_have_count(0)
