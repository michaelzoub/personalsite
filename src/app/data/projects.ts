import neptume from '/public/neptune3.jpg'

export type Project = {
  id: string
  name: string
  iconType: 'text' | 'image'
  iconText?: string
  iconSrc?: typeof neptume
  iconClassName?: string
  description: string
  label?: {
    text: string
    collaboration?: boolean
    fontFamily?: string
    image?: { src: string; alt: string; width: number; height: number }
  }
  hoverDetail: string
  url: string
  articleUrl?: string
  buttonText: string
  buttonWidth: string
  arrowPosition: string
  screenshotUrl?: string
  videoUrl?: string
  previewAccent?: string
  category: 'Engineering'
  year: string
  status: string
}

export const projects: Project[] = [
  {
    id: 'mapbench',
    name: 'MapBench',
    iconType: 'text',
    iconText: 'MB',
    iconClassName: 'bg-zinc-950 text-white',
    description:
      'A large-scale experiment testing whether deterministically generated repository maps help coding agents navigate and complete work in unfamiliar codebases.',
    label: {
      text: 'Supported by',
      image: { src: '/rubric-labs.svg', alt: 'Rubric Labs', width: 2517, height: 303 },
    },
    hoverDetail:
      'MapBench compares architecture, skeleton, and call-graph artifacts across 359 coding-agent trials, measuring task success, navigation speed, token use, and runtime.',
    url: 'https://www.map-bench.xyz/#mapbench',
    articleUrl: 'https://rubriclabs.com/blog/static-analysis-for-the-agentic-era',
    buttonText: 'View benchmark',
    buttonWidth: 'w-[128px]',
    arrowPosition: 'pl-[98px]',
    previewAccent: 'from-stone-300/20 to-zinc-800/30',
    category: 'Engineering',
    year: '2026-09-22',
    status: 'published',
  },
  {
    id: 'minereconstruct',
    name: 'MineReconstruct',
    iconType: 'text',
    iconText: 'MR',
    iconClassName: 'bg-zinc-950 text-white',
    description:
      'An evaluation and reinforcement learning environment investigating whether multimodal agents can reconstruct explorable 3D interiors from reference images.',
    label: {
      text: 'Supported by',
      image: { src: '/prime-intellect.svg', alt: 'Prime Intellect', width: 161, height: 21 },
    },
    hoverDetail:
      'An evaluation and reinforcement learning environment investigating whether multimodal agents can reconstruct explorable 3D interiors from reference images.',
    url: 'https://mine-reconstruct.xyz/',
    buttonText: 'View environment',
    buttonWidth: 'w-[136px]',
    arrowPosition: 'pl-[106px]',
    videoUrl: 'https://github.com/michaelzoub/personalsite/releases/download/media/minereconstruct-preview.mp4',
    category: 'Engineering',
    year: '2026-12-24',
    status: 'published',
  },
  {
    id: 'magic',
    name: 'Magic',
    iconType: 'text',
    iconText: 'M',
    iconClassName: 'bg-[#24292f] text-white',
    description:
      'An intent-driven browser where the agent manages your browsing environment, rather than just interacting with webpages.',
    hoverDetail:
      "A lightweight, workspace-first, intent-driven browser that adapts to what you're working on. An optional background agent helps you stay focused and on track.",
    url: 'https://github.com/michaelzoub/magic',
    buttonText: 'View repo',
    buttonWidth: 'w-[100px]',
    arrowPosition: 'pl-[70px]',
    screenshotUrl: '/magic-hover.png',
    category: 'Engineering',
    year: '2026-11-15',
    status: 'active',
  },
  {
    id: 'rubicon',
    name: 'Rubicon',
    iconType: 'text',
    iconText: 'R',
    iconClassName: 'bg-[#24292f] text-white',
    description:
      'Infrastructure for publishing premium research that autonomous agents can discover, purchase, and read.',
    hoverDetail:
      'Rubicon gives creators a workspace for publishing paid research, tracking agent reads, managing earnings, and settling payouts through programmable payment rails.',
    url: 'https://www.rubiconpay.xyz/',
    buttonText: 'View repo',
    buttonWidth: 'w-[100px]',
    arrowPosition: 'pl-[70px]',
    screenshotUrl: '/rubicon-preview.png',
    videoUrl: '/rubicon-demo.mp4',
    previewAccent: 'from-violet-500/20 to-zinc-800/50',
    category: 'Engineering',
    year: '2026-06-19',
    status: 'active',
  },
]
