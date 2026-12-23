/**
 * Every word on the site lives in this file. Edit it, and the ship, the plain page, the addresses,
 * the timeline and the tools chart all follow. AGENTS.md says how to add a job.
 *
 * Where things are drawn is kept apart, in `src/ship`, so words can change without touching graphics.
 */
import type { JobLayoutName, SceneName } from './ship/scenes';

export interface Link {
  name: string;
  href: string;
  /** Shown beside the name. */
  about: string;
}

/** A button on a piece of work. */
export type Control =
  /** Shows one of the example's steps, counted from 0. */
  | { label: string; step: number }
  /** Moves the example's slider, from 0 to 1. */
  | { label: string; level: number }
  /** Plays the example again, and may add a line to its log. */
  | { label: string; again: true; adds?: string }
  /** Does the same as typing this. */
  | { label: string; command: string };

export interface Example {
  /** Which drawing from `src/ship/scenes.ts` to use. */
  scene: SceneName;
  controls: Control[];
  /** One caption for each step. A single caption serves every step. */
  captions: string[];
  /** Names written on the drawing. `scenes.ts` lists the keys each drawing uses. */
  labels?: Record<string, string>;
}

export interface Result {
  figure: string;
  meaning: string;
}

export interface Work {
  /** Its address, after the job's: lower case, with hyphens. */
  slug: string;
  name: string;
  summary: string;
  /** Used instead of the name at the top of its own page. */
  title?: string;
  points: string[];
  result?: Result;
  /** What I did myself, in a few words. */
  myPart?: string;
  /** A sentence for the job's page, where that page is written as sentences. */
  headline?: string;
  /** Leave this out and the page shows the words alone. */
  example?: Example;
  links?: Link[];
  /** Other words that find this page when typed. */
  alsoTyped?: string[];
}

export interface Job {
  /** Its address: lower case, with hyphens. */
  slug: string;
  name: string;
  role: string;
  from: number;
  /** `null` while I still work there. */
  to: number | null;
  note?: string;
  /** The tools shown as buttons on the job's page. */
  tools: string[];
  /** Tools I also used there. */
  otherTools: string[];
  work: Work[];
  /** How the job's page is arranged. `ledger` is ready-made, and fits any job. */
  layout: JobLayoutName;
  /** What "play my career" says at this stop. */
  tour: string;
  /** Other words that open this job when typed. */
  alsoTyped?: string[];
}

export const site = {
  url: 'https://liamsarsfield.dev',
  name: 'Liam Sarsfield',
  role: 'Software Engineer, lead developer of Jetpack Boost',
  place: 'Limerick, Ireland',
  title: 'Liam Sarsfield, Software Engineer and lead developer of Jetpack Boost',
  description:
    'Software Engineer in Limerick, Ireland. I lead Jetpack Boost, a WordPress speed plugin used on 100,000+ sites. See my work since 2019, with an example to try for each piece.',
  shareAlt:
    'A cream, black and orange ship shaped like a laptop, in space. Its screen says Liam Sarsfield, Software Engineer.',
};

/** Titles and descriptions for search results and shared links, where a page has none of its own. */
export const about = {
  title: (heading: string) => `${heading} · Liam Sarsfield`,
  plain: 'The words without the ship',
  at: (work: string, job: string) => `${work} at ${job}`,
  shipJob: (job: string) => `${job}: the tools I used`,
  tool: (tool: string) => `Where I used ${tool}, job by job.`,
  tools: 'Every tool I list, against every job where I used it.',
  ship: 'What this website is made of, from the screen to the hosting.',
  shipJobAbout: (job: string) => `The tools I used at ${job}, from the screen to the hosting.`,
};

