import { useQuery } from "@tanstack/react-query";
import { api, type DataResponse } from "@/lib/api";

export interface TeamMember {
  id: string;
  name: string;
}

export const teamKeys = { all: ["team"] as const };

export function useTeam() {
  return useQuery({
    queryKey: teamKeys.all,
    queryFn: () => api.get<DataResponse<TeamMember[]>>("/users").then((response) => response.data),
    staleTime: 5 * 60 * 1000,
  });
}
