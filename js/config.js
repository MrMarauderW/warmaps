// Site settings. On *.github.io the owner and repo are detected from the address automatically.
export const CONFIG = {
  owner: 'MrMarauderW',
  repo: 'warmaps',
  dataBranch: 'data',                   // campaigns live on this branch, separate from the site itself
  legacyDataPath: 'data/campaign.json', // older single-campaign file, used once to migrate
  // "Log in with GitHub" (optional). Fill these in after following SETUP.md; leave empty to use tokens.
  auth: {
    clientId: '',
    proxy: '',
    appInstallUrl: '',
  },
};

export function siteInfo() {
  let { owner, repo } = CONFIG;
  const host = location.hostname;
  if (host.endsWith('.github.io')) {
    owner = host.split('.')[0];
    const first = location.pathname.split('/').filter(Boolean)[0];
    repo = first || host;
  }
  return { ...CONFIG, owner, repo };
}

// Where campaigns are read from and saved to.
// Default: this repo's data branch. Other groups: ?repo=owner/name (their own data-only repo).
export function dataInfo(site) {
  const q = new URLSearchParams(location.search);
  const ext = q.get('repo');
  if (ext && /^[\w.-]+\/[\w.-]+$/.test(ext)) {
    const [owner, repo] = ext.split('/');
    const branch = q.get('branch');
    return { owner, repo, branch: branch && /^[\w.-]{1,100}$/.test(branch) ? branch : 'main', external: true };
  }
  return { owner: site.owner, repo: site.repo, branch: site.dataBranch, external: false };
}
