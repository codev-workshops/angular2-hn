export interface RatingSummary {
  itemId: number;
  average: number | null;
  count: number;
  userRating: number | null;
}

export interface RatingSummaryMap {
  [itemId: number]: RatingSummary;
}
