import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { storiesApi } from "@/api/endpoints";
import { queryKeys } from "@/api/queryKeys";
import type { Story } from "@/api/types";

export interface StoryGroup {
  author: Story["author"];
  stories: Story[];
  hasUnseen: boolean;
}

export function groupStories(stories: Story[], myId: number): StoryGroup[] {
  const groups = new Map<number, StoryGroup>();
  const chronological = [...stories].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  for (const story of chronological) {
    const group = groups.get(story.author.id) ?? {
      author: story.author,
      stories: [],
      hasUnseen: false,
    };
    group.stories.push(story);
    group.hasUnseen ||= !story.is_viewed && story.author.id !== myId;
    groups.set(story.author.id, group);
  }
  return [...groups.values()].sort((a, b) => {
    if (a.author.id === myId) return -1;
    if (b.author.id === myId) return 1;
    if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
    const latestA = a.stories.at(-1)?.created_at ?? "";
    const latestB = b.stories.at(-1)?.created_at ?? "";
    return latestB.localeCompare(latestA);
  });
}

export function useStories() {
  return useQuery({
    queryKey: queryKeys.stories,
    queryFn: ({ signal }) => storiesApi.list(signal),
  });
}

export function useCreateStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ text, image }: { text: string; image: File | null }) =>
      storiesApi.create(text, image),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.stories }),
  });
}

function markViewed(stories: Story[] | undefined, id: number): Story[] | undefined {
  return stories?.map((story) =>
    story.id === id
      ? { ...story, is_viewed: true, view_count: story.view_count + 1 }
      : story,
  );
}

export function useViewStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => storiesApi.view(id),
    onSuccess: (_data, id) =>
      queryClient.setQueryData<Story[]>(queryKeys.stories, (stories) =>
        markViewed(stories, id),
      ),
  });
}

export function useDeleteStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => storiesApi.remove(id),
    onSuccess: (_data, id) =>
      queryClient.setQueryData<Story[]>(queryKeys.stories, (stories) =>
        stories?.filter((story) => story.id !== id),
      ),
  });
}