/** Oldest first. The last one is where I work now. */
export const jobs: Job[] = [
  {
    slug: 'college',
    name: 'College',
    role: 'BSc in Internet Systems Development',
    from: 2016,
    to: 2019,
    tools: ['PHP', 'MySQL', 'Java', 'JavaScript', 'HTML', 'CSS'],
    otherTools: ['jQuery', 'CodeIgniter'],
    layout: 'field',
    tour: '2016. A degree in Internet Systems Development, passed with distinction.',
    work: [
      {
        slug: 'degree',
        name: 'The degree',
        summary: 'passed with distinction',
        points: ['Studied Internet Systems Development at Limerick Institute of Technology.'],
        result: { figure: 'Distinction', meaning: 'with a 70% average' },
        example: {
          scene: 'average',
          controls: [],
          captions: [],
          labels: { average: '70%' },
        },
      },
      {
        slug: 'online-store',
        name: 'An online store',
        summary: 'a project by four of us',
        points: ['I led our team of four.', 'We built a store with accounts, stock and orders.'],
        example: {
          scene: 'shop',
          controls: [
            { label: 'Accounts', step: 0 },
            { label: 'Stock', step: 1 },
            { label: 'Orders', step: 2 },
          ],
          captions: ['Who is shopping.', 'What is left to sell.', 'What people bought.'],
          labels: { team: 'The four of us' },
        },
        alsoTyped: ['store', 'shop'],
      },
    ],
  },
  {
    slug: 'courseco',
    name: 'CourseCo',
    role: 'Full Stack Web Developer',
    from: 2019,
    to: 2020,
    tools: ['PHP', 'MySQL', 'JavaScript', 'jQuery', 'HTML', 'CSS'],
    otherTools: ['Kohana'],
    layout: 'halves',
    tour: '2019. Full stack developer. I built bulk messaging.',
    work: [
      {
        slug: 'bulk-messaging',
        name: 'Bulk messaging',
        summary: 'in their content management system',
        points: ['Extended the messaging feature so admins could message contacts in bulk.'],
        example: {
          scene: 'letters',
          controls: [
            { label: 'One by one', step: 0 },
            { label: 'In bulk', step: 1 },
          ],
          captions: ['One message at a time.', 'One message, to everyone at once.'],
        },
        alsoTyped: ['messaging'],
      },
      {
        slug: 'small-releases',
        name: 'Small releases',
        summary: 'minimum viable product first',
        points: [
          'Shipped minimum viable products to customers, then built on them.',
          'Used a Git workflow tied to Jira, and planned and estimated tickets.',
        ],
        example: {
          scene: 'craft',
          controls: [
            { label: 'Release 1', step: 0 },
            { label: 'Release 2', step: 1 },
            { label: 'Release 3', step: 2 },
          ],
          captions: ['Small, and ready to use.', 'Built on the first.', 'Built on the second.'],
        },
        alsoTyped: ['agile'],
      },
    ],
  },
  {
    slug: 'mackessy',
    name: 'Mackessy',
    role: 'Software Engineer',
    from: 2020,
    to: 2022,
    tools: ['Vue', 'GraphQL', 'PHP', 'Laravel', 'MySQL', 'JavaScript'],
    otherTools: ['jQuery', 'HTML', 'CSS'],
    layout: 'around',
    tour: '2020. Live auctions, and AI that finds vehicle damage.',
    work: [
      {
        slug: 'damage-analysis',
        name: 'Damage analysis',
        summary: 'an AI API for inspections',
        points: [
          'Led the integration of a third-party AI API that analyses vehicle damage.',
          'Vehicle engineers use it in their inspection reports.',
        ],
        example: {
          scene: 'scan',
          controls: [{ label: 'Scan the car', level: 1 }],
          captions: ['Drag the light across the car, or press scan.'],
          labels: {
            report: 'Example report',
            corner: 'Front corner',
            door: 'Door',
            found: 'damage found',
            waiting: 'not scanned yet',
          },
        },
        alsoTyped: ['ai', 'damage'],
      },
      {
        slug: 'live-auctions',
        name: 'Live auctions',
        summary: 'bids and views in near real time',
        points: [
          'Told users in near real time when an auction was viewed or a bid was placed.',
          'Kept the impact on system performance minimal.',
        ],
        example: {
          scene: 'auction',
          controls: [
            { label: 'View the auction', again: true, adds: 'Auction viewed' },
            { label: 'Place a bid', again: true, adds: 'New bid' },
          ],
          captions: ['Example only.'],
          labels: { you: 'You', other: 'Another person', sees: 'The other person sees:' },
        },
        alsoTyped: ['auction', 'bids'],
      },
      {
        slug: 'repair-or-write-off',
        name: 'Repair or write off',
        title: 'Can it be repaired?',
        summary: 'an algorithm, built as a team',
        points: [
          'Worked in a team on the algorithm that decides if a crashed vehicle is repairable or a write-off.',
        ],
        example: {
          scene: 'crash',
          controls: [
            { label: 'Repairable', step: 0 },
            { label: 'Write-off', step: 1 },
            { label: 'What is damaged?', command: 'damage' },
          ],
          captions: ['Some cars go back on the road.', 'Some do not.'],
        },
        alsoTyped: ['repair'],
      },
      {
        slug: 'weather-lookup',
        name: 'Weather lookup',
        summary: 'hourly, from GPS coordinates and a date',
        points: [
          'Integrated a weather API that shows hourly weather for GPS coordinates and a date.',
        ],
        example: {
          scene: 'weather',
          controls: [{ label: 'Play the day', level: 1 }],
          captions: ['An example day. Drag to change the hour.'],
          labels: { rain: 'rain', cloud: 'cloud', clear: 'clear' },
        },
        alsoTyped: ['weather'],
      },
    ],
  },
  {
    slug: 'wp-engine',
    name: 'WP Engine',
    role: 'Senior Software Engineer',
    from: 2022,
    to: 2024,
    note: 'Promoted to this role in October 2023.',
    tools: ['React', 'TypeScript', 'Go', 'PHP', 'Google Cloud', 'PostgreSQL'],
    otherTools: [
      'JavaScript',
      'HTML',
      'CSS',
      'Kubernetes',
      'Terraform',
      'Pub/Sub',
      'BigQuery',
      'Stripe',
      'WooCommerce',
    ],
    layout: 'ledger',
    tour: '2022. Payments for shops, and some requests up to 70% faster.',
    alsoTyped: ['wpe'],
    work: [
      {
        slug: 'buy-now-pay-later',
        name: 'Buy now, pay later',
        summary: 'for shops on Stripe Connect',
        points: [
          'Led the engineering that added Buy Now, Pay Later to WP Engine’s Stripe Connect product.',
          'The work included WooCommerce payment gateways.',
        ],
        result: { figure: 'up to 14%', meaning: 'higher cart conversion' },
        myPart: 'I led the engineering',
        example: {
          scene: 'payments',
          controls: [
            { label: 'Pay now', step: 0 },
            { label: 'Pay later', step: 1 },
          ],
          captions: [
            'One payment, today.',
            'Smaller payments, spread over time. Four here, as an example.',
          ],
          labels: { today: 'Today', later: 'Later' },
        },
        alsoTyped: ['bnpl', 'paylater', 'stripe'],
      },
      {
        slug: 'lower-latency',
        name: 'Lower latency',
        summary: 'Google Cloud Tracing across services',
        points: [
          'Added Google Cloud Tracing to our services and found where requests lost time.',
          'Refactored the architecture of the slow parts.',
        ],
        result: { figure: 'up to 70%', meaning: 'faster, in some cases' },
        myPart: 'I found and refactored the slow parts',
        example: {
          scene: 'trace',
          controls: [
            { label: 'One request', step: 0 },
            { label: 'Trace it', step: 1 },
            { label: 'Rebuild the slow part', step: 2 },
          ],
          captions: [
            'An example request. Where does the time go?',
            'Tracing splits it into steps. One step takes most of the time.',
            'With that step rebuilt, the answer comes sooner.',
          ],
        },
        alsoTyped: ['tracing', 'latency'],
      },
      {
        slug: 'stripe-connect',
        name: 'Stripe Connect UI',
        summary: 'the front end for merchants',
        points: ['Delivered the front end of WP Engine’s Stripe Connect product.'],
        result: { figure: '$10 million+', meaning: 'in sales processed (GMV)' },
        myPart: 'I delivered the front end',
        example: {
          scene: 'checkout',
          controls: [{ label: 'Make a sale', again: true }],
          captions: ['An example: from the shop, through WP Engine, to Stripe, and back.'],
          labels: { shop: 'Shop', middle: 'WP Engine', bank: 'Stripe' },
        },
        alsoTyped: ['frontend', 'payments'],
      },
      {
        slug: 'scrum-to-kanban',
        name: 'Scrum to Kanban',
        summary: 'Agile advocate for a new team',
        points: [
          'Guided a new team through its move from Scrum to Kanban.',
          'Became a Certified ScrumMaster.',
        ],
        result: { figure: 'about 15%', meaning: 'shorter ticket cycle time' },
        myPart: 'I guided the new team',
        example: {
          scene: 'board',
          controls: [
            { label: 'Scrum', step: 0 },
            { label: 'Kanban', step: 1 },
          ],
          captions: [
            'Scrum: work moves in batches.',
            'Kanban: each ticket moves when it is ready.',
          ],
          labels: { todo: 'To do', doing: 'Doing', done: 'Done' },
        },
        alsoTyped: ['kanban', 'scrum'],
      },
    ],
  },
  {
    slug: 'automattic',
    name: 'Automattic',
    role: 'Software Engineer, lead developer of Jetpack Boost',
    from: 2025,
    to: null,
    tools: ['React', 'TypeScript', 'PHP', 'PostgreSQL', 'JavaScript'],
    otherTools: ['HTML', 'CSS', 'WordPress'],
    layout: 'outline',
    tour: '2025. I lead Jetpack Boost, used on 100,000+ sites.',
    work: [
      {
        slug: 'jetpack-boost',
        name: 'Jetpack Boost',
        summary: 'a WordPress performance plugin',
        headline: 'I lead Jetpack Boost.',
        points: [
          'I am the lead developer.',
          'It is a plugin that improves the Core Web Vitals of WordPress sites.',
        ],
        result: { figure: '100,000+', meaning: 'WordPress sites use it' },
        example: {
          scene: 'pages',
          controls: [
            { label: 'All 100,000', step: 0 },
            { label: 'One page, Boost off', step: 1 },
            { label: 'Boost on', step: 2 },
          ],
          captions: [
            'One light for each of 100,000 websites. More than that use it.',
            'An example page. The big picture comes late.',
            'With Boost, the big picture comes up to 50% sooner.',
          ],
          labels: { count: '100,000+' },
        },
        links: [
          {
            name: 'Plugin page',
            href: 'https://wordpress.org/plugins/jetpack-boost/',
            about: 'Jetpack Boost on WordPress.org',
          },
        ],
        alsoTyped: ['boost'],
      },
      {
        slug: 'lcp-images',
        name: 'LCP images',
        summary: 'finds and optimises the largest image',
        headline: 'Inside it, I built LCP images.',
        points: [
          'Led the feature and built the system that finds the Largest Contentful Paint (LCP) image on each page, then optimises it.',
        ],
        result: { figure: 'up to 50%', meaning: 'lower LCP time' },
        example: {
          scene: 'largest',
          controls: [
            { label: 'Short', level: 0.3 },
            { label: 'Tall', level: 0.9 },
            { label: 'Play the game', command: 'biggest' },
          ],
          captions: [
            'Drag the line. Now the top left picture is the largest.',
            'Drag the line. Now the bottom picture is the largest.',
          ],
        },
        links: [
          {
            name: 'How it is used',
            href: 'https://jetpack.com/support/jetpack-boost/optimize-largest-contentful-paint-lcp/',
            about: 'the guide on jetpack.com',
          },
        ],
        alsoTyped: ['lcp', 'images'],
      },
      {
        slug: 'jetpack',
        name: 'Jetpack',
        summary: 'regular contributor to the main plugin',
        headline: 'I also contribute a lot to Jetpack.',
        points: ['I also contribute a lot to Jetpack itself.'],
        example: {
          scene: 'plugins',
          controls: [
            { label: 'WordPress', step: 0 },
            { label: '+ Jetpack', step: 1 },
            { label: '+ Jetpack Boost', step: 2 },
          ],
          captions: [
            'WordPress on its own.',
            'Jetpack is a plugin that joins it.',
            'Jetpack Boost is another plugin. I lead that one.',
          ],
          labels: { left: 'Jetpack', middle: 'WordPress', right: 'Jetpack Boost' },
        },
        alsoTyped: ['jetpackplugin'],
      },
    ],
  },
];

