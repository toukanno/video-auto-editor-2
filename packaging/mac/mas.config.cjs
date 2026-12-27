const path = require('node:path');
const { build } = require('../../package.json');

module.exports = {
  ...build,
  forceCodeSigning: true,
  mac: {
    ...build.mac,
    category: 'public.app-category.video',
    icon: process.env.MAS_ICON_PATH,
    target: 'mas',
  },
  extraFiles: [
    { from: process.env.MAS_FFMPEG_PATH, to: 'Helpers/ffmpeg' },
    { from: process.env.MAS_FFMPEG_NOTICES, to: 'Resources/FFmpeg-notices.txt' },
  ],
  mas: {
    provisioningProfile: process.env.MAS_PROFILE_PATH,
    entitlements: path.join(__dirname, 'entitlements.mas.plist'),
    entitlementsInherit: path.join(__dirname, 'entitlements.mas.inherit.plist'),
    binaries: ['Helpers/ffmpeg'],
  },
};
