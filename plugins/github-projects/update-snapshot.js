'use strict';

/**
 * 手动刷新 GitHub 项目快照：`npm run update:projects`
 *
 * 平时构建会直接请求 GitHub API；快照只在抓取失败时兜底使用。
 * 想在没有网络的环境里构建、或者提前固定一份数据时，运行这个脚本即可。
 */

const {
  fetchGitHubRepos,
  fetchStarredRepos,
  writeSnapshot,
} = require('./fetch-repos');

const DEFAULT_USERNAME = 'DropTheChains';

async function main() {
  const username = process.argv[2] || process.env.GITHUB_USERNAME || DEFAULT_USERNAME;
  const token = process.env.GITHUB_TOKEN || '';

  console.log(`正在获取 @${username} 的公开仓库与 Star 列表…`);
  const [repos, starred] = await Promise.all([
    fetchGitHubRepos(username, {token}),
    fetchStarredRepos(username, {token}),
  ]);

  const file = writeSnapshot({
    username,
    fetchedAt: new Date().toISOString(),
    repos,
    starred,
  });

  console.log(
    `已写入 ${repos.length} 个仓库、${starred.length} 个 Star 仓库到 ${file}`,
  );
}

main().catch((error) => {
  console.error(`更新快照失败：${error.message}`);
  process.exitCode = 1;
});