export interface SideProject {
  name: string;
  about: string;
  tools: string[];
  href: string;
  /** Anywhere else it can be found. */
  links?: Link[];
}

export const sideProjects: SideProject[] = [
  {
    name: 'liamsarsfield.dev',
    about: 'This website, and the code behind it',
    tools: ['HTML', 'JavaScript', 'Vue', 'CSS'],
    href: 'https://github.com/LiamSarsfield/liamsarsfielddev',
  },
  {
    name: 'claimlink.net',
    about: 'A brochure site for a Mackessy claim product',
    tools: ['HTML', 'JavaScript', 'jQuery', 'CSS', 'PHP', 'Laravel', 'MySQL'],
    href: 'https://www.claimlink.net',
  },
  {
    name: 'auxion.net',
    about: 'Salvage vehicle auctions, with sign-up for agents',
    tools: ['HTML', 'JavaScript', 'jQuery', 'CSS', 'PHP', 'Laravel', 'MySQL'],
    href: 'https://auxion.net',
  },
  {
    name: 'Checkers bot',
    about: 'Lets people play checkers with each other on Discord',
    tools: ['JavaScript', 'Node'],
    href: 'https://github.com/LiamSarsfield/checkers-bot',
    links: [
      {
        name: 'Discord invite',
        href: 'https://discord.gg/RnAv9ZwPMY',
        about: 'where the Checkers bot plays',
      },
    ],
  },
  {
    name: 'Group project',
    about: 'An online store. I led the team of four',
    tools: ['HTML', 'JavaScript', 'jQuery', 'CSS', 'PHP', 'CodeIgniter', 'MySQL'],
    href: 'https://github.com/LiamSarsfield/Web-Project',
  },
];

