import { useQuery } from '@tanstack/react-query';
import axiosClient from '@/api/axiosClient.js';

export default function useResidencyStatus() {
  return useQuery({
    queryKey: ['eligibility', 'me'],
    queryFn: async () => {
      const response = await axiosClient.get('/eligibility/me');
      return response.data?.data;
    },
    staleTime: 30_000,
    retry: false
  });
}
