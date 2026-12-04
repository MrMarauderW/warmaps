// Where the campaign data lives on GitHub.
// On *.github.io the owner and repo are detected from the URL automatically;
// these values are used when you open the site anywhere else (e.g. locally).
export const CONFIG = {
  owner: 'Andriciuc',
  repo: 'warmaps',
  branch: 'main',
  dataPath: 'data/campaign.json',
};

export function repoInfo() {
  let { owner, repo } = CONFIG;
  const host = location.hostname;
  if (host.endsWith('.github.io')) {
    owner = host.split('.')[0];
    const first = location.pathname.split('/').filter(Boolean)[0];
    repo = first || host;
  }
  return { ...CONFIG, owner, repo };
}