/** An address that starts with `/` is a file in `public`. */
export const links: Link[] = [
  {
    name: 'GitHub',
    href: 'https://github.com/LiamSarsfield',
    about: 'github.com/LiamSarsfield',
  },
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/in/liam-sarsfield-b38448137/',
    about: 'my work history',
  },
  { name: 'CV', href: '/cv/sarsfield-liam-cv.pdf', about: 'a PDF to download' },
];

/** The last stop, after the latest job. */
export const next = {
  name: 'Next',
  title: 'What is next',
  question: 'What are you building?',
  match: 'paste a job advert, and see which tools I have used',
  plain: 'turn the graphics off, and keep the words',
};

/** One subject, followed from job to job. Each entry is a job's slug, then the work's. */
export const subjects: { slug: string; name: string; work: [string, string][] }[] = [
  {
    slug: 'performance',
    name: 'Performance',
    work: [
      ['wp-engine', 'lower-latency'],
      ['automattic', 'lcp-images'],
    ],
  },
  {
    slug: 'online-shops',
    name: 'Online shops',
    work: [
      ['college', 'online-store'],
      ['wp-engine', 'buy-now-pay-later'],
      ['wp-engine', 'stripe-connect'],
    ],
  },
  {
    slug: 'leading',
    name: 'Leading',
    work: [
      ['college', 'online-store'],
      ['wp-engine', 'scrum-to-kanban'],
      ['automattic', 'jetpack-boost'],
    ],
  },
];

