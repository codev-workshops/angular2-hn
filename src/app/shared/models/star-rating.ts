export interface StarRatingSummary {
  itemId: number;
  average: number;
  count: number;
  userRating: number | null;
}

export interface StarRatingsMap {
  [itemId: string]: StarRatingSummary;
}

export interface StarRatingsBatchResponse {
  ratings: StarRatingsMap;
}
