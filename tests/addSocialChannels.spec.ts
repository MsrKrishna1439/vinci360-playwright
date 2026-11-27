import { test } from '../fixtures/test';
import { ManageChannelsPage } from '../pages/ManageChannelsPage';
import { loadSocialChannels, SOCIAL_CHANNEL_FILE } from '../utils/socialChannelData';

// DRY_RUN=true fills and validates every field but does not click "Add Channel".
const DRY_RUN = /^(1|true|yes)$/i.test(process.env.DRY_RUN ?? '');

// One test per channel in test-data/social-channels.xlsx (YouTube / Instagram / Twitter sheets).
const channels = loadSocialChannels();

test.describe('Manage Channels - add social media channels (YouTube / Instagram / Twitter)', () => {
  if (!channels.length) {
    test('no channels to add', () => {
      test.skip(true, `No rows to add in ${SOCIAL_CHANNEL_FILE} (all Execute = No, or filtered out by PLATFORM)`);
    });
    return;
  }

  test.beforeEach(async ({ page }) => {
    const manageChannels = new ManageChannelsPage(page);
    await manageChannels.goto();
    await manageChannels.openAddChannelTab();
  });

  for (const channel of channels) {
    test(`${channel.platform}: ${channel.channelName} [${channel.sheet} row ${channel.rowNumber}]`, async ({ page }) => {
      test.info().annotations.push(
        { type: 'link', description: channel.url },
        { type: 'group', description: channel.groups.join('; ') },
      );
      const manageChannels = new ManageChannelsPage(page);

      await test.step(`Fill ${channel.platform} channel: ${channel.url}`, async () => {
        await manageChannels.fillChannelForm(channel);
      });

      if (DRY_RUN) {
        await test.step('DRY_RUN: verify form is complete (Add Channel enabled), do not submit', async () => {
          await manageChannels.expectReadyToSubmit();
        });
        return;
      }

      await test.step('Click Add Channel > confirm > verify success', async () => {
        const message = await manageChannels.submitAndVerify();
        test.info().annotations.push({ type: 'result', description: message });
      });
    });
  }
});