/** The ship's layers, top to bottom. A tool shows in the layer that lists it. */
export const layers: { name: string; about: string; tools: string[]; site: string[] }[] = [
  {
    name: 'Screen',
    about: 'what people see',
    tools: ['React', 'Vue', 'TypeScript', 'JavaScript', 'jQuery', 'HTML', 'CSS'],
    site: ['Screen', 'WebGL draws the ship. Plain HTML holds every word.'],
  },
  {
    name: 'Requests',
    about: 'how a page asks for data',
    tools: ['GraphQL'],
    site: ['Keys', 'Typing is optional. Every command has a button.'],
  },
  {
    name: 'Server',
    about: 'the code that answers',
    tools: ['PHP', 'Laravel', 'CodeIgniter', 'Kohana', 'Java', 'Go'],
    site: ['Server', 'None. The page is a set of plain files.'],
  },
  {
    name: 'Database',
    about: 'where the data is kept',
    tools: ['PostgreSQL', 'MySQL', 'BigQuery'],
    site: ['Database', 'None. All my work is one text file.'],
  },
  {
    name: 'Hosting',
    about: 'where it all runs',
    tools: ['Google Cloud', 'Kubernetes', 'Terraform', 'Pub/Sub'],
    site: ['Hosting', 'GitHub Pages.'],
  },
];

