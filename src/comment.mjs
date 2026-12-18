export const marker = '<!-- drupal-config-review -->';

export async function updateComment({ apiUrl = 'https://api.github.com', repository, number, token, summary,
  fetchImpl = globalThis.fetch, warn = () => {} }) {
  if (!token) throw new Error('github-token is required when comment is true.');
  const root = `${apiUrl.replace(/\/$/, '')}/repos/${repository}`;
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json', 'User-Agent': 'drupal-config-review' };
  const request = async (url, options = {}) => {
    const response = await fetchImpl(url, { ...options, headers });
    if (response.status === 403) {
      warn('Cannot write the pull request comment. Grant pull-requests: write to the GitHub token.');
      return undefined;
    }
    if (!response.ok) throw new Error(`GitHub comment request failed (HTTP ${response.status}).`);
    return response;
  };
  let existing;
  for (let page = 1; !existing; page++) {
    const response = await request(`${root}/issues/${number}/comments?per_page=100&page=${page}`);
    if (!response) return;
    const comments = await response.json();
    existing = comments.find((comment) => typeof comment.body === 'string' && comment.body.includes(marker));
    if (comments.length < 100) break;
  }
  const url = existing ? `${root}/issues/comments/${existing.id}` : `${root}/issues/${number}/comments`;
  await request(url, { method: existing ? 'PATCH' : 'POST', body: JSON.stringify({ body: `${marker}\n${summary}` }) });
}
