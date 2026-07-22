import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

/** Shapes mirror the backend's actual JSON responses — see apps/api's posts.service.ts. */
export interface ApiAuthor {
  id: string;
  name: string;
  avatar: string;
}

export interface ApiComment {
  id: string;
  author: ApiAuthor;
  text: string;
  createdAt: string;
}

export interface ApiPollOption {
  id: string;
  label: string;
  votes: number;
  pct: number;
}

export interface ApiPoll {
  options: ApiPollOption[];
  voted: boolean;
  votedOptionId: string | null;
}

export interface ApiPost {
  id: string;
  author: ApiAuthor;
  text: string;
  isPoll: boolean;
  poll: ApiPoll | null;
  likeCount: number;
  liked: boolean;
  comments: ApiComment[];
  createdAt: string;
}

export interface ApiMyCommunities {
  department: { id: string; department: string };
  batch: { id: string; graduationYear: number };
}

interface PageInfo {
  nextCursor: string | null;
  hasMore: boolean;
}

export function useMyCommunitiesQuery() {
  return useQuery({
    queryKey: ['communities', 'mine'],
    queryFn: () => apiRequest<{ data: ApiMyCommunities }>('/communities/mine').then((r) => r.data),
  });
}

function postsKey(communityId: string | undefined) {
  return ['posts', communityId] as const;
}

export function usePostsQuery(communityId: string | undefined) {
  return useInfiniteQuery({
    queryKey: postsKey(communityId),
    queryFn: ({ pageParam }: { pageParam?: string }) =>
      apiRequest<{ data: ApiPost[]; pageInfo: PageInfo }>(
        `/communities/${communityId}/posts?limit=20${pageParam ? `&cursor=${pageParam}` : ''}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.pageInfo.nextCursor ?? undefined,
    enabled: !!communityId,
  });
}

export function useCreatePostMutation(communityId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { text: string; isPoll?: boolean; options?: string[] }) =>
      apiRequest(`/communities/${communityId}/posts`, { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: postsKey(communityId) }),
  });
}

export function useLikeMutation(communityId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, liked }: { postId: string; liked: boolean }) =>
      apiRequest(`/posts/${postId}/like`, { method: liked ? 'DELETE' : 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: postsKey(communityId) }),
  });
}

export function useAddCommentMutation(communityId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, text }: { postId: string; text: string }) =>
      apiRequest(`/posts/${postId}/comments`, { method: 'POST', body: { text } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: postsKey(communityId) }),
  });
}

export function useVoteMutation(communityId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, optionId }: { postId: string; optionId: string }) =>
      apiRequest(`/posts/${postId}/vote`, { method: 'POST', body: { optionId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: postsKey(communityId) }),
  });
}
