import React, {useMemo, useState} from 'react';
import clsx from 'clsx';
import useGlobalData from '@docusaurus/useGlobalData';
import styles from './styles.module.css';

/** 构建时由 plugins/github-projects 注入的仓库数据 */
type GithubRepo = {
  name: string;
  description: string;
  url: string;
  homepage: string;
  language: string;
  stars: number;
  forks: number;
  topics: string[];
  isFork: boolean;
  isArchived: boolean;
  pushedAt: string;
};

/** Star 过的仓库（别人的仓库） */
type StarredRepo = {
  name: string;
  fullName: string;
  url: string;
  description: string;
  language: string;
  stars: number;
  starredAt: string;
};

type GithubProjectsData = {
  username: string;
  repos: GithubRepo[];
  starred: StarredRepo[];
  fetchedAt: string;
  source: 'api' | 'snapshot' | 'empty';
};

type RepoFilter = 'all' | 'origin' | 'fork';

/** 左侧分类选项卡：我的仓库 / 我 Star 过的仓库 */
type ProjectView = 'repos' | 'starred';

/** GitHub 官方语言配色，未知语言使用中性灰 */
const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572a5',
  Java: '#b07219',
  Kotlin: '#a97bff',
  Go: '#00add8',
  Rust: '#dea584',
  C: '#555555',
  'C++': '#f34b7d',
  'C#': '#178600',
  Vue: '#41b883',
  HTML: '#e34c26',
  CSS: '#563d7c',
  SCSS: '#c6538c',
  Shell: '#89e051',
  Swift: '#f05138',
  PHP: '#4f5d95',
  Ruby: '#701516',
  Dart: '#00b4ab',
  Lua: '#000080',
  Dockerfile: '#384d54',
  'Jupyter Notebook': '#da5b0b',
  MDX: '#fcb32c',
  Markdown: '#083fa1',
};

const FILTERS: {value: RepoFilter; label: string}[] = [
  {value: 'all', label: '全部'},
  {value: 'origin', label: '原创'},
  {value: 'fork', label: 'Fork'},
];

function formatDate(iso: string): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

function anchorId(name: string): string {
  return `repo-${name}`;
}

