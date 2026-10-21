# Website

This website is built using [Docusaurus](https://docusaurus.io/), a modern static website generator.

## Installation

```bash
yarn
```

## Local Development

```bash
yarn start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
yarn build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Deployment

Using SSH:

```bash
USE_SSH=true yarn deploy
```

Not using SSH:

```bash
GIT_USER=<Your GitHub username> yarn deploy
```

If you are using GitHub pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.

## 项目页（/projects）

顶部导航栏的「项目」页会展示 GitHub 账号下的全部公开仓库：左侧是仓库目录（「全部项目」+「Star 过的」两个分组），右侧是项目卡片，点击卡片跳转到对应的 GitHub 仓库。Star 过的仓库按 Star 时间倒序排列，可直接跳转到对方的 GitHub 仓库。

相关文件：

| 文件 | 作用 |
| --- | --- |
| `plugins/github-projects/index.js` | 构建时抓取仓库数据，注入为 Docusaurus 全局数据 |
| `plugins/github-projects/fetch-repos.js` | GitHub API 请求与数据整理逻辑 |
| `plugins/github-projects/repos.snapshot.json` | 抓取失败时使用的本地快照 |
| `src/components/GithubProjects/` | 页面组件与样式 |
| `src/pages/projects.tsx` | `/projects` 路由 |

### 数据来源与授权

数据来自 GitHub REST API 的两个公开端点，**不需要任何授权**（未登录时按 IP 限制 60 次/小时，构建一次共消耗 2 次）：

- `GET /users/{username}/repos`：账号下的公开仓库（卡片与「全部项目」）
- `GET /users/{username}/starred`：Star 过的仓库（「Star 过的」分组，需 `star+json` 媒体类型才能拿到 Star 时间）

需要以下场景时才配置 token（读取私有仓库或提高限额）：

```bash
GITHUB_TOKEN=ghp_xxx npm run build
```

也可以在 `docusaurus.config.ts` 里通过插件选项覆盖用户名：

```ts
plugins: [['./plugins/github-projects', {username: 'DropTheChains'}]],
```

### 数据更新

每次构建都会实时请求 GitHub，新仓库部署后自动出现。若构建环境无法访问 GitHub（或限额用尽），会回退到 `repos.snapshot.json`，不会导致构建失败；只有 Star 列表抓取失败时，仅隐藏「Star 过的」分组。

手动刷新快照：

```bash
npm run update:projects
```
