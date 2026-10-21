'use strict';

/**
 * 抓取 GitHub 用户的公开仓库与 Star 过的仓库。
 *
 * 说明：两个接口都是 GitHub REST API 的公开端点，
 * 不需要任何授权（未登录时按 IP 限制 60 次/小时，构建一次共消耗 2 次）。
 * 只有需要读取私有仓库或提高限额时，才需要配置 GITHUB_TOKEN。
 */

const fs = require('node:fs');
const path = require('node:path');

const GITHUB_API = 'https://api.github.com';
const SNAPSHOT_FILE = path.join(__dirname, 'repos.snapshot.json');
const MAX_STARRED = 200;

/** 只保留页面需要的字段，避免把整个 API 响应塞进前端。 */
function normalizeRepo(repo) {
  return {
    name: repo.name,
    description: repo.description || '',
    url: repo.html_url,
    homepage: repo.homepage || '',
    language: repo.language || '',
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    isFork: Boolean(repo.fork),
    isArchived: Boolean(repo.archived),
    pushedAt: repo.pushed_at || repo.updated_at || '',
  };
}

/** Star 过的仓库：额外记录仓库全名（owner/name）与 Star 时间。 */
function normalizeStarredRepo(repo, starredAt) {
  return {
    name: repo.name,
    fullName: repo.full_name || repo.name,
    url: repo.html_url,
    description: repo.description || '',
    language: repo.language || '',
    stars: repo.stargazers_count ?? 0,
    starredAt: starredAt || '',
  };
}

function requestHeaders(token, accept = 'application/vnd.github+json') {
  const headers = {
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'chains-docs-projects',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson(url, headers, timeoutMs) {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    const hint =
      response.status === 403 || response.status === 429
        ? `（GitHub API 限额已用尽，剩余 ${remaining ?? '未知'} 次；可设置 GITHUB_TOKEN 提高限额）`
        : '';
    throw new Error(`GitHub API 请求失败：HTTP ${response.status} ${response.statusText}${hint}`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error('GitHub API 返回了非预期的数据结构');
  }
  return data;
}

/**
 * 拉取用户的全部公开仓库（自动翻页），按最近推送时间倒序返回。
 * @param {string} username
 * @param {{token?: string, timeoutMs?: number}} [options]
 */
async function fetchGitHubRepos(username, options = {}) {
  const {token, timeoutMs = 15000} = options;
  const headers = requestHeaders(token);
  const collected = [];

  for (let page = 1; page <= 10; page += 1) {
    const url =
      `${GITHUB_API}/users/${encodeURIComponent(username)}/repos` +
      `?per_page=100&page=${page}&sort=pushed&type=owner`;
    const batch = await requestJson(url, headers, timeoutMs);

    collected.push(...batch.filter((repo) => !repo.private).map(normalizeRepo));
    if (batch.length < 100) {
      break;
    }
  }

  // 防御性排序：最近推送的仓库排在最前面
  return collected.sort((a, b) => (a.pushedAt < b.pushedAt ? 1 : -1));
}

/**
 * 拉取用户 Star 过的仓库（按 Star 时间倒序）。
 * 使用 star+json 媒体类型，才能拿到 starred_at 时间。
 * @param {string} username
 * @param {{token?: string, timeoutMs?: number}} [options]
 */
async function fetchStarredRepos(username, options = {}) {
  const {token, timeoutMs = 15000} = options;
  const headers = requestHeaders(token, 'application/vnd.github.star+json');
  const collected = [];

  for (let page = 1; page <= 5 && collected.length < MAX_STARRED; page += 1) {
    const url =
      `${GITHUB_API}/users/${encodeURIComponent(username)}/starred` +
      `?per_page=100&page=${page}&sort=created&direction=desc`;
    const batch = await requestJson(url, headers, timeoutMs);

    for (const item of batch) {
      // star+json 返回 {starred_at, repo}，普通 json 直接返回仓库对象
      const repo = item.repo || item;
      if (repo && !repo.private) {
        collected.push(normalizeStarredRepo(repo, item.starred_at));
      }
      if (collected.length >= MAX_STARRED) {
        break;
      }
    }

    if (batch.length < 100) {
      break;
    }
  }

  return collected.sort((a, b) => (a.starredAt < b.starredAt ? 1 : -1));
}

function readSnapshot() {
  try {
    const raw = fs.readFileSync(SNAPSHOT_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.repos)) {
      return null;
    }
    if (!Array.isArray(parsed.starred)) {
      parsed.starred = [];
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSnapshot(data) {
  const payload = {
    username: data.username,
    fetchedAt: data.fetchedAt,
    repos: data.repos,
    starred: data.starred || [],
  };
  fs.writeFileSync(SNAPSHOT_FILE, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return SNAPSHOT_FILE;
}

module.exports = {
  GITHUB_API,
  SNAPSHOT_FILE,
  fetchGitHubRepos,
  fetchStarredRepos,
  normalizeRepo,
  normalizeStarredRepo,
  readSnapshot,
  writeSnapshot,
};
