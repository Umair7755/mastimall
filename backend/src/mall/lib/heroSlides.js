import { MallSetting } from '../models/Setting.js';

export const HERO_TONES = ['night', 'brand', 'berry', 'forest'];
export const MAX_HERO_SLIDES = 10;

/** Shown until the admin saves the Home banners screen once; after that only saved banners are used. */
export const DEFAULT_HERO_SLIDES = [
  {
    id: 'starter-rc',
    active: true,
    tone: 'brand',
    badge: 'Play • Learn • Grow',
    title: 'Explore amazing',
    highlight: 'RC toys!',
    text: 'Remote control cars, planes and robots that race, fly and roar.',
    ctaLabel: 'Shop RC toys',
    ctaHref: '/toys/cars-bikes-remote-toys',
    points: ['Creative play', 'Happy childhood'],
    image: '/banners/rc-wide.webp',
    mobileImage: '/banners/rc-tall.webp',
    imageOnly: false,
  },
  {
    id: 'starter-play',
    active: true,
    tone: 'berry',
    badge: 'Fun for every age',
    title: 'Big smiles,',
    highlight: 'little prices!',
    text: 'Puzzles, learning sets and bumper cars your kids will love.',
    ctaLabel: 'Shop all toys',
    ctaHref: '/toys',
    points: ['Cash on delivery', 'All over Pakistan'],
    image: '/banners/play-wide.webp',
    mobileImage: '/banners/play-tall.webp',
    imageOnly: false,
  },
  {
    id: 'starter-decor',
    active: true,
    tone: 'forest',
    badge: 'For your home',
    title: 'Little pieces,',
    highlight: 'happier rooms',
    text: 'Wall art, lamps, cushions and vases that finish a room.',
    ctaLabel: 'Shop decor',
    ctaHref: '/decor',
    points: ['Wall art', 'Lamps & cushions'],
    image: '/banners/decor-wide.webp',
    mobileImage: '/banners/decor-tall.webp',
    imageOnly: false,
  },
];

export async function loadHeroSlides() {
  const doc = await MallSetting.findOne({ key: 'heroSlides' }).lean();
  return Array.isArray(doc?.value?.slides) ? doc.value.slides : DEFAULT_HERO_SLIDES;
}

export async function saveHeroSlides(slides) {
  await MallSetting.findOneAndUpdate({ key: 'heroSlides' }, { value: { slides } }, { upsert: true });
  return slides;
}
