// Automatically discovers audio files inside /samples/** at dev and build time.
// Any new subfolder or audio file added under /samples/ is picked up automatically.
const rawSampleModules = import.meta.glob(
  '/samples/**/*.{wav,WAV,mp3,MP3,ogg,OGG,m4a,M4A,aac,AAC,flac,FLAC,aif,AIF,aiff,AIFF}',
  { eager: true, query: '?url', import: 'default' }
);

function formatFolderLabel(folder) {
  if (!folder || folder === 'root') return 'Root';
  return folder
    .split('/')
    .map((segment) =>
      segment
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
    )
    .join(' / ');
}

function stripExtension(fileName) {
  return fileName.replace(/\.[^.]+$/, '');
}

export const SAMPLE_LIBRARY = Object.entries(rawSampleModules)
  .map(([path, url]) => {
    // path looks like "/samples/kicks/VEH1 Hard Kick - 001.wav"
    const relative = path.replace(/^\/samples\//, '');
    const parts = relative.split('/');
    const fileName = parts[parts.length - 1];
    const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : 'root';
    return {
      id: path,
      path: relative,
      fileName,
      name: stripExtension(fileName),
      folder,
      folderLabel: formatFolderLabel(folder),
      url,
    };
  })
  .sort((a, b) => a.folder.localeCompare(b.folder) || a.fileName.localeCompare(b.fileName));

export const SAMPLE_FOLDERS = Array.from(
  new Set(SAMPLE_LIBRARY.map((item) => item.folder))
)
  .sort((a, b) => a.localeCompare(b))
  .map((id) => ({
    id,
    label: formatFolderLabel(id),
    count: SAMPLE_LIBRARY.filter((item) => item.folder === id).length,
  }));

const CHANNEL_FOLDER_HINTS = {
  kick: ['kicks', 'kick', '808', '808s'],
  snare: ['snares', 'snare'],
  clap: ['claps', 'clap'],
  chh: ['closed hats', 'closed-hats', 'hihats', 'hi-hats', 'hats', 'hh', 'chh'],
  ohh: ['open hats', 'open-hats', 'hihats', 'hi-hats', 'hats', 'ohh'],
  rim: ['rims', 'rim', 'perc', 'percussion', 'rimshots'],
  tom: ['toms', 'tom'],
  crash: ['crashes', 'crash', 'cymbals', 'rides', 'ride'],
};

export function getDefaultFolderForChannel(channelId, folders = SAMPLE_FOLDERS) {
  const hints = CHANNEL_FOLDER_HINTS[channelId] || [];
  for (const hint of hints) {
    const match = folders.find((f) => {
      const lower = f.id.toLowerCase();
      return lower === hint || lower.endsWith(`/${hint}`) || lower.includes(hint);
    });
    if (match) return match.id;
  }
  return 'all';
}
