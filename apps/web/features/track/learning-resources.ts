interface Tutorial {
  topic: RegExp;
  label: string;
  href: string;
}

// Match specific topics before their broader documentation.
const tutorials: Tutorial[] = [
  {
    topic: /\btransit gateway\b/i,
    label: 'AWS Transit Gateway walkthrough',
    href: 'https://docs.aws.amazon.com/vpc/latest/tgw/tgw-getting-started-console.html',
  },
  {
    topic: /\bvpc peering\b/i,
    label: 'AWS VPC peering guide',
    href: 'https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html',
  },
  {
    topic: /\bdirect connect\b/i,
    label: 'AWS Direct Connect walkthrough',
    href: 'https://docs.aws.amazon.com/directconnect/latest/UserGuide/toolkit-classic.html',
  },
  {
    topic: /\b(?:site.to.site|vpn)\b/i,
    label: 'AWS Site-to-Site VPN walkthrough',
    href: 'https://docs.aws.amazon.com/vpn/latest/s2svpn/SetUpVPNConnections.html',
  },
  {
    topic: /\b(?:cidr|subnet(?:s|ting)?|vpcs?)\b/i,
    label: 'AWS guide to planning a VPC and subnets',
    href: 'https://docs.aws.amazon.com/en_en/vpc/latest/userguide/vpc-getting-started.html',
  },
  {
    topic: /\b(?:event loop|nextTick)\b/i,
    label: 'Node.js event loop guide',
    href: 'https://nodejs.org/learn/asynchronous-work/event-loop-timers-and-nexttick',
  },
  {
    topic: /\bexpress(?:\.js)? (?:routing|middleware|api)\b/i,
    label: 'Express routing guide',
    href: 'https://expressjs.com/en/guide/routing/',
  },
  {
    topic: /\bnext\.js\b/i,
    label: 'Next.js App Router course',
    href: 'https://nextjs.org/learn/dashboard-app',
  },
  {
    topic: /\breact\b/i,
    label: 'React quick start',
    href: 'https://react.dev/learn',
  },
  {
    topic: /\btypescript\b/i,
    label: 'TypeScript everyday types',
    href: 'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
  },
  {
    topic: /\bpostgres(?:ql)?\b/i,
    label: 'PostgreSQL tutorial',
    href: 'https://www.postgresql.org/docs/current/tutorial.html',
  },
  {
    topic: /\b(?:docker|dockerfile)\b/i,
    label: 'Docker containers learning path',
    href: 'https://docs.docker.com/learn/paths/get-started-with-docker-containers/',
  },
  {
    topic: /\b(?:kubernetes|k8s|kubectl)\b/i,
    label: 'Kubernetes basics walkthrough',
    href: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/',
  },
  {
    topic: /\bterraform\b/i,
    label: 'Terraform tutorials',
    href: 'https://docs.hashicorp.com/terraform/tutorials',
  },
  {
    topic: /\bgithub actions\b/i,
    label: 'GitHub Actions quickstart',
    href: 'https://docs.github.com/en/actions/get-started/quickstart',
  },
  {
    topic: /\b(?:opentelemetry|otel)\b/i,
    label: 'OpenTelemetry for Node.js',
    href: 'https://opentelemetry.io/docs/languages/js/getting-started/nodejs/',
  },
  {
    topic: /\bpytest\b/i,
    label: 'pytest quickstart',
    href: 'https://docs.pytest.org/en/stable/getting-started.html',
  },
  {
    topic: /\bpandas\b/i,
    label: 'pandas getting started tutorials',
    href: 'https://pandas.pydata.org/docs/getting_started/intro_tutorials/',
  },
];

export function getTaskTutorials(title: string, learningFocus: string) {
  const taskTitle = typeof title === 'string' ? title.trim() : '';
  const focus = typeof learningFocus === 'string' ? learningFocus : '';
  const titleMatches = tutorials.filter(({ topic }) => topic.test(taskTitle));
  const matches = titleMatches.length
    ? titleMatches
    : tutorials.filter(({ topic }) => topic.test(focus));
  if (matches.length) return matches.slice(0, 2);

  const topic = (taskTitle || focus).slice(0, 180) || 'software engineering';
  const query = new URLSearchParams({ q: `${topic} tutorial` });
  return [{ label: 'Search for a tutorial', href: `https://www.google.com/search?${query}` }];
}