/** The rows of the tools page, top to bottom. */
export const chartTools = [
  'PHP',
  'JavaScript',
  'HTML',
  'CSS',
  'MySQL',
  'jQuery',
  'Vue',
  'GraphQL',
  'Laravel',
  'Go',
  'Google Cloud',
  'TypeScript',
  'React',
  'PostgreSQL',
];

/** Other ways a job advert writes the name of a tool I have used. */
export const toolAliases: Record<string, string[]> = {
  JavaScript: ['JS', 'Javascript', 'ES6'],
  TypeScript: ['TS', 'Typescript'],
  PostgreSQL: ['Postgres'],
  Go: ['Golang'],
  Kubernetes: ['K8s', 'GKE'],
  'Google Cloud': ['GCP'],
  Vue: ['Vue.js', 'VueJS'],
  React: ['React.js', 'ReactJS'],
  Node: ['Node.js', 'NodeJS'],
  HTML: ['HTML5'],
  CSS: ['CSS3'],
  WordPress: ['Wordpress'],
};

/** Tools a job advert may ask for that are not on this site. */
export const otherTools = [
  ...['Python', 'Ruby', 'Rails', 'Django', 'Flask', 'C#', 'C++', '.NET', 'Express', 'Next.js'],
  ...['Nuxt', 'Angular', 'Svelte', 'AWS', 'Azure', 'Docker', 'Redis', 'MongoDB', 'Kafka'],
  ...['RabbitMQ', 'Elasticsearch', 'Rust', 'Swift', 'Kotlin', 'Scala', 'Elixir', 'Flutter'],
  ...['React Native', 'Tailwind', 'Symfony', 'Spring', 'Jenkins', 'Ansible', 'Snowflake', 'Spark'],
  ...['Figma', 'Storybook', 'Cypress', 'Playwright', 'Jest', 'DynamoDB', 'Lambda', 'Datadog'],
  'Grafana',
];

export const home = {
  intro: 'Software Engineer in Limerick, Ireland.',
  /** The middle part links to the work it names. */
  lead: ['I lead ', 'Jetpack Boost', ', a WordPress speed plugin used on 100,000+ sites.'],
  leadWork: ['automattic', 'jetpack-boost'] as [string, string],
  follow: 'Follow one subject',
  prompt: 'type a job, a skill or help',
};

export const tools = {
  title: 'Tools',
  hint: ['Pick a row to see', 'where I used it.'],
  words: 'Pick a tool to see where I used it. The dots run from my first stop to my latest.',
  used: (count: number, all: number) => `Used at ${count} of ${all} stops`,
  sideOnly: 'Used in a side project',
  side: 'Side projects:',
  all: 'all tools',
  /** The ones without a row in the chart. */
  more: 'Also:',
  heading: 'Tools',
  noneInLayer: 'none listed for this job',
  /** On a page laid out as a field of tools. */
  sinceQuestion: 'Which of these tools did I list at every stop since? Pick how far to go.',
};

