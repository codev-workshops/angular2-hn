export interface StarRating {
  itemId: number;
  rating: number;
  updatedAt?: string;
}

export interface StarRatingMap {
  [itemId: string]: StarRating;
}

export interface StarRatingsResponse {
  ratings: StarRatingMap;
}