/** 60.3k / 8.7k / 499 */
function formatStars(stars: number): string {
  if (stars >= 1000) {
    return `${(stars / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(stars);
}

function StarIcon({className}: {className?: string}) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      width="11"
      height="11"
      aria-hidden="true"
      fill="currentColor">
      <path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z" />
    </svg>
  );
}

function RepoIcon() {
  return (
    <svg
      className={styles.repoIcon}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      fill="currentColor">
      <path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1V1.5H4.5a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.25.25 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      className={styles.searchIcon}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      fill="currentColor">
      <path d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215ZM11.5 7a4.499 4.499 0 1 0-8.997 0A4.499 4.499 0 0 0 11.5 7Z" />
    </svg>
  );
}

export default function GithubProjects(): React.JSX.Element {
  const globalData = useGlobalData();
  const data = globalData['github-projects']?.default as
    | GithubProjectsData
    | undefined;

  const repos = useMemo(() => data?.repos ?? [], [data]);
  const starred = useMemo(() => data?.starred ?? [], [data]);
  const username = data?.username ?? 'DropTheChains';
  const profileUrl = `https://github.com/${username}`;

  // 没有自己的仓库时直接落到 Star 分类，避免打开页面就是空的
  const [view, setView] = useState<ProjectView>(
    repos.length === 0 && starred.length > 0 ? 'starred' : 'repos',
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<RepoFilter>('all');
  const [navOpen, setNavOpen] = useState(false);

  const isStarredView = view === 'starred';

  const switchView = (next: ProjectView) => {
    setView(next);
    // 两个分类的搜索与筛选互不影响，切换时重置
    setQuery('');
    setFilter('all');
    setNavOpen(false);
  };

  const counts = useMemo(
    () => ({
      all: repos.length,
      origin: repos.filter((repo) => !repo.isFork).length,
      fork: repos.filter((repo) => repo.isFork).length,
    }),
    [repos],
  );

  const visibleRepos = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return repos.filter((repo) => {
      if (filter === 'origin' && repo.isFork) {
        return false;
      }
      if (filter === 'fork' && !repo.isFork) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return [repo.name, repo.description, repo.language, ...repo.topics]
        .join(' ')
        .toLowerCase()
        .includes(keyword);
    });
  }, [repos, filter, query]);

  const visibleStarred = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) {
      return starred;
    }
    return starred.filter((repo) =>
      [repo.fullName, repo.name, repo.description, repo.language]
        .join(' ')
        .toLowerCase()
        .includes(keyword),
    );
  }, [starred, query]);

  const showSidebar = repos.length > 0 || starred.length > 0;
  const visibleCount = isStarredView
    ? visibleStarred.length
    : visibleRepos.length;

  return (
    <div className={styles.page}>
      {showSidebar && (
        <>
          <div
            className={clsx(styles.backdrop, navOpen && styles.backdropVisible)}
            onClick={() => setNavOpen(false)}
            aria-hidden="true"
          />
          <aside
            id="projects-sidebar"
            className={clsx(styles.sidebar, navOpen && styles.sidebarOpen)}>
            <div className={styles.profile}>
              <a
                className={styles.profileLink}
                href={profileUrl}
                target="_blank"
                rel="noreferrer noopener">
                <svg
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                  aria-hidden="true"
                  fill="currentColor">
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
                </svg>
                <span>@{username}</span>
              </a>
              <span className={styles.profileMeta}>
                GitHub · {repos.length} 个公开仓库
              </span>
            </div>

            <nav aria-label="项目分类">
              <p className={styles.sidebarTitle}>项目分类</p>
              <ul className={styles.navList}>
                {repos.length > 0 && (
                  <li>
                    <button
                      type="button"
                      className={clsx(
                        styles.navItem,
                        !isStarredView && styles.navItemActive,
                      )}
                      onClick={() => switchView('repos')}
                      aria-current={!isStarredView ? 'page' : undefined}>
                      <RepoIcon />
                      <span className={styles.navItemName}>全部项目</span>
                      <span className={styles.navItemCount}>{repos.length}</span>
                    </button>
                  </li>
                )}
                {starred.length > 0 && (
                  <li>
                    <button
                      type="button"
                      className={clsx(
                        styles.navItem,
                        isStarredView && styles.navItemActive,
                      )}
                      onClick={() => switchView('starred')}
                      aria-current={isStarredView ? 'page' : undefined}>
                      <StarIcon className={styles.navIcon} />
                      <span className={styles.navItemName}>Star 过的</span>
                      <span className={styles.navItemCount}>
                        {starred.length}
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            </nav>

            <a
              className={styles.profileFooter}
              href={profileUrl}
              target="_blank"
              rel="noreferrer noopener">
              在 GitHub 查看主页 <span aria-hidden="true">↗</span>
            </a>
          </aside>
        </>
      )}

      <main className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>{isStarredView ? 'Star 过的' : '项目'}</h1>
          <p className={styles.subtitle}>
            {isStarredView
              ? '这里是我在 GitHub 上 Star 过的仓库，按 Star 时间倒序排列。点击任意卡片即可跳转到对应的 GitHub 仓库查看源码。'
              : '这里是我在 GitHub 上开源的仓库合集，涵盖笔记、全栈练习与各种实验性项目。点击任意卡片即可跳转到对应的 GitHub 仓库查看源码。'}
          </p>
          <p className={styles.meta}>
            {isStarredView
              ? `共 ${starred.length} 个 Star 仓库`
              : `共 ${repos.length} 个公开仓库`}
            {data?.fetchedAt && ` · 数据同步于 ${formatDate(data.fetchedAt)}`}
          </p>
        </header>

        {!showSidebar ? (
          <div className={styles.empty}>
            <p>暂时没有读取到仓库数据。</p>
            <p>
              可以直接前往{' '}
              <a href={profileUrl} target="_blank" rel="noreferrer noopener">
                GitHub 主页
              </a>{' '}
              查看全部项目。
            </p>
          </div>
        ) : (
          <>
            <div className={styles.toolbar}>
              {showSidebar && (
                <button
                  type="button"
                  className={styles.navToggle}
                  onClick={() => setNavOpen((open) => !open)}
                  aria-expanded={navOpen}
                  aria-controls="projects-sidebar">
                  <svg
                    viewBox="0 0 16 16"
                    width="14"
                    height="14"
                    aria-hidden="true"
                    fill="currentColor">
                    <path d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 5A.75.75 0 0 1 1.75 7h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 7.75Zm0 5a.75.75 0 0 1 .75-.75h12.5a.75.75 0 0 1 0 1.5H1.75a.75.75 0 0 1-.75-.75Z" />
                  </svg>
                  项目分类
                </button>
              )}

              <div className={styles.searchWrap}>
                <SearchIcon />
                <input
                  type="search"
                  className={styles.search}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={
                    isStarredView
                      ? '搜索仓库名、描述或语言…'
                      : '搜索项目名称、描述或语言…'
                  }
                  aria-label={isStarredView ? '搜索 Star 过的项目' : '搜索项目'}
                />
              </div>

              {!isStarredView && (
                <div
                  className={styles.filters}
                  role="group"
                  aria-label="项目筛选">
                  {FILTERS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={clsx(
                        styles.filter,
                        filter === item.value && styles.filterActive,
                      )}
                      onClick={() => setFilter(item.value)}
                      aria-pressed={filter === item.value}>
                      {item.label}
                      <span className={styles.filterCount}>
                        {counts[item.value]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.grid}>
              {isStarredView
                ? visibleStarred.map((repo) => {
                    const color =
                      (repo.language && LANGUAGE_COLORS[repo.language]) ||
                      '#8b949e';
                    const starredAt = formatDate(repo.starredAt);

                    return (
                      <a
                        key={repo.fullName}
                        className={styles.card}
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer noopener">
                        <div className={styles.cardHead}>
                          <RepoIcon />
                          <span className={styles.cardName}>
                            {repo.fullName}
                          </span>
                        </div>

                        <p className={styles.cardDesc}>
                          {repo.description || '暂无描述'}
                        </p>

                        <div className={styles.cardMeta}>
                          {repo.language && (
                            <span className={styles.language}>
                              <i
                                className={styles.languageDot}
                                style={{backgroundColor: color}}
                                aria-hidden="true"
                              />
                              {repo.language}
                            </span>
                          )}
                          <span className={styles.stat}>
                            <StarIcon />
                            {formatStars(repo.stars)}
                          </span>
                          {starredAt && (
                            <span className={styles.date}>
                              {starredAt} 收藏
                            </span>
                          )}
                        </div>

                        <span className={styles.cardCta}>
                          在 GitHub 查看 <span aria-hidden="true">↗</span>
                        </span>
                      </a>
                    );
                  })
                : visibleRepos.map((repo) => {
                const color =
                  (repo.language && LANGUAGE_COLORS[repo.language]) || '#8b949e';
                const pushedAt = formatDate(repo.pushedAt);

                return (
                  <a
                    key={repo.name}
                    id={anchorId(repo.name)}
                    className={styles.card}
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer noopener">
                    <div className={styles.cardHead}>
                      <RepoIcon />
                      <span className={styles.cardName}>{repo.name}</span>
                      {repo.isFork && (
                        <span className={styles.badge}>Fork</span>
                      )}
                      {repo.isArchived && (
                        <span className={styles.badgeMuted}>已归档</span>
                      )}
                    </div>

                    <p className={styles.cardDesc}>
                      {repo.description || '暂无描述'}
                    </p>

                    {repo.topics.length > 0 && (
                      <ul className={styles.topics}>
                        {repo.topics.slice(0, 4).map((topic) => (
                          <li key={topic}>{topic}</li>
                        ))}
                      </ul>
                    )}

                    <div className={styles.cardMeta}>
                      {repo.language && (
                        <span className={styles.language}>
                          <i
                            className={styles.languageDot}
                            style={{backgroundColor: color}}
                            aria-hidden="true"
                          />
                          {repo.language}
                        </span>
                      )}
                      {repo.stars > 0 && (
                        <span className={styles.stat}>
                          <svg
                            viewBox="0 0 16 16"
                            width="12"
                            height="12"
                            aria-hidden="true"
                            fill="currentColor">
                            <path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z" />
                          </svg>
                          {repo.stars}
                        </span>
                      )}
                      {repo.forks > 0 && (
                        <span className={styles.stat}>
                          <svg
                            viewBox="0 0 16 16"
                            width="12"
                            height="12"
                            aria-hidden="true"
                            fill="currentColor">
                            <path d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z" />
                          </svg>
                          {repo.forks}
                        </span>
                      )}
                      {pushedAt && (
                        <span className={styles.date}>{pushedAt} 更新</span>
                      )}
                    </div>

                    <span className={styles.cardCta}>
                      在 GitHub 查看 <span aria-hidden="true">↗</span>
                    </span>
                  </a>
                );
              })}
            </div>

            {visibleCount === 0 && (
              <div className={styles.empty}>
                <p>没有匹配的项目。</p>
                <button
                  type="button"
                  className={styles.clearButton}
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}>
                  清除筛选条件
                </button>
              </div>
            )}

            <p className={styles.footnote}>
              以上仓库信息在构建站点时通过 GitHub 公开 API 自动获取，新增仓库部署后即可看到。
            </p>
          </>
        )}
      </main>
    </div>
  );
}