export const projects = { title: 'Side projects', about: 'Smaller things I have built' };

export const linksPage = { title: 'Links', about: 'Where else to find me' };

export const info = {
  title: 'liam@index',
  rows: {
    os: ['OS', 'Human, Limerick build'],
    uptime: ['Uptime', 'writing software since 2019'],
    role: ['Role', 'Software Engineer'],
    leads: ['Leads', 'Jetpack Boost'],
    runsOn: ['Runs on', '100,000+ websites'],
    tools: ['Tools', 'listed here'],
    certified: ['Certified', 'Cloud Architect, ScrumMaster'],
    offWork: ['Off work', 'Formula 1, history, video games'],
    page: ['This page', 'timed on your own screen, once the ship is running'],
  },
  speed: (lcpSeconds: string | null, framesPerSecond: number) =>
    `${lcpSeconds ? `LCP ${lcpSeconds} s, ` : ''}${framesPerSecond} frames a second, on your screen`,
};

/** What can be typed, and what each does. Each has a button on the help page. */
export const help = {
  title: 'Things to type',
  rows: [
    ['automattic', 'or any job'],
    ['php', 'or any tool, to see where I used it'],
    ['tools', 'every tool against every job'],
    ['match', 'then your tools, such as: match react go kafka'],
    ['diff', 'two jobs, such as: diff courseco automattic'],
    ['play', 'my career in 30 seconds'],
    ['ship', 'open the ship, and see what is inside'],
    ['xray', 'see how the ship is drawn'],
    ['fly', 'fly past the rocks, from college to now'],
    ['biggest', 'find the largest image before it loads'],
    ['request', 'send a request through the ship'],
    ['trace', 'send one that meets a slow part'],
    ['apart', 'open a job into sheets of glass'],
    ['out', 'step back, and see the whole ship'],
    ['plain', 'turn the graphics off, and keep the words'],
    ['info', 'me, as system information'],
  ] as [string, string][],
};

export const unknown = {
  title: 'Not a place yet',
  about: (typed: string) => (typed ? `I do not know “${typed}”.` : 'There is no page here.'),
  help: 'Show me what I can type',
};

export const compare = {
  about: 'What changed in the tools I list',
  from: 'From',
  to: 'To',
  added: '+ new',
  kept: '= kept',
  dropped: '- not listed',
  none: 'none',
};

export const match = {
  title: 'Do we match?',
  ask: 'Paste a job advert here, or type your tools.',
  example: 'match react go kafka',
  exampleAbout: 'an example',
  private: 'It is read in your browser. Nothing is sent.',
  score: (yes: number, all: number) => `${yes} of ${all}`,
  about: 'tools on your list are ones I have used',
  noneFound: 'No tool I know of is in that text.',
  missing: 'Not on this site',
  also: 'Also',
  side: 'a side project',
  field: 'A job advert, or a list of tools',
  check: 'Check it',
};

/** Find the biggest: pick the image that Largest Contentful Paint would measure. */
export const quiz = {
  title: ['Find the', 'biggest'],
  ask: 'Pick the largest picture on the screen.',
  page: (page: number, all: number) => `Page ${page} of ${all}`,
  right: 'Yes.',
  wrong: 'Not that one.',
  lessons: [
    'The LCP image is the largest one on screen.',
    'Size decides it, not which one comes first.',
    'Only the part on screen counts. The rest is below the fold.',
    'This one is cut off too, but the part on screen is still the largest.',
  ],
  next: 'Next page',
  finish: 'See your time',
  score: (right: number, all: number) => `${right} of ${all}`,
  time: (seconds: string) => `in ${seconds} seconds`,
  about: 'Jetpack Boost finds this image on each page, then optimises it.',
  again: 'Play again',
  work: 'How I built it',
  /** The work that `work` leads to. */
  leadsTo: ['automattic', 'lcp-images'] as [string, string],
  fold: 'Below the screen, until you scroll',
  picture: (picture: number) => `Picture ${picture}`,
};

