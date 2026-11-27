import { test } from '../fixtures/test';
import { ManageChannelsPage } from '../pages/ManageChannelsPage';
import { loadChannels, CHANNEL_DATA_FILE } from '../utils/channelData';

// DRY_RUN=true fills and validates every field but does not click "Add Channel".
const DRY_RUN = /^(1|true|yes)$/i.test(process.env.DRY_RUN ?? '');

// One test per Excel row with Execute = Yes (test-data/channels.xlsx, sheet "Channels").
const channels = loadChannels();

test.describe('Manage Channels - Add Channel (data-driven from Excel)', () => {
  test.beforeAll(() => {
    if (!channels.length) throw new Error(`No rows with Execute = Yes in ${CHANNEL_DATA_FILE}`);
  });

  // Already logged in (tests/auth.setup.ts): open the page directly.
  test.beforeEach(async ({ page }) => {
    const manageChannels = new ManageChannelsPage(page);
    await manageChannels.goto();
    await manageChannels.openAddChannelTab();
  });

  for (const channel of channels) {
    // Keep the title stable (no {{timestamp}} name): workers re-load this file and titles must match.
    test(`${channel.testCaseId}: add ${channel.channelType} channel (Excel row ${channel.rowNumber})`, async ({ page }) => {
      test.info().annotations.push({ type: 'channelName', description: channel.channelName });
      const manageChannels = new ManageChannelsPage(page);

      await test.step('Fill all fields from Excel', async () => {
        await manageChannels.fillChannelForm(channel);
      });

      if (DRY_RUN) {
        await test.step('DRY_RUN: verify form is complete (Add Channel enabled), do not submit', async () => {
          await manageChannels.expectReadyToSubmit();
        });
        return;
      }

      await test.step('Click Add Channel > approve "Add Confirmation" popup > verify success', async () => {
        const message = await manageChannels.submitAndVerify();
        test.info().annotations.push({ type: 'result', description: message });
      });
    });
  }
});
