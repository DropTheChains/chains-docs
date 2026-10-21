'use strict';

const {
  fetchGitHubRepos,
  fetchStarredRepos,
  readSnapshot,
} = require('./fetch-repos');

const DEFAULT_USERNAME = 'DropTheChains';
const CACHE_TTL = 10 * 60 * 1000;

/** 开发模式下同一进程内会多次加载内容，这里做一层短时缓存，避免重复请求 GitHub。 */
let cache = null;

/**
 * 构建时抓取 GitHub 公开仓库（以及 Star 过的仓库），并作为全局数据提供给 /projects 页面。
 *
 * 仓库抓取失败（断网、限额用尽等）时回退到仓库内的快照文件；
 * Star 列表失败时只隐藏该区块，不影响整页构建。
 * 两种情况都保证 `docusaurus build` 不会因为 GitHub API 不可用而失败。
 *
 * @type {import('@docusaurus/types').PluginModule}
 */
module.exports = function githubProjectsPlugin(_context, options = {}) {
  const username = options.username || process.env.GITHUB_USERNAME || DEFAULT_USERNAME;
  const token = options.token || process.env.GITHUB_TOKEN || '';

  return {
    name: 'github-projects',

    async loadContent() {
      if (cache && cache.username === username && Date.now() - cache.at < CACHE_TTL) {
        return cache.data;
      }

      try {
        const [repos, starred] = await Promise.all([
          fetchGitHubRepos(username, {token}),
          fetchStarredRepos(username, {token}).catch((error) => {
            console.warn(
              `[github-projects] Star 列表抓取失败（${error.message}），本次不展示该区块`,
            );
            const snapshot = readSnapshot();
            return snapshot?.starred ?? [];
          }),
        ]);

        if (repos.length === 0) {
          throw new Error('该账号下没有可展示的公开仓库');
        }

        const data = {
          username,
          repos,
          starred,
          fetchedAt: new Date().toISOString(),
          source: 'api',
          error: '',
        };
        cache = {username, at: Date.now(), data};
        console.log(
          `[github-projects] 已从 GitHub API 获取 ${repos.length} 个公开仓库、${starred.length} 个 Star 仓库（@${username}）`,
        );
        return data;
      } catch (error) {
        const snapshot = readSnapshot();
        if (snapshot && snapshot.repos.length > 0) {
          console.warn(
            `[github-projects] 线上抓取失败（${error.message}），已回退到本地快照：` +
              `${snapshot.repos.length} 个仓库、${snapshot.starred.length} 个 Star 仓库`,
          );
          return {
            username: snapshot.username || username,
            repos: snapshot.repos,
            starred: snapshot.starred,
            fetchedAt: snapshot.fetchedAt || new Date().toISOString(),
            source: 'snapshot',
            error: '',
          };
        }
        console.warn(`[github-projects] 线上抓取失败且没有可用快照：${error.message}`);
        return {
          username,
          repos: [],
          starred: [],
          fetchedAt: new Date().toISOString(),
          source: 'empty',
          error: error.message,
        };
      }
    },

    async contentLoaded({content, actions}) {
      actions.setGlobalData(content);
    },
  };
};