/** The dodging game. */
export const flight = {
  title: 'Fly it yourself',
  about: 'Steer round the rocks, from college to now. Use the arrow keys, or press left and right.',
  start: 'Steer left or right. The first rock waits for you.',
  progress: (dodged: number, all: number) => `, ${dodged} of ${all} dodged`,
  finish: (dodged: number, all: number, place: string) =>
    `You dodged ${dodged} of ${all}, and reached ${place}.`,
  open: (place: string) => `Open ${place}`,
  again: 'Fly again',
  still: 'This game is off, because your device asks for less motion.',
};

/** Opening the ship. */
export const ship = {
  title: 'This website',
  about: 'What it is made of',
  jobAbout: 'The tools I used,',
  say: 'This website, taken apart. Pick a job below to see its tools.',
  jobSay: (job: string) => `What I used at ${job}. Press it again to open the job.`,
  xray: 'Left: the shapes as the maths sees them. Right: the finished picture. No 3D model is loaded.',
  /** One request, step by step. The number is the layer that lights up. */
  request: [
    [0, 'You press a button on the screen.'],
    [1, 'The page asks the server for data.'],
    [2, 'The server’s code runs.'],
    [3, 'The database reads the rows.'],
    [1, 'The answer goes back up.'],
    [0, 'The screen shows it.'],
  ] as [number, string][],
  requestDone: (job: string) => `An example request, through the tools I used at ${job}.`,
  requestStill: 'A request goes from the screen to the data, and back up.',
  traceStart: 'An example. Before: one request sets off.',
  traceSlow: 'An example. Before: one slow service holds it up.',
  traceAfter: 'An example. After: that part is rebuilt.',
  traceDone: (job: string) =>
    `That was an example. At ${job}, finding and rebuilding slow parts made some requests up to 70% faster.`,
  traceStill: (job: string) =>
    `An example: one slow service holds up a request. At ${job}, finding and rebuilding slow parts made some requests up to 70% faster.`,
  /** Painted on the hull. */
  hull: {
    name: 'LIAMSARSFIELD.DEV',
    number: 'LS-01',
    hot: 'HOT SURFACE',
    clear: 'KEEP CLEAR',
    lift: 'LIFT TO OPEN',
  },
};

/** Buttons, and names that a screen reader says. */
export const ui = {
  nav: 'Pages',
  home: 'home',
  tools: 'tools',
  projects: 'projects',
  info: 'info',
  links: 'links',
  help: 'help',
  plain: 'plain',
  type: 'type',
  fullScreen: 'full screen',
  stage: 'The ship',
  controls: 'Ship controls',
  openShip: 'open the ship',
  closeShip: 'back to the site',
  thisSite: 'this website',
  xray: 'see how it is drawn',
  request: 'send a request',
  apart: 'take this job apart',
  together: 'put it back together',
  play: 'play my career',
  stop: 'stop',
  fly: 'fly it yourself',
  timeline: 'My work, oldest first',
  canvas: 'A ship shaped like a laptop, floating in space. Its screen is the site.',
  input: 'Type a job, a skill or help',
  prompt: 'type here',
  skip: 'Click or press a key to skip',
  skipToWords: 'Skip to the words',
  left: 'Steer left',
  right: 'Steer right',
  line: 'Move the line',
  moveIt: 'move it',
  bringBack: 'Bring the ship back',
  slow: 'This site is a ship you can fly, but this browser would draw it slowly.',
  tryAnyway: 'Show it anyway',
  allOf: 'all of',
  showMyPart: 'Show my part',
  showTheWork: 'Show the work',
  now: 'now',
  span: (from: string | number, to: string | number) => `${from} to ${to}`,
  toolsUsed: 'Tools',
  newTab: 'opens in a new tab',
};

/** Sheets of glass and the boot screen. */
export const boot = { typed: 'whoami' };
