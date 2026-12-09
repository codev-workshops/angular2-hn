export interface StoryRating {
  storyId: number;
  rating: number;
  updatedAt?: string | null;
}

export interface RatingsResponse {
  ratings: { [storyId: number]: StoryRating };
}
