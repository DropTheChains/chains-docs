import React from 'react';
import Layout from '@theme/Layout';
import GithubProjects from '../components/GithubProjects';

export default function ProjectsPage(): React.JSX.Element {
  return (
    <Layout
      title="项目"
      description="DropTheChains 在 GitHub 上开源的仓库与项目索引">
      <GithubProjects />
    </Layout>
  );
}
