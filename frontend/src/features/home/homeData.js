import { useQuery } from '@tanstack/react-query';
import axiosClient from '@/api/axiosClient.js';

export const homeQueryKeys = {
  cycles: ['public', 'budget-cycles'],
  proposals: ['public', 'featured-proposals'],
  categories: ['public', 'categories'],
  projects: ['public', 'projects']
};

export function unwrapList(response) {
  const payload = response.data?.data;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

export function useHomeQueries() {
  const cycles = useQuery({
    queryKey: homeQueryKeys.cycles,
    queryFn: async () => unwrapList(await axiosClient.get('/budget-cycles?limit=100')),
    staleTime: 60_000,
    retry: false
  });
  const proposals = useQuery({
    queryKey: homeQueryKeys.proposals,
    queryFn: async () => {
      const response = await axiosClient.get('/proposals?sort=-supportersCount&limit=12');
      return {
        items: unwrapList(response),
        total: response.data?.meta?.total
      };
    },
    staleTime: 60_000,
    retry: false
  });
  const categories = useQuery({
    queryKey: homeQueryKeys.categories,
    queryFn: async () => unwrapList(await axiosClient.get('/categories?limit=100')),
    staleTime: 300_000,
    retry: false
  });
  const projects = useQuery({
    queryKey: homeQueryKeys.projects,
    queryFn: async () => unwrapList(await axiosClient.get('/projects?limit=3')),
    staleTime: 60_000,
    retry: false
  });

  return { cycles, proposals, categories, projects };
}

export const sampleCycle = {
  _id: 'sample-cycle',
  title: 'Community Budget Cycle',
  fiscalYear: 'Sample cycle',
  status: 'proposal_open',
  totalBudget: 2500000,
  proposalWindow: { end: '2027-06-30T23:59:59.000Z' },
  isSample: true
};

export const sampleProposals = [
  {
    _id: 'sample-proposal-1',
    sampleKey: 'crossing',
    title: 'Safer crossings near the library',
    description: 'Improve visibility and add a safe crossing for families visiting the library.',
    supportersCount: 248,
    category: { sampleKey: 'mobility', name: 'Streets & mobility' },
    location: { area: 'Central Ward' },
    estimatedCost: 85000
  },
  {
    _id: 'sample-proposal-2',
    sampleKey: 'garden',
    title: 'A shaded neighborhood play garden',
    description: 'Create a welcoming green space with shade, seating, and accessible play equipment.',
    supportersCount: 193,
    category: { sampleKey: 'parks', name: 'Parks & green spaces' },
    location: { area: 'North Ward' },
    estimatedCost: 140000
  },
  {
    _id: 'sample-proposal-3',
    sampleKey: 'communityRoom',
    title: 'Community room for everyone',
    description: 'Refresh a shared local room for workshops, meetings, and community events.',
    supportersCount: 156,
    category: { sampleKey: 'spaces', name: 'Community spaces' },
    location: { area: 'South Ward' },
    estimatedCost: 110000
  },
  {
    _id: 'sample-proposal-4',
    sampleKey: 'rainGardens',
    title: 'Rain gardens for cleaner streets',
    description: 'Add small rain gardens to help manage storm water and support local planting.',
    supportersCount: 121,
    category: { sampleKey: 'water', name: 'Water & environment' },
    location: { area: 'East Ward' },
    estimatedCost: 65000
  }
];

export const sampleCategories = [
  { _id: 'sample-category-parks', sampleKey: 'parks', name: 'Parks & green spaces', icon: 'trees', count: 18 },
  { _id: 'sample-category-mobility', sampleKey: 'mobility', name: 'Streets & mobility', icon: 'bike', count: 14 },
  { _id: 'sample-category-spaces', sampleKey: 'spaces', name: 'Community spaces', icon: 'landmark', count: 11 },
  { _id: 'sample-category-health', sampleKey: 'health', name: 'Health & wellbeing', icon: 'heart', count: 9 },
  { _id: 'sample-category-culture', sampleKey: 'culture', name: 'Learning & culture', icon: 'book', count: 8 },
  { _id: 'sample-category-water', sampleKey: 'water', name: 'Water & environment', icon: 'water', count: 7 }
];

export const sampleProjects = [
  {
    _id: 'sample-project-1',
    sampleKey: 'crossing',
    title: 'Safer crossings near the library',
    description: 'New crossings and improved visibility for people walking to the library.',
    status: 'in_progress',
    progress: 65,
    updatedAt: '2026-10-01T00:00:00.000Z',
    latestUpdate: 'Construction is underway near the library entrance.'
  },
  {
    _id: 'sample-project-2',
    sampleKey: 'garden',
    title: 'Neighborhood play garden',
    description: 'A shaded and accessible place for children and neighbors to gather.',
    status: 'in_progress',
    progress: 35,
    updatedAt: '2026-09-20T00:00:00.000Z',
    latestUpdate: 'The community selected the final planting plan.'
  },
  {
    _id: 'sample-project-3',
    sampleKey: 'communityRoom',
    title: 'Community room improvements',
    description: 'A refreshed shared space for workshops and local events.',
    status: 'planning',
    progress: 20,
    updatedAt: '2026-09-12T00:00:00.000Z',
    latestUpdate: 'The project team has shared the initial schedule.'
  }
];
